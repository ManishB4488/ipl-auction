// Runs standalone matches on the server: the browser only sends choices, never scores or the seed.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { advance, makeSide, newMatchState, stepInfo } from '../../matchengine';
import { PRESETS } from '../../../lib/presets';
import { playerRating, BUDGET } from '../../../lib/rating';
import { SQUAD_SIZE, pickProblem, spent, xiProblems } from '../../../lib/teamrules';
import { buildAI } from '../../../lib/aibuilder';
import { autoTeam, draftChoice, draftTurn } from '../../../lib/draft';

const reply = (body, status = 200) => Response.json(body, { status });
// play until a person's choice is needed. AI matches have no clock (now = 0); friend matches use the real time.
const run = (S, now = 0) => { let n; while ((n = advance(S, now))) S = n; return S; };
const preset = (id) => PRESETS.find((p) => p.id === id);

async function side(db, preset, id, bot, lead) {
  const { data, error } = await db.from('players').select('*').in('name', preset.players);
  if (error) throw error;
  const rows = preset.players.map((n) => data.find((p) => p.name === n));
  if (rows.some((p) => !p)) throw new Error('A preset player is missing from the database');
  const pool = new Map(rows.map((p) => [p.id, { pid: p.id, p, rating: playerRating(p) }]));
  const xi = rows.slice(0, 11).map((p) => pool.get(p.id));
  let [c, v] = [...xi].sort((a, b) => b.rating - a.rating);
  if (lead?.captain || lead?.vice) { // chosen by the player: both must be in this XI and different
    c = xi.find((x) => x.p.name === lead.captain); v = xi.find((x) => x.p.name === lead.vice);
    if (!c || !v || c === v) throw new Error('Invalid captain or vice-captain');
  }
  return makeSide({ id, team: preset.name, xi, backups: {}, pool, captain: c.pid, vice: v.pid, is_bot: bot });
}

// Budget XI: everything the browser sends is checked again here, using the database's own player data.
async function budgetSide(db, t, id, name, bot, limit = BUDGET) {
  const ids = Array.isArray(t?.squad) ? t.squad : [], xiIds = Array.isArray(t?.xi) ? t.xi : [];
  if (ids.length !== SQUAD_SIZE || new Set(ids).size !== SQUAD_SIZE || !xiIds.every((i) => ids.includes(i))) return null;
  const { data, error } = await db.from('players').select('*').in('id', ids);
  if (error) throw error;
  const byId = new Map(data.map((p) => [p.id, p]));
  const squad = ids.map((i) => byId.get(i)), xi = xiIds.map((i) => byId.get(i));
  if (squad.some((p) => !p) || xi.some((p) => !p) || spent(squad) > limit || xiProblems(xi, t.captain, t.vice).length) return null;
  // only Indian bench players can come on, so an Impact Player can never break the overseas limit
  const usable = [...xi, ...squad.filter((p) => !xiIds.includes(p.id) && !p.overseas)];
  const pool = new Map(usable.map((p) => [p.id, { pid: p.id, p, rating: playerRating(p) }]));
  const order = { Batter: 0, Wicketkeeper: 1, 'All-rounder': 2, Bowler: 3 };
  const lineUp = xi.map((p) => pool.get(p.id)).sort((a, b) => order[a.p.role] - order[b.p.role] || b.rating - a.rating);
  return makeSide({ id, team: name, xi: lineUp, backups: {}, pool, captain: t.captain, vice: t.vice, is_bot: bot });
}

const copy = (x) => JSON.parse(JSON.stringify(x));

async function startFriend(db, inv, guest, overs, sides) {
  const seed = randomUUID();
  const fresh = newMatchState({ seed, overs, ...copy(sides) });
  const setup = { overs, sides: copy(fresh.sides) };
  const { seed: _, ...state } = run(fresh, Date.now());
  const { data: m } = await db.from('standalone_matches').update({ opponent: guest, status: 'playing', state, setup, updated_at: new Date().toISOString() }).eq('id', inv.id).eq('status', 'waiting').select().single();
  if (!m) return reply({ error: 'This invite is no longer open' }, 409);
  const s = await db.from('standalone_secrets').insert({ match_id: m.id, seed });
  if (s.error) throw s.error;
  return reply({ match: m, left: state.deadline - Date.now() });
}

