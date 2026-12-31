'use client';
import { useState } from 'react';
import { playerRating } from '../../lib/rating';
import { btn } from './picker';

// Search by name, filter by role and country. `action` draws the button for each player.
export default function PlayerList({ players, action }) {
  const [q, setQ] = useState(''), [role, setRole] = useState(''), [from, setFrom] = useState('');
  const found = players.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())
    && (!role || p.role === role) && (!from || (from === 'os') === p.overseas));
  return (<div className="space-y-2">
    <input className="inp" type="search" placeholder="🔍 Search player by name" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="flex gap-2">
      <select className="inp" value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option>{['Batter', 'Wicketkeeper', 'All-rounder', 'Bowler'].map((r) => <option key={r}>{r}</option>)}</select>
      <select className="inp" value={from} onChange={(e) => setFrom(e.target.value)}><option value="">All countries</option><option value="in">Indian</option><option value="os">Overseas</option></select>
    </div>
    <div className="max-h-[55vh] space-y-1 overflow-y-auto">
      {found.slice(0, 40).map((p) => (<div key={p.id} className="flex items-center gap-2 text-sm">
        <span className="flex-1">{p.name} <span className="opacity-60">{p.role} · {p.country} · rating {playerRating(p)}</span></span>
        {action(p)}
      </div>))}
      {players.length > 0 && !found.length && <p className="text-sm opacity-60">No player found. He may already be picked.</p>}
    </div>
  </div>);
}
