'use client';
import { useEffect, useState } from 'react';
import { playerRating } from '../../lib/rating';
import { chip } from './picker';

// The preset XI is fixed; you choose captain and vice-captain. Starts with the two highest rated.
export default function PresetPick({ preset, players, onReady }) {
  const xi = preset.players.slice(0, 11).map((n) => players.find((p) => p.name === n)).filter(Boolean);
  const [lead, setLead] = useState(null);
  useEffect(() => { if (xi.length === 11 && !lead) { const [a, b] = [...xi].sort((x, y) => playerRating(y) - playerRating(x)); setLead({ captain: a.name, vice: b.name }); } }, [xi.length]);
  useEffect(() => { onReady(lead); }, [lead]);
  const set = (k, n) => { const other = k === 'captain' ? 'vice' : 'captain'; setLead({ ...lead, [k]: n, ...(lead[other] === n && { [other]: lead[k] }) }); };
  return (<div className="card divide-y divide-white/10">
    {xi.map((p) => (<div key={p.id} className="flex items-center gap-2 py-1">
      <span className="flex-1">{p.name}{p.overseas ? ' ✈' : ''}<span className="block text-xs text-slate-400">{p.role} · {playerRating(p)}</span></span>
      {[['captain', 'C'], ['vice', 'VC']].map(([k, t]) => <button key={k} className={chip(lead?.[k] === p.name)} aria-pressed={lead?.[k] === p.name} disabled={!lead} onClick={() => set(k, p.name)}>{t}</button>)}
    </div>))}
    {xi.length < 11 && <p className="py-2 text-slate-400">Loading players…</p>}
  </div>);
}
