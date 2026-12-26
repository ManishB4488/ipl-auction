// Runs standalone matches on the server: the browser only sends choices, never scores or the seed.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { advance, makeSide, newMatchState } from '../../matchengine';
import { PRESETS } from '../../../lib/presets';
import { playerRating } from '../../../lib/rating';

const reply = (body, status = 200) => Response.json(body, { status });
const run = (S) => { let n; while ((n = advance(S, 0))) S = n; return S; }; // play until your choice is needed

async function side(db, preset, bot) {
  const { data, error } = await db.from('players').select('id,name,role,overseas,capped,base_lakh').in('name', preset.players);
  if (error) throw error;
  const rows = preset.players.map((n) => data.find((p) => p.name === n));
  if (rows.some((p) => !p)) throw new Error('A preset player is missing from the database');
  const pool = new Map(rows.map((p) => [p.id, { pid: p.id, p, rating: playerRating(p) }]));
  const xi = rows.slice(0, 11).map((p) => pool.get(p.id));
  const [c, v] = [...xi].sort((a, b) => b.rating - a.rating);
  return makeSide({ id: bot ? 'ai' : 'you', team: preset.name, xi, backups: {}, pool, captain: c.pid, vice: v.pid, is_bot: bot });
}

export async function POST(req) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!key) return reply({ error: 'Server key is not set in Vercel' }, 500);
    const db = createClient(url, key, { auth: { persistSession: false } });
    const { data: auth } = await db.auth.getUser((req.headers.get('authorization') || '').replace('Bearer ', ''));
    if (!auth?.user) return reply({ error: 'Please reload the page' }, 401);
    const owner = auth.user.id, b = await req.json();

    if (b.action === 'create') {
      const mine = PRESETS.find((p) => p.id === b.mine), ai = PRESETS.find((p) => p.id === b.ai);
      if (!mine || !ai || mine === ai || ![5, 10, 20].includes(b.overs)) return reply({ error: 'Pick two different teams and a length' }, 400);
      const seed = randomUUID();
      const { seed: _, ...state } = run(newMatchState({ seed, overs: b.overs, A: await side(db, mine, false), B: await side(db, ai, true) }));
      await db.from('standalone_matches').update({ status: 'cancelled' }).eq('owner', owner).eq('status', 'playing'); // one live match each
      const { data: m, error } = await db.from('standalone_matches').insert({ owner, state }).select().single();
      if (error) throw error;
      const s = await db.from('standalone_secrets').insert({ match_id: m.id, seed });
      if (s.error) throw s.error;
      return reply({ match: m });
    }

    const { data: m } = await db.from('standalone_matches').select('*').eq('id', b.id).eq('owner', owner).single();
    if (!m || m.status !== 'playing') return reply({ error: 'Match is not running' }, 404);
    if (m.ver !== b.ver) return reply({ error: 'Screen was out of date', match: m });
    const { data: sec } = await db.from('standalone_secrets').select('seed').eq('match_id', m.id).single();
    const c = b.choice || {};
    const choice = { elect: c.elect, shot: c.shot, bowler: c.bowler, plan: c.plan }; // nothing else is accepted
    if (![undefined, 0, 1, 2, 4, 6].includes(choice.shot)) return reply({ error: 'Invalid shot' }, 400);
    const { seed: _, ...state } = run({ ...m.state, seed: sec.seed, choices: { A: choice } });
    const { data: next } = await db.from('standalone_matches')
      .update({ state, ver: m.ver + 1, status: state.status === 'finished' ? 'done' : 'playing', updated_at: new Date().toISOString() })
      .eq('id', m.id).eq('ver', m.ver).select().single();
    return next ? reply({ match: next }) : reply({ error: 'Try again' }, 409);
  } catch (e) {
    console.error(e);
    return reply({ error: 'Something went wrong on the server' }, 500);
  }
}