// One draft action: a pick, or a player's final XI. When both XIs are in, the match starts.
async function draftStep(db, m, mySide, b) {
  const { data: all, error } = await db.from('players').select('*');
  if (error) throw error;
  const byId = new Map(all.map((p) => [p.id, p]));
  const setup = { ...m.setup, picks: [...m.setup.picks], xi: { ...m.setup.xi } };
  const squadOf = (s) => setup.picks.filter((_, i) => draftTurn(i) === s).map((i) => byId.get(i));
  const total = SQUAD_SIZE * 2, ai = !m.opponent;
  const choose = (s, wanted) => {
    const squad = squadOf(s);
    const p = wanted == null ? draftChoice(all, squad, setup.picks) : byId.get(wanted);
    if (!p || pickProblem(squad, p, { taken: setup.picks })) return false;
    setup.picks.push(p.id);
    return true;
  };

  if (b.action === 'pick') {
    if (m.ver !== b.ver) return reply({ match: m });
    if (setup.picks.length >= total || draftTurn(setup.picks.length) !== mySide) return reply({ error: 'It is not your turn' }, 409);
    if (!choose(mySide, b.player)) return reply({ error: 'That player cannot be picked' }, 400);
    while (ai && setup.picks.length < total && draftTurn(setup.picks.length) === 'B') if (!choose('B', null)) throw new Error('AI found no player');
  } else {
    if (setup.picks.length < total) return reply({ error: 'The draft is not finished' }, 400);
    const squad = squadOf(mySide).map((p) => p.id);
    const team = { squad, xi: b.team?.xi, captain: b.team?.captain, vice: b.team?.vice };
    if (!await budgetSide(db, team, 'x', 'x', false, Infinity)) return reply({ error: 'That XI breaks the team rules' }, 400);
    setup.xi[mySide] = team;
    if (ai) setup.xi.B = autoTeam(squadOf('B'));
  }

  const values = { setup, ver: m.ver + 1, updated_at: new Date().toISOString() };
  let seed;
  if (setup.xi.A && setup.xi.B) {
    const A = await budgetSide(db, setup.xi.A, ai ? 'you' : 'a', ai ? 'Your XI' : 'Host XI', false, Infinity);
    const B = await budgetSide(db, setup.xi.B, ai ? 'ai' : 'b', ai ? 'AI XI' : 'Guest XI', ai, Infinity);
    seed = randomUUID();
    const fresh = newMatchState({ seed, overs: setup.overs, A, B });
    setup.sides = copy(fresh.sides);
    const { seed: _, ...state } = run(fresh, ai ? 0 : Date.now());
    Object.assign(values, { state, status: 'playing' });
  }
  const { data: next } = await db.from('standalone_matches').update(values).eq('id', m.id).eq('ver', m.ver).eq('status', 'drafting').select().single();
  if (!next) return reply({ error: 'Try again' }, 409);
  if (seed) {
    const s = await db.from('standalone_secrets').insert({ match_id: m.id, seed });
    if (s.error) throw s.error;
  }
  return reply({ match: next, left: !ai && next.state.deadline ? next.state.deadline - Date.now() : null });
}

