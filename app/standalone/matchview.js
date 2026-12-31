'use client';
import { useState } from 'react';
import { stepInfo, shotTable, chaseInfo, oversText, maxBowlBalls, SHOTS } from '../matchengine';
import { Impact } from './extras';
import Scorecard from './scorecard';
import { btn, main, chip } from './picker';

const ball = (t) => (t === 'W' ? 'bg-red-500 text-white' : t === 4 || t === 6 || t === '4' || t === '6' ? 'bg-ipl-gold text-black' : 'bg-white/10');

export default function MatchView({ m, uid, busy, call, endsAt, now, onNew }) {
  const [plan, setPlan] = useState('balanced'), [imp, setImp] = useState({ out: '', in: '' });
  const S = m.state, done = S.status === 'finished', toss = S.status === 'toss';
  const mine = m.opponent === uid ? 'B' : 'A', turn = done ? {} : stepInfo(S), step = turn.need === mine ? turn.step : null;
  const inn = S.innings[S.inn - 1], chase = !done && chaseInfo(S);
  const play = (choice) => {
    const swap = imp.out !== '' && imp.in !== '' && !choice.elect ? { impact: { out: +imp.out, in: +imp.in } } : {};
    if (swap.impact) setImp({ out: '', in: '' });
    call({ action: 'play', id: m.id, ver: m.ver, choice: { ...choice, ...swap } });
  };
  const tossLine = S.toss.elected && `🪙 ${S.sides[S.toss.winner].team} won the toss and chose to ${S.toss.elected}`;
  const bat = (i) => inn.batters[i], bowler = inn && (inn.bowlers[S.cur?.bowler] || null);
  const over = S.cur?.tok?.length ? S.cur.tok : inn?.overs.at(-1)?.tok || [];
  const won = done && S.result?.fid ? S.result.fid === S.sides[mine].fid : null;
  const all = (key) => S.innings.flatMap((i) => Object.values(i[key]));
  const topBat = done && all('batters').sort((a, b) => b.r - a.r || a.b - b.b)[0], topBowl = done && all('bowlers').sort((a, b) => b.w - a.w || a.r - b.r)[0];

  return (<div className="space-y-3">
    {inn && !done && <div aria-live="polite" className="sticky top-14 z-20 rounded-xl border border-ipl-gold/40 bg-ipl-navy p-3">
      <div className="flex items-end justify-between gap-2">
        <p className="font-bold">{S.sides[inn.bat].team}<span className="block text-3xl tabular-nums">{inn.runs}/{inn.wkts} <span className="text-base text-slate-400">({oversText(inn.balls)}/{S.overs || 20})</span></span></p>
        <p className="text-right text-sm">CRR {inn.balls ? ((inn.runs * 6) / inn.balls).toFixed(2) : '-'}{chase && <span className="block font-bold text-ipl-gold">Need {chase.need} from {chase.left}</span>}</p>
      </div>
      <p className="mt-1 flex justify-between gap-2 text-sm"><span>{[inn.striker, inn.non].filter((i) => bat(i) && bat(i).out == null).map((i) => `${bat(i).n}${i === inn.striker ? '*' : ''} ${bat(i).r}(${bat(i).b})`).join('  ·  ')}</span>
        {bowler && <span className="text-right text-slate-300">{bowler.n} {bowler.w}/{bowler.r} ({oversText(bowler.b)})</span>}</p>
      <div className="mt-1 flex flex-wrap gap-1">{over.map((t, i) => <span key={i} className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-bold ${ball(t)}`}>{t === 0 ? '•' : t}</span>)}</div>
    </div>}

    {done && <div role="status" className="card text-center">
      <p className={`text-3xl font-bold uppercase ${won ? 'text-ipl-gold' : ''}`}>{won === null ? 'Match tied' : won ? '🏆 You won' : 'You lost'}</p>
      <p className="mt-1">{S.result?.text}</p>
      {S.innings.map((i, k) => <p key={k} className="text-lg tabular-nums">{S.sides[i.bat].team} <b>{i.runs}/{i.wkts}</b> <span className="text-slate-400">({oversText(i.balls)} ov)</span></p>)}
      <p className="mt-2 text-sm text-slate-300">{topBat && `Top score: ${topBat.n} ${topBat.r} (${topBat.b})`}{topBowl?.w > 0 && ` · Best bowling: ${topBowl.n} ${topBowl.w}/${topBowl.r}`}</p>
      <div className="mt-3 flex justify-center gap-2">
        {m.opponent && m.setup?.next && m.setup.by !== uid
          ? <button className={main} disabled={busy} onClick={() => call({ action: 'join', code: m.setup.next })}>Accept rematch</button>
          : <button className={main} disabled={busy} onClick={() => call({ action: 'rematch', id: m.id })}>{m.opponent ? 'Ask for rematch' : 'Rematch'}</button>}
        <button className={btn} onClick={onNew}>New match</button>
      </div>
    </div>}

    {tossLine && !done && inn?.balls === 0 && S.inn === 1 && <p className="card text-center font-bold">{tossLine}</p>}
    {toss && <div className="card space-y-3 text-center">
      <p className="text-3xl">🪙</p><p className="text-xl font-bold">{S.sides[S.toss.winner].team} won the toss</p>
      {step ? <div className="grid grid-cols-2 gap-2">{['bat', 'bowl'].map((e) => <button key={e} className={`${main} !min-h-[64px] text-lg`} disabled={busy} onClick={() => play({ elect: e })}>{e === 'bat' ? '🏏 Bat first' : '⚾ Bowl first'}</button>)}</div>
        : <p className="text-slate-400">Waiting for your friend to choose…</p>}
    </div>}

    {!done && m.opponent && <p className="text-center font-bold">{step ? 'Your turn' : "Waiting for your friend's move"}{endsAt ? ` · ${Math.max(0, Math.ceil((endsAt - now) / 1000))}s` : ''}</p>}

    {step === 'ball' && <div className="space-y-2">
      <p>On strike: <b>{S.sides[inn.bat].xi[inn.striker].name}</b>. Pick a shot:</p>
      <div className="grid grid-cols-5 gap-2">{SHOTS.map((s) => { const t = shotTable(S, s); return <button key={s} className={`${btn} !min-h-[64px] flex-col !px-1 text-xl`} disabled={busy} onClick={() => play({ shot: s })}>{s === 0 ? <span className="text-sm">Defend</span> : s}<span className="text-xs font-normal text-slate-400">out {Math.round(t.out * 100)}%</span></button>; })}</div>
    </div>}
    {step === 'bowler' && <div className="space-y-2">
      <p>Choose a plan, then your bowler:</p>
      <div className="flex gap-2">{[['hunt', 'Hunt wickets'], ['balanced', 'Balanced'], ['tight', 'Keep it tight']].map(([k, t]) => <button key={k} aria-pressed={plan === k} className={`${chip(plan === k)} flex-1 text-sm`} onClick={() => setPlan(k)}>{t}</button>)}</div>
      <div className="grid grid-cols-2 gap-2">{S.sides[inn.bowl].xi.map((p, i) => (p.role === 'Bowler' || p.role === 'All-rounder') && <button key={i} className={`${btn} !justify-between gap-1 text-left text-sm`} disabled={busy || i === inn.last || (inn.bowlers[i]?.b || 0) >= maxBowlBalls(S)} onClick={() => play({ bowler: i, plan })}>{p.name}<span className="text-xs text-slate-400">{oversText(inn.bowlers[i]?.b || 0)}</span></button>)}</div>
    </div>}
    {(step === 'ball' || step === 'bowler') && <Impact team={S.sides[mine]} value={imp} onChange={setImp} />}
    {!done && S.lastBall && <p aria-live="polite" className="text-center font-bold">{S.lastBall.txt}</p>}

    {inn && <Scorecard key={S.inn} S={S} />}
    {done && tossLine && <p className="text-center text-sm text-slate-400">{tossLine}</p>}
    {!done && !m.opponent && <button className="min-h-[44px] text-sm underline opacity-60" onClick={onNew}>Leave and pick new teams</button>}
  </div>);
}
