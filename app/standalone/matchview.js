'use client';
import { useState } from 'react';
import { stepInfo, shotTable, chaseInfo, oversText, maxBowlBalls, SHOTS } from '../matchengine';
import { Impact } from './extras';
import { btn } from './picker';

// The match screen (moved unchanged from page.js; it is redesigned in Part 2)
export default function MatchView({ m, uid, busy, call, endsAt, now, onNew }) {
  const [plan, setPlan] = useState('balanced'), [imp, setImp] = useState({ out: '', in: '' });
  const S = m.state;
  const play = (choice) => {
    const swap = imp.out !== '' && imp.in !== '' && !choice.elect ? { impact: { out: +imp.out, in: +imp.in } } : {};
    if (swap.impact) setImp({ out: '', in: '' });
    call({ action: 'play', id: m.id, ver: m.ver, choice: { ...choice, ...swap } });
  };
    const done = S.status === 'finished', turn = done ? {} : stepInfo(S), mine = m.opponent === uid ? 'B' : 'A', step = turn.need === mine ? turn.step : null, inn = S.innings[S.inn - 1], chase = !done && chaseInfo(S);
    return (<div className="card space-y-3">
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
        <button className={btn} onClick={() => onNew()}>New match</button></div>}
      {!done && !m.opponent && <button className="text-sm underline opacity-60" onClick={() => onNew()}>Leave and pick new teams</button>}
    </div>);
}