export async function POST(req) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) return reply({ error: 'Server key is not set in Vercel' }, 500);
    const db = createClient(url, key, { auth: { persistSession: false } });
    const { data: auth } = await db.auth.getUser((req.headers.get('authorization') || '').replace('Bearer ', ''));
    if (!auth?.user) return reply({ error: 'Please reload the page' }, 401);
    const owner = auth.user.id, b = await req.json();

    const must = ({ data, error }) => { if (error) throw error; return data; };

    // one open invite and one live AI game per person
    const tidy = async () => {
      must(await db.from('standalone_matches').update({ status: 'cancelled' }).eq('owner', owner).eq('status', 'waiting'));
      must(await db.from('standalone_matches').update({ status: 'cancelled' }).eq('owner', owner).in('status', ['playing', 'drafting']).is('opponent', null));
    };

    if ((b.action === 'create' || b.action === 'invite') && b.draft) {
      if (![5, 10, 20].includes(b.overs)) return reply({ error: 'Pick a match length' }, 400);
      await tidy();
      const friend = b.action === 'invite';
      const row = { owner, state: {}, setup: { draft: true, overs: b.overs, picks: [], xi: {} }, status: friend ? 'waiting' : 'drafting', ...(friend && { code: randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase() }) };
      return reply({ match: must(await db.from('standalone_matches').insert(row).select().single()) });
    }

    if (b.action === 'create' || b.action === 'invite') {
      const friend = b.action === 'invite';
      const budget = !!b.team, mine = preset(b.mine), ai = preset(b.ai);
      if ((!budget && (!mine || (!friend && (!ai || mine === ai)))) || ![5, 10, 20].includes(b.overs)) return reply({ error: 'Pick the teams and a length' }, 400);
      const own = budget ? await budgetSide(db, b.team, friend ? 'a' : 'you', friend ? 'Host XI' : 'Your XI', false) : null;
      if (budget && !own) return reply({ error: 'That team breaks the budget or team rules' }, 400);
      await tidy();
      if (friend) {
        const code = randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
        return reply({ match: must(await db.from('standalone_matches').insert({ owner, status: 'waiting', code, state: {}, setup: budget ? { team: b.team, overs: b.overs } : { mine: mine.id, captain: b.captain, vice: b.vice, overs: b.overs } }).select().single()) });
      }
      const seed = randomUUID();
      const fresh = newMatchState({ seed, overs: b.overs, A: own || await side(db, mine, 'you', false, b), B: budget ? await budgetSide(db, buildAI(must(await db.from('players').select('*')), b.team.squad), 'ai', 'AI XI', true) : await side(db, ai, 'ai', true) });
      const setup = { overs: b.overs, sides: copy(fresh.sides) };
      const { seed: _, ...state } = run(fresh);
      const m = must(await db.from('standalone_matches').insert({ owner, state, setup }).select().single());
      must(await db.from('standalone_secrets').insert({ match_id: m.id, seed }));
      return reply({ match: m });
    }

    if (['peek', 'join', 'decline'].includes(b.action)) {
      const { data: inv } = await db.from('standalone_matches').select('*').eq('code', String(b.code || '').trim().toUpperCase()).single();
      if (!inv) return reply({ error: 'Invite not found' }, 404);
      if (inv.owner === owner || inv.opponent === owner) return reply({ match: inv }); // your own match: just open it
      if (inv.status !== 'waiting') return reply({ error: 'This invite is no longer open' }, 409);
      if (inv.setup.rematch) { // only the same opponent can accept, with the same two teams
        if (inv.setup.guest !== owner) return reply({ error: 'This rematch is for someone else' }, 403);
        return startFriend(db, inv, owner, inv.setup.overs, inv.setup.sides);
      }
      const budget = !!inv.setup.team, host = preset(inv.setup.mine);
      if (b.action === 'peek') return reply({ invite: { code: inv.code, budget, draft: !!inv.setup.draft, team: host?.id, overs: inv.setup.overs } });
      const claim = (values) => db.from('standalone_matches').update({ ...values, updated_at: new Date().toISOString() }).eq('id', inv.id).eq('status', 'waiting').select().single();
      if (b.action === 'decline') { await claim({ status: 'cancelled' }); return reply({ declined: true }); }
      if (inv.setup.draft) {
        const { data: d } = await claim({ opponent: owner, status: 'drafting' });
        return d ? reply({ match: d }) : reply({ error: 'This invite is no longer open' }, 409);
      }
      let A, B;
      if (budget) {
        A = await budgetSide(db, inv.setup.team, 'a', 'Host XI', false);
        B = await budgetSide(db, b.team, 'b', 'Guest XI', false);
        if (!A || !B) return reply({ error: 'A team breaks the budget or team rules' }, 400);
      } else {
        const mine = preset(b.mine);
        if (!mine || mine === host) return reply({ error: 'Pick a different team' }, 400);
        A = await side(db, host, 'a', false, inv.setup); B = await side(db, mine, 'b', false, b);
      }
      return startFriend(db, inv, owner, inv.setup.overs, { A, B });
    }

    const { data: m } = await db.from('standalone_matches').select('*').eq('id', b.id).single();
    const mySide = m?.owner === owner ? 'A' : m?.opponent === owner ? 'B' : null;
    if (!mySide) return reply({ error: 'Not your match' }, 404);
    if (b.action === 'cancel') {
      must(await db.from('standalone_matches').update({ status: 'cancelled' }).eq('id', m.id).in('status', ['waiting', 'drafting']));
      return reply({ cancelled: true });
    }
    if (b.action === 'rematch') {
      const sides = m.setup?.sides;
      if (m.status !== 'done' || !sides) return reply({ error: 'A rematch is not available for this match' }, 400);
      await tidy();
      if (!m.opponent) {
        const seed = randomUUID(), overs = m.setup.overs;
        const { seed: _, ...state } = run(newMatchState({ seed, overs, ...copy(sides) }));
        const n = must(await db.from('standalone_matches').insert({ owner, state, setup: { overs, sides } }).select().single());
        must(await db.from('standalone_secrets').insert({ match_id: n.id, seed }));
        return reply({ match: n });
      }
      const code = randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
      const mine = mySide === 'A' ? sides : { A: sides.B, B: sides.A }; // the person asking becomes side A
      const n = must(await db.from('standalone_matches').insert({ owner, status: 'waiting', code, state: {}, setup: { rematch: true, guest: mySide === 'A' ? m.opponent : m.owner, overs: m.setup.overs, sides: mine } }).select().single());
      must(await db.from('standalone_matches').update({ ver: m.ver + 1, setup: { ...m.setup, next: code, by: owner } }).eq('id', m.id));
      return reply({ match: n });
    }
    if (m.status === 'drafting' && (b.action === 'pick' || b.action === 'lineup')) return draftStep(db, m, mySide, b);
    const friend = !!m.opponent, now = friend ? Date.now() : 0;
    const timed = (row) => reply({ match: row, left: friend && row.state.deadline ? row.state.deadline - Date.now() : null });
    if (b.action === 'sync') { // opening or refreshing: also plays a turn whose time ran out
      if (m.status !== 'playing' || !friend || now < m.state.deadline) return timed(m);
    } else {
      if (m.status !== 'playing') return reply({ error: 'Match is not running' }, 404);
      if (m.ver !== b.ver) return timed(m);
      if (stepInfo(m.state).need !== mySide) return reply({ error: 'It is not your turn' }, 409);
    }
    const sec = must(await db.from('standalone_secrets').select('seed').eq('match_id', m.id).single());
    const c = b.choice || {};
    const choice = { elect: c.elect, shot: c.shot, bowler: c.bowler, plan: c.plan, ...(c.impact && { impact: { out: Number(c.impact.out), in: Number(c.impact.in) } }) }; // nothing else is accepted
    if (![undefined, 0, 1, 2, 4, 6].includes(choice.shot)) return reply({ error: 'Invalid shot' }, 400);
    const choices = b.action === 'sync' ? {} : { [mySide]: choice };
    const { seed: _, ...state } = run({ ...m.state, seed: sec.seed, choices }, now);
    const { data: next } = await db.from('standalone_matches')
      .update({ state, ver: m.ver + 1, status: state.status === 'finished' ? 'done' : 'playing', updated_at: new Date().toISOString() })
      .eq('id', m.id).eq('ver', m.ver).select().single();
    return next ? timed(next) : reply({ error: 'Try again' }, 409);
  } catch (e) {
    console.error(e);
    if (e.message.startsWith('Invalid captain')) return reply({ error: e.message }, 400);
    return reply({ error: 'Something went wrong on the server' }, 500);
  }
}
