'use client';
import { useState } from 'react';
import { SQUAD_SIZE, pickProblem } from '../../lib/teamrules';
import { draftTurn } from '../../lib/draft';
import { usePlayers } from './builder';
import XiPicker, { btn } from './picker';
import PlayerList from './playerlist';

export default function Draft({ m, side, busy, call }) {
  const all = usePlayers(), [xi, setXi] = useState(null);
  const { picks, xi: done } = m.setup, turn = draftTurn(picks.length), over = picks.length >= SQUAD_SIZE * 2;
  const byId = new Map(all.map((p) => [p.id, p]));
  const squadOf = (s) => picks.filter((_, i) => draftTurn(i) === s).map((i) => byId.get(i)).filter(Boolean);
  const mine = squadOf(side), theirs = squadOf(side === 'A' ? 'B' : 'A');
  const pick = (player) => call({ action: 'pick', id: m.id, ver: m.ver, player });
  const names = (list) => list.map((p) => p.name).join(', ') || 'No players yet';

  return (<div className="card space-y-3">
    <p className="text-xl font-bold">{over ? 'Draft complete. Choose your XI.' : turn === side ? `Your pick (${mine.length + 1}/${SQUAD_SIZE})` : "Waiting for your friend's pick"}</p>
    {!over && turn === side && <>
      <button className={btn} disabled={busy} onClick={() => pick(null)}>Auto pick for me</button>
      <PlayerList players={all.filter((p) => !picks.includes(p.id))} action={(p) => { const why = pickProblem(mine, p, { taken: picks }); return <button className={btn} disabled={busy || !!why} title={why || ''} onClick={() => pick(p.id)}>Pick</button>; }} />
    </>}
    {!over && <><p className="text-sm"><b>Your squad ({mine.length}):</b> {names(mine)}</p></>}
    <p className="text-sm opacity-70"><b>Opponent ({theirs.length}):</b> {names(theirs)}</p>
    {over && (done[side] ? <p>Team saved. Waiting for your friend to choose an XI.</p> : <>
      <XiPicker squad={mine} onReady={setXi} />
      <button className={btn} disabled={busy || !xi} onClick={() => call({ action: 'lineup', id: m.id, team: xi })}>Confirm team and start</button>
    </>)}
    <button className="text-sm underline opacity-60" disabled={busy} onClick={() => call({ action: 'cancel', id: m.id })}>Cancel draft</button>
  </div>);
}
