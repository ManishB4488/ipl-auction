'use client';
import { useEffect, useState } from 'react';
import { sb } from '../../lib/supabase';
import { BUDGET, playerPrice, playerRating } from '../../lib/rating';
import { SQUAD_SIZE, XI_SIZE, bestXI, budgetPickProblem, spent, xiProblems } from '../../lib/teamrules';

const btn = 'rounded-lg border border-white/20 px-3 py-1 font-bold hover:bg-white/10 disabled:opacity-40';

// Pick 15 players with 100 credits, then the XI, captain and vice-captain. onReady gets the team, or null.
export default function Builder({ onReady }) {
  const [all, setAll] = useState([]), [ids, setIds] = useState([]), [xiIds, setXi] = useState([]);
  const [q, setQ] = useState(''), [role, setRole] = useState(''), [from, setFrom] = useState('');
  const [c, setC] = useState(0), [v, setV] = useState(0), [note, setNote] = useState('');

  useEffect(() => { sb.from('players').select('*').then(({ data, error }) => { if (error) setNote(error.message); else setAll([...data].sort((a, b) => playerRating(b) - playerRating(a))); }); }, []);

  const byId = new Map(all.map((p) => [p.id, p]));
  const squad = ids.map((i) => byId.get(i)).filter(Boolean), xi = squad.filter((p) => xiIds.includes(p.id));
  const problems = squad.length < SQUAD_SIZE ? [`Pick ${SQUAD_SIZE - squad.length} more players`] : xiProblems(xi, c, v);

  useEffect(() => { onReady(problems.length ? null : { squad: ids, xi: xiIds, captain: c, vice: v }); }, [ids, xiIds, c, v, all.length]);

  const add = (p) => { const why = budgetPickProblem(squad, p, []); setNote(why || ''); if (!why) setIds([...ids, p.id]); };
  const drop = (id) => { setIds(ids.filter((i) => i !== id)); setXi(xiIds.filter((i) => i !== id)); };
  const auto = () => {
    const best = bestXI(squad); if (!best) return;
    setXi(best.map((p) => p.id));
    const [a, b] = [...best].sort((x, y) => playerRating(y) - playerRating(x)); setC(a.id); setV(b.id);
  };
  const list = all.filter((p) => !ids.includes(p.id) && p.name.toLowerCase().includes(q.toLowerCase())
    && (!role || p.role === role) && (!from || (from === 'os') === p.overseas)).slice(0, 40);

  return (<div className="space-y-3">
    <p className="font-bold">Credits left: {BUDGET - spent(squad)} · Squad {squad.length}/{SQUAD_SIZE} · XI {xi.length}/{XI_SIZE}</p>
    {squad.map((p) => (<div key={p.id} className="flex items-center gap-2 text-sm">
      <label className="flex-1"><input type="checkbox" checked={xiIds.includes(p.id)} disabled={!xiIds.includes(p.id) && xi.length >= XI_SIZE}
        onChange={(e) => setXi(e.target.checked ? [...xiIds, p.id] : xiIds.filter((i) => i !== p.id))} /> {p.name}{p.overseas ? ' ✈' : ''} <span className="opacity-60">{p.role} · {playerRating(p)} · {playerPrice(p)} cr</span></label>
      {xiIds.includes(p.id) && <><button className={btn} onClick={() => { setC(p.id); if (v === p.id) setV(0); }}>{c === p.id ? '★ C' : 'C'}</button>
        <button className={btn} onClick={() => { setV(p.id); if (c === p.id) setC(0); }}>{v === p.id ? '★ VC' : 'VC'}</button></>}
      <button className={btn} aria-label={`Remove ${p.name}`} onClick={() => drop(p.id)}>✕</button>
    </div>))}
    {squad.length === SQUAD_SIZE && <button className={btn} onClick={auto}>Auto-pick XI, C and VC</button>}
    {problems.map((t) => <p key={t} className="text-sm text-yellow-300">{t}</p>)}
    <p className="text-sm opacity-60">Tick 11 players for your XI. Overseas bench players cannot come on as Impact Player.</p>
    <input className="inp" placeholder="Search player" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="flex gap-2">
      <select className="inp" value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option>{['Batter', 'Wicketkeeper', 'All-rounder', 'Bowler'].map((r) => <option key={r}>{r}</option>)}</select>
      <select className="inp" value={from} onChange={(e) => setFrom(e.target.value)}><option value="">All countries</option><option value="in">Indian</option><option value="os">Overseas</option></select>
    </div>
    {note && <p className="text-sm text-red-400">{note}</p>}
    <div className="max-h-80 space-y-1 overflow-y-auto">{list.map((p) => (<div key={p.id} className="flex items-center gap-2 text-sm">
      <span className="flex-1">{p.name} <span className="opacity-60">{p.role} · {p.country} · rating {playerRating(p)}</span></span>
      <button className={btn} disabled={squad.length >= SQUAD_SIZE} onClick={() => add(p)}>{playerPrice(p)} cr +</button>
    </div>))}</div>
  </div>);
}
