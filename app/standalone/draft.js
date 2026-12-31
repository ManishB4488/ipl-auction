'use client';
import { useState } from 'react';
import { SQUAD_SIZE, pickProblem } from '../../lib/teamrules';
import { draftTurn } from '../../lib/draft';
import { usePlayers } from './builder';
import XiPicker, { btn } from './picker';
import PlayerList from './playerlist';
import Tabs from './tabs';

export default function Draft({ m, side, busy, call }) {
  const all = usePlayers(), [xi, setXi] = useState(null);
  const { picks, xi: done } = m.setup, turn = draftTurn(picks.length), over = picks.length >= SQUAD_SIZE * 2;
  const byId = new Map(all.map((p) => [p.id, p]));
  const squadOf = (s) => picks.filter((_, i) => draftTurn(i) === s).map((i) => byId.get(i)).filter(Boolean);
  const mine = squadOf(side), theirs = squadOf(side === 'A' ? 'B' : 'A');
  const pick = (player) => call({ action: 'pick', id: m.id, ver: m.ver, player });
  const names = (list) => list.map((p) => p.name).join(', ') || 'No players yet';

  return (<div className="space-y-3">
    <p className="sticky top-14 z-20 rounded-lg border border-ipl-gold/40 bg-ipl-navy p-2 text-lg font-bold">{over ? 'Draft complete. Choose your XI.' : turn === side ? `Your pick (${mine.length + 1}/${SQUAD_SIZE})` : "Waiting for your friend's pick"}</p>
    {!over && <Tabs labels={['Players', `Squads (${mine.length}-${theirs.length})`]}
      left={turn === side ? <div className="space-y-2"><button className={btn} disabled={busy} onClick={() => pick(null)}>Auto pick for me</button>
        <PlayerList players={all.filter((p) => !picks.includes(p.id))} action={(p) => { const why = pickProblem(mine, p, { taken: picks }); return <button className={btn} aria-label={`Pick ${p.name}`} disabled={busy || !!why} title={why || ''} onClick={() => pick(p.id)}>Pick</button>; }} /></div>
        : <p className="text-slate-400">The player list opens on your turn.</p>}
      right={<div className="space-y-2 text-sm"><p><b>Your squad ({mine.length}):</b> {names(mine)}</p><p className="text-slate-400"><b>Opponent ({theirs.length}):</b> {names(theirs)}</p></div>} />}
    {over && (done[side] ? <p>Team saved. Waiting for your friend to choose an XI.</p> : <>
      <XiPicker squad={mine} onReady={setXi} />
      <button className={btn} disabled={busy || !xi} onClick={() => call({ action: 'lineup', id: m.id, team: xi })}>Confirm team and start</button>
    </>)}
    <button className="min-h-[44px] text-sm underline opacity-60" disabled={busy} onClick={() => call({ action: 'cancel', id: m.id })}>Cancel draft</button>
  </div>);
}
