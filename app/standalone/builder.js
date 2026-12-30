'use client';
import { useEffect, useState } from 'react';
import { sb } from '../../lib/supabase';
import { BUDGET, playerPrice, playerRating } from '../../lib/rating';
import { SQUAD_SIZE, budgetPickProblem, spent } from '../../lib/teamrules';
import XiPicker, { btn } from './picker';
import PlayerList from './playerlist';

export function usePlayers() {
  const [all, setAll] = useState([]);
  useEffect(() => { sb.from('players').select('*').then(({ data }) => data && setAll([...data].sort((a, b) => playerRating(b) - playerRating(a)))); }, []);
  return all;
}

// Pick 15 players with 100 credits, then the XI, captain and vice-captain. onReady gets the team, or null.
export default function Builder({ onReady }) {
  const all = usePlayers();
  const [ids, setIds] = useState([]), [xi, setXi] = useState(null), [note, setNote] = useState('');
  const squad = ids.map((i) => all.find((p) => p.id === i)).filter(Boolean);
  useEffect(() => { onReady(xi && ids.length === SQUAD_SIZE ? { squad: ids, ...xi } : null); }, [ids, xi]);
  const add = (p) => { const why = budgetPickProblem(squad, p, []); setNote(why || ''); if (!why) setIds([...ids, p.id]); };

  return (<div className="space-y-3">
    <p className="font-bold">Credits left: {BUDGET - spent(squad)} · Squad {squad.length}/{SQUAD_SIZE}</p>
    {note && <p className="text-sm text-red-400">{note}</p>}
    <PlayerList players={all.filter((p) => !ids.includes(p.id))} action={(p) => <button className={btn} disabled={squad.length >= SQUAD_SIZE} onClick={() => add(p)}>{playerPrice(p)} cr +</button>} />
    <XiPicker squad={squad} onReady={setXi} info={(p) => `${playerPrice(p)} cr`} onRemove={(id) => setIds(ids.filter((i) => i !== id))} />
    <p className="text-sm opacity-60">Overseas bench players cannot come on as Impact Player.</p>
  </div>);
}
