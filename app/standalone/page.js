'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { sb, ensureUser } from '../../lib/supabase';
import { PRESETS } from '../../lib/presets';
import { stepInfo, shotTable, chaseInfo, oversText, maxBowlBalls, SHOTS } from '../matchengine';

const btn = 'rounded-lg border border-white/20 px-3 py-2 font-bold hover:bg-white/10 disabled:opacity-40';

export default function Standalone() {
  const [m, setM] = useState(null), [busy, setBusy] = useState(true), [err, setErr] = useState('');
  const [f, setF] = useState({ mine: 't1', ai: 't2', overs: 5 }), [plan, setPlan] = useState('balanced');

  useEffect(() => { (async () => {
    try {
      await ensureUser();
      const { data, error } = await sb.from('standalone_matches').select('*').eq('status', 'playing').limit(1);
      if (error) throw error;
      setM(data[0] || null);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  })(); }, []);

  async function call(body) {
    setBusy(true); setErr('');
    try {
      const { data: { session } } = await sb.auth.getSession();
      const r = await fetch('/api/standalone', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(body) });
      const j = await r.json();
      if (j.match) setM(j.match);
      if (j.error) setErr(j.error);
    } catch { setErr('Network problem. Try again.'); }
    setBusy(false);
  }
  const play = (choice) => call({ action: 'play', id: m.id, ver: m.ver, choice });
  const pick = (label, k, opts) => (<label className="block text-sm">{label}
    <select className="inp mt-1" value={f[k]} onChange={(e) => setF({ ...f, [k]: k === 'overs' ? +e.target.value : e.target.value })}>
      {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select></label>);

  const S = m?.state;
  let body;
  if (!S) {
    const teams = PRESETS.map((p) => [p.id, p.name]);
    body = (<div className="card space-y-3">
      {pick('Your team', 'mine', teams)}
      {pick('AI team', 'ai', teams)}
      {pick('Match length', 'overs', [[5, '5 overs'], [10, '10 overs'], [20, '20 overs']])}
      <p className="text-sm opacity-70">Your XI: {PRESETS.find((p) => p.id === f.mine).players.slice(0, 11).join(', ')}</p>
      <button className={btn} disabled={busy || f.mine === f.ai} onClick={() => call({ action: 'create', ...f })}>Start match</button>
    </div>);
  } else {
    const done = S.status === 'finished', { step } = done ? {} : stepInfo(S), inn = S.innings[S.inn - 1], chase = !done && chaseInfo(S);
    body = (<div className="card space-y-3">
      {S.innings.map((i, k) => <p key={k} className="text-2xl font-bold">{S.sides[i.bat].team}: {i.runs}/{i.wkts} <span className="text-base opacity-70">({oversText(i.balls)} of {S.overs || 20})</span></p>)}
      {chase && <p>Need {chase.need} from {chase.left} balls</p>}
      {done && <p className="text-xl font-bold">🏆 {S.result?.text || (S.result?.fid ? `${S.result.fid === 'you' ? S.sides.A.team : S.sides.B.team} won` : 'Match tied')}</p>}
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
      {S.lastBall && <p className="font-bold">{S.lastBall.txt}</p>}
      {inn?.overs.slice(-3).reverse().map((o) => <p key={o.n} className="text-sm opacity-70">Over {o.n}, {o.bowler}: {o.tok.join(' ')} ({o.runs})</p>)}
      {S.log.slice(-3).map((l, i) => <p key={i} className="text-sm opacity-70">{l}</p>)}
      {done && <div className="space-x-2"><button className={btn} disabled={busy} onClick={() => call({ action: 'create', ...f, overs: S.overs || 20, mine: PRESETS.find((p) => p.name === S.sides.A.team).id, ai: PRESETS.find((p) => p.name === S.sides.B.team).id })}>Rematch</button>
        <button className={btn} onClick={() => setM(null)}>New match</button></div>}
      {!done && <button className="text-sm underline opacity-60" onClick={() => setM(null)}>Leave and pick new teams</button>}
    </div>);
  }
  return (<main className="mx-auto max-w-xl space-y-4 p-4">
    <Link href="/" className="underline">← Home</Link>
    <h1 className="text-3xl font-bold uppercase">Standalone Match Arena</h1>
    {err && <p className="text-red-400">{err}</p>}
    {body}
    {busy && <p className="opacity-60">Loading…</p>}
  </main>);
}
