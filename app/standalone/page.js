'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { sb, ensureUser } from '../../lib/supabase';
import { PRESETS } from '../../lib/presets';
import { stepInfo, shotTable, chaseInfo, oversText, maxBowlBalls, SHOTS } from '../matchengine';

import Builder from './builder';
import Draft from './draft';
import { History, Impact } from './extras';
import { btn } from './picker';

export default function Standalone() {
  const [m, setM] = useState(null), [busy, setBusy] = useState(true), [err, setErr] = useState('');
  const [f, setF] = useState({ mine: 't1', ai: 't2', overs: 5 }), [plan, setPlan] = useState('balanced');
  const [uid, setUid] = useState(''), [invite, setInvite] = useState(null), [code, setCode] = useState('');
  const [endsAt, setEndsAt] = useState(null), [now, setNow] = useState(Date.now());
  const [mode, setMode] = useState('preset'), [team, setTeam] = useState(null), lastTeam = useRef(null);
  const [imp, setImp] = useState({ out: '', in: '' });
  const cur = useRef(null), working = useRef(false);
  cur.current = m;

  useEffect(() => { (async () => {
    try {
      setUid((await ensureUser()).id ?? (await sb.auth.getUser()).data.user.id);
      const link = new URLSearchParams(window.location.search).get('code');
      if (link) { await call({ action: 'peek', code: link }); return; }
      const { data, error } = await sb.from('standalone_matches').select('*').in('status', ['waiting', 'drafting', 'playing']).order('updated_at', { ascending: false }).limit(1);
      if (error) throw error;
      if (data[0]?.status === 'playing') await call({ action: 'sync', id: data[0].id });
      else setM(data[0] || null);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  })(); }, []);

  // friend matches: check for the other player's move every 2 seconds
  const live = m && (m.status === 'waiting' || (m.status === 'done' && m.opponent) || ((m.status === 'playing' || m.status === 'drafting') && m.opponent));
  useEffect(() => {
    if (!live) return;
    const t = setInterval(async () => {
      setNow(Date.now());
      if (working.current) return;
      working.current = true;
      const { data } = await sb.from('standalone_matches').select('*').eq('id', cur.current.id).single();
      const old = cur.current;
      if (data && old && data.id === old.id && (data.ver > old.ver || data.status !== old.status)) await call({ action: 'sync', id: data.id }, true);
      else if (old?.status === 'playing' && endsAt && Date.now() > endsAt + 1000) await call({ action: 'sync', id: old.id }, true);
      working.current = false;
    }, 2000);
    return () => clearInterval(t);
  }, [live, m?.id, endsAt]);

  async function call(body, quiet) {
    if (!quiet) { setBusy(true); setErr(''); }
    try {
      const { data: { session } } = await sb.auth.getSession();
      const r = await fetch('/api/standalone', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(body) });
      const j = await r.json();
      if (j.match) { setM(j.match); setInvite(null); setEndsAt(j.left != null ? Date.now() + j.left : null); setNow(Date.now()); }
      if (j.invite) { setInvite(j.invite); setTeam(null); setF((x) => ({ ...x, mine: PRESETS.find((p) => p.id !== j.invite.team).id })); }
      if (j.declined || j.cancelled) { setInvite(null); setM(null); }
      if (j.error) setErr(j.error);
    } catch { setErr('Network problem. Try again.'); }
    if (!quiet) setBusy(false);
  }
  const play = (choice) => {
    const swap = imp.out !== '' && imp.in !== '' && !choice.elect ? { impact: { out: +imp.out, in: +imp.in } } : {};
    if (swap.impact) setImp({ out: '', in: '' });
    call({ action: 'play', id: m.id, ver: m.ver, choice: { ...choice, ...swap } });
  };
  const pick = (label, k, opts) => (<label className="block text-sm">{label}
    <select className="inp mt-1" value={f[k]} onChange={(e) => setF({ ...f, [k]: k === 'overs' ? +e.target.value : e.target.value })}>
      {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select></label>);

  const S = m?.state;
  let body;
  const name = (id) => PRESETS.find((p) => p.id === id)?.name;
  const link = m?.code && typeof window !== 'undefined' ? `${window.location.origin}/standalone?code=${m.code}` : '';
  if (invite) {
    body = (<div className="card space-y-3">
      <p>You're invited: <b>{invite.overs} overs</b>{invite.draft ? <>, <b>Draft XI</b>. You take turns picking players.</> : invite.budget ? <>, <b>Budget XI</b>. Build your team.</> : <> against <b>{name(invite.team)}</b>.</>}</p>
      {invite.draft ? null : invite.budget ? <Builder onReady={setTeam} /> : pick('Your team', 'mine', PRESETS.filter((p) => p.id !== invite.team).map((p) => [p.id, p.name]))}
      <button className={btn} disabled={busy || (invite.budget && !team)} onClick={() => call({ action: 'join', code: invite.code, ...(invite.budget ? { team } : { mine: f.mine }) })}>Accept and play</button>{' '}
      <button className={btn} disabled={busy} onClick={() => call({ action: 'decline', code: invite.code })}>Decline</button>
    </div>);
  } else if (m?.status === 'drafting') {
    body = <Draft m={m} side={m.opponent === uid ? 'B' : 'A'} busy={busy} call={call} />;
  } else if (m?.status === 'waiting') {
    body = (<div className="card space-y-3">
      <p>Waiting for your friend. Invite code: <b className="text-2xl">{m.code}</b></p>
      <input className="inp" readOnly value={link} onFocus={(e) => e.target.select()} />
      <a className={btn} href={`https://wa.me/?text=${encodeURIComponent('Play a cricket match with me: ' + link)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>{' '}
      <button className={btn} disabled={busy} onClick={() => call({ action: 'cancel', id: m.id })}>Cancel invite</button>
    </div>);
  } else if (m?.status === 'cancelled') {
    body = (<div className="card space-y-3"><p>This match was cancelled or declined.</p><button className={btn} onClick={() => setM(null)}>New match</button></div>);
  } else if (!S?.innings) {
    const teams = PRESETS.map((p) => [p.id, p.name]);
    body = (<div className="card space-y-3">
      <div className="flex gap-2">{[['preset', 'Preset XI'], ['budget', 'Budget XI'], ['draft', 'Draft XI']].map(([k, t]) => <button key={k} className={`${btn} ${mode === k ? 'bg-white/20' : ''}`} onClick={() => { setMode(k); setTeam(null); }}>{t}</button>)}</div>
      {mode === 'preset' && <>{pick('Your team', 'mine', teams)}{pick('AI team', 'ai', teams)}</>}
      {pick('Match length', 'overs', [[5, '5 overs'], [10, '10 overs'], [20, '20 overs']])}
      {mode === 'preset' && <p className="text-sm opacity-70">Your XI: {PRESETS.find((p) => p.id === f.mine).players.slice(0, 11).join(', ')}</p>}
      {mode === 'budget' && <Builder onReady={setTeam} />}
      {mode === 'draft' && <p className="text-sm opacity-70">You and your opponent take turns until each has 15 players. No player can be picked twice.</p>}
      <button className={btn} disabled={busy || (mode === 'preset' ? f.mine === f.ai : mode === 'budget' && !team)} onClick={() => { lastTeam.current = team; call(mode === 'preset' ? { action: 'create', ...f } : { action: 'create', overs: f.overs, ...(mode === 'draft' ? { draft: true } : { team }) }); }}>Play vs AI</button>{' '}
      <button className={btn} disabled={busy || (mode === 'budget' && !team)} onClick={() => call(mode === 'preset' ? { action: 'invite', mine: f.mine, overs: f.overs } : { action: 'invite', overs: f.overs, ...(mode === 'draft' ? { draft: true } : { team }) })}>Invite a friend</button>
      <div className="flex gap-2"><input className="inp" placeholder="Have a code? Type it" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className={btn} disabled={busy || !code} onClick={() => call({ action: 'peek', code })}>Join</button></div>
    </div>);
  } else {
    const done = S.status === 'finished', turn = done ? {} : stepInfo(S), mine = m.opponent === uid ? 'B' : 'A', step = turn.need === mine ? turn.step : null, inn = S.innings[S.inn - 1], chase = !done && chaseInfo(S);
    body = (<div className="card space-y-3">
      {S.innings.map((i, k) => <p key={k} className="text-2xl font-bold">{S.sides[i.bat].team}: {i.runs}/{i.wkts} <span className="text-base opacity-70">({oversText(i.balls)} of {S.overs || 20})</span></p>)}
      {chase && <p>Need {chase.need} from {chase.left} balls</p>}
      {done && <p className="text-xl font-bold">🏆 {S.result?.text || (S.result?.fid ? `${S.result.fid === 'you' ? S.sides.A.team : S.sides.B.team} won` : 'Match tied')}</p>}
      {!done && m.opponent && <p className="font-bold">{step ? 'Your turn' : "Waiting for your friend's move"}{endsAt ? ` · ${Math.max(0, Math.ceil((endsAt - now) / 1000))}s` : ''}</p>}
      {!done && step === 'toss' && <div className="space-x-2">You won the toss: {['bat', 'bowl'].map((e) => <button key={e} className={btn} disabled={busy} onClick={() => play({ elect: e })}>{e}</button>)}</div>}
      {!done && step === 'ball' && <>
        <p>On strike: <b>{S.sides[inn.bat].xi[inn.striker].name}</b>. Pick a shot:</p>
        <div className="flex flex-wrap gap-2">{SHOTS.map((s) => { const t = shotTable(S, s); return <button key={s} className={btn} disabled={busy} onClick={() => play({ shot: s })}>{s === 0 ? 'Defend' : s}<span className="block text-xs opacity-60">out {Math.round(t.out * 100)}%</span></button>; })}</div>
      </>}
      {!done && step === 'bowler' && <>
        <p>Choose a plan, then your bowler:</p>
        <select className="inp" value={plan} onChange={(e) => setPlan(e.target.value)}><option value="hunt">Hunt wickets</option><option value="balanced">Balanced</option><option value="tight">Keep it tight</option></select>
        <div className="flex flex-wrap gap-2">{S.sides[inn.bowl].xi.map((p, i) => (p.role === 'Bowler' || p.role === 'All-rounder') && <button key={i} className={btn} disabled={busy || i === inn.last || (inn.bowlers[i]?.b || 0) >= maxBowlBalls(S)} onClick={() => play({ bowler: i, plan })}>{p.name} <span className="text-xs opacity-60">{oversText(inn.bowlers[i]?.b || 0)}</span></button>)}</div>
      </>}
      {!done && (step === 'ball' || step === 'bowler') && <Impact team={S.sides[mine]} value={imp} onChange={setImp} />}
      {S.lastBall && <p className="font-bold">{S.lastBall.txt}</p>}
      {inn?.overs.slice(-3).reverse().map((o) => <p key={o.n} className="text-sm opacity-70">Over {o.n}, {o.bowler}: {o.tok.join(' ')} ({o.runs})</p>)}
      {S.log.slice(-3).map((l, i) => <p key={i} className="text-sm opacity-70">{l}</p>)}
      {done && <div className="space-x-2">{m.opponent && m.setup?.next && m.setup.by !== uid
          ? <button className={btn} disabled={busy} onClick={() => call({ action: 'join', code: m.setup.next })}>Accept rematch</button>
          : <button className={btn} disabled={busy} onClick={() => call({ action: 'rematch', id: m.id })}>{m.opponent ? 'Ask for rematch' : 'Rematch'}</button>}
        <button className={btn} onClick={() => setM(null)}>New match</button></div>}
      {!done && !m.opponent && <button className="text-sm underline opacity-60" onClick={() => setM(null)}>Leave and pick new teams</button>}
    </div>);
  }
  return (<main className="mx-auto max-w-xl space-y-4 p-4">
    <Link href="/" className="underline">← Home</Link>
    <h1 className="text-3xl font-bold uppercase">Standalone Match Arena</h1>
    {err && <p className="text-red-400">{err}</p>}
    {body}
    {!S && !m && !invite && <History uid={uid} />}
    {busy && <p className="opacity-60">Loading…</p>}
  </main>);
}
