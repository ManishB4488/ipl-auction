'use client';
import { useEffect, useState } from 'react';
import { sb } from '../../lib/supabase';
import { BUDGET, playerPrice, playerRating } from '../../lib/rating';
import { SQUAD_SIZE, budgetPickProblem, spent } from '../../lib/teamrules';
import XiPicker, { btn } from './picker';
import PlayerList from './playerlist';
import Tabs from './tabs';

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
  const add = (p) => { const why = budgetPickProblem(squad, p, []); setNote(why ? `${p.name}: ${why}` : ''); if (!why) setIds([...ids, p.id]); };

  return (<div className="space-y-2">
    <div className="sticky top-14 z-20 rounded-lg border border-ipl-gold/40 bg-ipl-navy p-2">
      <p className="flex justify-between font-bold"><span className="text-ipl-gold">{BUDGET - spent(squad)} credits left</span><span>Squad {squad.length}/{SQUAD_SIZE}</span></p>
      {note && <p role="alert" className="text-sm text-red-300">{note}</p>}
    </div>
    <Tabs labels={['Players', `My team (${squad.length})`]}
      left={<PlayerList players={all.filter((p) => !ids.includes(p.id))} action={(p) => <button className={btn} aria-label={`Add ${p.name}`} disabled={squad.length >= SQUAD_SIZE} onClick={() => add(p)}>{playerPrice(p)} cr +</button>} />}
      right={<>{!squad.length && <p className="text-slate-400">No players yet. Add them from the Players list.</p>}
        <XiPicker squad={squad} onReady={setXi} info={(p) => `${playerPrice(p)} cr`} onRemove={(id) => setIds(ids.filter((i) => i !== id))} />
        <p className="mt-2 text-sm text-slate-400">Overseas bench players cannot come on as Impact Player.</p></>} />
  </div>);
}
