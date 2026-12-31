'use client';
import { useState } from 'react';
import { oversText } from '../matchengine';

const rate = (a, b, x) => (b ? ((a * x) / b).toFixed(2) : '-');
const num = 'w-8 py-2 text-right align-top tabular-nums sm:w-12';

// Full scorecard, one tab per team: batting, extras, yet to bat, fall of wickets, bowling.
export default function Scorecard({ S }) {
  const current = S.innings[S.inn - 1]?.bat || 'A';
  const [tab, setTab] = useState(null);
  const bat = tab || current, side = S.sides[bat], inn = S.innings.find((i) => i.bat === bat);
  const rows = inn ? Object.entries(inn.batters).sort(([a], [b]) => parseInt(a) - parseInt(b) || (a.endsWith('x') ? -1 : 1)) : [];
  const played = new Set(rows.map(([, b]) => b.n)), waiting = side.xi.filter((p) => !played.has(p.name));
  const mark = (n) => { const i = side.xi.findIndex((p) => p.name === n); return `${i === side.captain ? ' (C)' : ''}${side.xi[i]?.role === 'Wicketkeeper' ? ' (Wk)' : ''}`; };
  const atCrease = (k) => inn && !inn.done && S.status !== 'finished' && (+k === inn.striker ? ' *' : +k === inn.non ? '' : null);
  const head = (first, cols) => <tr className="border-b border-white/15 text-xs text-slate-400"><th className="py-2 text-left font-normal">{first}</th>{cols.map((c) => <th key={c} className={`${num} font-normal`}>{c}</th>)}</tr>;

  return (<section aria-label="Scorecard" className="card !p-3 text-sm">
    <div className="flex border-b border-white/15">{['A', 'B'].map((k) => <button key={k} aria-pressed={bat === k} onClick={() => setTab(k)} className={`min-h-[44px] flex-1 border-b-2 font-bold ${bat === k ? 'border-amber-400' : 'border-transparent text-slate-400'}`}>{S.sides[k].team}</button>)}</div>
    {!inn ? <p className="py-3 text-slate-400">Yet to bat: {side.xi.map((p) => p.name).join(' · ')}</p> : <>
      <table className="w-full"><thead>{head('Batting', ['R', 'B', '4s', '6s', 'S/R'])}</thead><tbody>
        {rows.map(([k, b]) => <tr key={k} className="border-b border-white/10">
          <td className="py-2 pr-1">{b.n}{mark(b.n)}{atCrease(k) === ' *' ? ' *' : ''}<span className="block text-xs text-slate-400">{b.out || (typeof atCrease(k) === 'string' ? 'batting' : 'not out')}</span></td>
          <td className={`${num} font-bold`}>{b.r}</td><td className={num}>{b.b}</td><td className={num}>{b.f}</td><td className={num}>{b.s}</td><td className={`${num} !w-12 text-xs`}>{rate(b.r, b.b, 100)}</td></tr>)}
      </tbody></table>
      <p className="flex justify-between border-b border-white/10 py-2"><span>Extras (wides)</span><b>{inn.extras}</b></p>
      <p className="flex justify-between border-b border-white/10 py-2"><span>Total</span><b>{inn.runs} ({inn.wkts} wkts, {oversText(inn.balls)} ov)</b></p>
      {waiting.length > 0 && <p className="border-b border-white/10 py-2"><span className="block text-slate-400">{inn.done || S.status === 'finished' ? 'Did not bat' : 'Yet to bat'}</span>{waiting.map((p) => p.name).join(' · ')}</p>}
      {inn.fow.length > 0 && <p className="py-2"><span className="block text-slate-400">Fall of wickets</span>{inn.fow.join(' · ')}</p>}
      <table className="w-full border-t border-white/15"><thead>{head('Bowling', ['O', 'M', 'R', 'W', 'Econ'])}</thead><tbody>
        {Object.entries(inn.bowlers).map(([k, w]) => <tr key={k} className="border-b border-white/10">
          <td className="py-2 pr-1">{w.n}</td><td className={num}>{oversText(w.b)}</td><td className={num}>{inn.overs.filter((o) => o.bowler === w.n && o.runs === 0).length}</td>
          <td className={num}>{w.r}</td><td className={`${num} font-bold`}>{w.w}</td><td className={`${num} !w-12 text-xs`}>{rate(w.r, w.b, 6)}</td></tr>)}
      </tbody></table>
    </>}
  </section>);
}
