'use client';
import { useEffect, useState } from 'react';
import { playerRating } from '../../lib/rating';
import { XI_SIZE, bestXI, xiProblems } from '../../lib/teamrules';

export const btn = 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/20 px-3 font-semibold hover:bg-white/10 disabled:opacity-40';
export const main = 'inline-flex min-h-[44px] items-center justify-center rounded-lg bg-amber-400 px-4 font-bold text-black disabled:opacity-40';
export const chip = (on) => (on ? main : btn);

// Choose 11 from a squad, plus captain and vice-captain. onReady gets { xi, captain, vice } or null.
export default function XiPicker({ squad, onReady, info, onRemove }) {
  const [xiIds, setXi] = useState([]), [c, setC] = useState(0), [v, setV] = useState(0);
  const xi = squad.filter((p) => xiIds.includes(p.id));
  const problems = xiProblems(xi, c, v);
  useEffect(() => { onReady(problems.length ? null : { xi: xi.map((p) => p.id), captain: c, vice: v }); }, [squad.map((p) => p.id).join(), xiIds, c, v]);
  const auto = () => {
    const best = bestXI(squad); if (!best) return;
    setXi(best.map((p) => p.id));
    const [a, b] = [...best].sort((x, y) => playerRating(y) - playerRating(x)); setC(a.id); setV(b.id);
  };
  return (<div className="space-y-2">
    <p className="font-bold">Your XI {xi.length}/{XI_SIZE}</p>
    {squad.map((p) => (<div key={p.id} className="flex items-center gap-2 text-sm">
      <label className="flex min-h-[44px] flex-1 items-center gap-2"><input className="h-5 w-5 shrink-0" type="checkbox" checked={xiIds.includes(p.id)} disabled={!xiIds.includes(p.id) && xi.length >= XI_SIZE}
        onChange={(e) => setXi(e.target.checked ? [...xiIds, p.id] : xiIds.filter((i) => i !== p.id))} /><span>{p.name}{p.overseas ? ' ✈' : ''} <span className="block text-xs opacity-60">{p.role} · {playerRating(p)}{info ? ` · ${info(p)}` : ''}</span></span></label>
      {xiIds.includes(p.id) && <><button className={btn} onClick={() => { setC(p.id); if (v === p.id) setV(0); }}>{c === p.id ? '★ C' : 'C'}</button>
        <button className={btn} onClick={() => { setV(p.id); if (c === p.id) setC(0); }}>{v === p.id ? '★ VC' : 'VC'}</button></>}
      {onRemove && <button className={btn} aria-label={`Remove ${p.name}`} onClick={() => onRemove(p.id)}>✕</button>}
    </div>))}
    {squad.length >= XI_SIZE && <button className={btn} onClick={auto}>Auto-pick XI, C and VC</button>}
    {squad.length >= XI_SIZE && problems.map((t) => <p key={t} className="text-sm text-yellow-300">{t}</p>)}
  </div>);
}
