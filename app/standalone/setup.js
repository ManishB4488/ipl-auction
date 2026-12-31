'use client';
import { useState } from 'react';
import { PRESETS } from '../../lib/presets';
import Builder, { usePlayers } from './builder';
import PresetPick from './preset';
import { btn, main, chip } from './picker';

const MODES = [['preset', 'Preset XI', 'A ready-made game team (not an official IPL line-up)'], ['budget', 'Budget XI', 'Build a squad with 100 credits'], ['draft', 'Draft XI', 'Take turns picking players']];
const teams = (skip) => PRESETS.filter((p) => p.id !== skip).map((p) => [p.id, p.name]);
const Select = ({ label, value, set, options }) => (<label className="block text-sm font-semibold">{label}
  <select className="inp mt-1" value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>);

export default function Setup({ busy, call }) {
  const [step, setStep] = useState(0), [mode, setMode] = useState('preset'), [opp, setOpp] = useState('ai'), [overs, setOvers] = useState(5);
  const [mine, setMine] = useState('t1'), [ai, setAi] = useState('t2'), [lead, setLead] = useState(null), [team, setTeam] = useState(null), [code, setCode] = useState('');
  const all = usePlayers();
  const steps = mode === 'draft' ? ['Mode', 'Opponent', 'Review'] : ['Mode', 'Opponent', 'Team', 'Review'];
  const at = steps[step];
  const rival = ai === mine ? teams(mine)[0][0] : ai;
  const ready = mode === 'preset' ? !!lead : mode === 'budget' ? !!team : true;
  const name = (id) => all.find((p) => p.id === id)?.name;
  const preset = PRESETS.find((p) => p.id === mine);
  const start = () => call({ action: opp === 'ai' ? 'create' : 'invite', overs, ...(mode === 'preset' ? { mine, ai: rival, ...lead } : mode === 'budget' ? { team } : { draft: true }) });

  return (<div className="space-y-3">
    <ol className="flex gap-1 text-center text-xs font-semibold">{steps.map((t, i) => <li key={t} className={`flex-1 border-b-4 pb-1 ${i <= step ? 'border-amber-400' : 'border-white/10 text-slate-500'}`}>{t}</li>)}</ol>

    {at === 'Mode' && <div className="grid gap-3 sm:grid-cols-3">{MODES.map(([k, t, d]) => <button key={k} onClick={() => { setMode(k); setTeam(null); setLead(null); setStep(1); }} className={`card min-h-[88px] text-left ${mode === k ? 'border-amber-400' : ''}`}><b className="block text-lg">{t}</b><span className="text-sm text-slate-400">{d}</span></button>)}</div>}
    {at === 'Mode' && <div className="card flex gap-2"><input className="inp" aria-label="Invite code" placeholder="Have an invite code?" value={code} onChange={(e) => setCode(e.target.value)} />
      <button className={btn} disabled={busy || !code} onClick={() => call({ action: 'peek', code })}>Join</button></div>}

    {at === 'Opponent' && <div className="card space-y-3">
      <div className="flex gap-2">{[['ai', 'Play AI'], ['friend', 'Invite a friend']].map(([k, t]) => <button key={k} className={`${chip(opp === k)} flex-1`} aria-pressed={opp === k} onClick={() => setOpp(k)}>{t}</button>)}</div>
      <p className="text-sm font-semibold">Match length</p>
      <div className="flex gap-2">{[5, 10, 20].map((n) => <button key={n} className={`${chip(overs === n)} flex-1`} aria-pressed={overs === n} onClick={() => setOvers(n)}>{n} overs</button>)}</div>
    </div>}

    {/* kept on screen (only hidden) so picks are not lost when going back and forth */}
    {step >= 2 && mode !== 'draft' && <div className={at === 'Team' ? 'space-y-3' : 'hidden'}>
      {mode === 'preset' && <><div className="card grid gap-3 sm:grid-cols-2"><Select label="Your team" value={mine} set={(v) => { setMine(v); setLead(null); }} options={teams()} />
        {opp === 'ai' && <Select label="AI team" value={rival} set={setAi} options={teams(mine)} />}</div>
        <PresetPick key={mine} preset={preset} players={all} onReady={setLead} /></>}
      {mode === 'budget' && <Builder onReady={setTeam} />}
    </div>}

    {at === 'Review' && <div className="card space-y-1">
      <p><b>{MODES.find((x) => x[0] === mode)[1]}</b> · {overs} overs · {opp === 'ai' ? 'against AI' : 'with a friend'}</p>
      {mode === 'preset' && <p>{preset.name}{opp === 'ai' ? ` vs ${PRESETS.find((p) => p.id === rival).name}` : ''} · C: {lead?.captain} · VC: {lead?.vice}</p>}
      {mode === 'budget' && team && <p className="text-sm text-slate-300">XI: {team.xi.map(name).join(', ')}<br />C: {name(team.captain)} · VC: {name(team.vice)}</p>}
      {mode === 'draft' && <p className="text-sm text-slate-300">15 picks each, then you choose your XI, captain and vice-captain.</p>}
    </div>}

    {step > 0 && <div className="sticky bottom-16 z-20 flex gap-2 rounded-xl border border-white/10 bg-ipl-navy/95 p-2 md:bottom-2">
      <button className={btn} onClick={() => setStep(step - 1)}>Back</button>
      {at === 'Review' ? <button className={`${main} flex-1`} disabled={busy || !ready} onClick={start}>{opp === 'ai' ? 'Start' : 'Create invite'}</button>
        : <button className={`${main} flex-1`} disabled={at === 'Team' && !ready} onClick={() => setStep(step + 1)}>{at === 'Team' && !ready ? 'Finish your team' : 'Next'}</button>}
    </div>}
  </div>);
}

export function Invite({ invite, busy, call }) {
  const options = teams(invite.team);
  const [mine, setMine] = useState(options[0][0]), [lead, setLead] = useState(null), [team, setTeam] = useState(null);
  const all = usePlayers();
  const kind = invite.draft ? 'draft' : invite.budget ? 'budget' : 'preset';
  return (<div className="space-y-3">
    <p className="card">You're invited: <b>{invite.overs} overs</b>, <b>{MODES.find((x) => x[0] === kind)[1]}</b>{kind === 'preset' ? ` against ${PRESETS.find((p) => p.id === invite.team).name}` : ''}.</p>
    {kind === 'preset' && <><div className="card"><Select label="Your team" value={mine} set={(v) => { setMine(v); setLead(null); }} options={options} /></div>
      <PresetPick key={mine} preset={PRESETS.find((p) => p.id === mine)} players={all} onReady={setLead} /></>}
    {kind === 'budget' && <Builder onReady={setTeam} />}
    <div className="flex gap-2">
      <button className={`${main} flex-1`} disabled={busy || (kind === 'budget' && !team) || (kind === 'preset' && !lead)} onClick={() => call({ action: 'join', code: invite.code, ...(kind === 'budget' ? { team } : kind === 'preset' ? { mine, ...lead } : {}) })}>Accept and play</button>
      <button className={btn} disabled={busy} onClick={() => call({ action: 'decline', code: invite.code })}>Decline</button>
    </div>
  </div>);
}

export function Waiting({ m, busy, call }) {
  const link = `${window.location.origin}/standalone?code=${m.code}`;
  return (<div className="card space-y-3">
    <p>Waiting for your friend. Invite code: <b className="text-2xl">{m.code}</b></p>
    <input className="inp" aria-label="Invite link" readOnly value={link} onFocus={(e) => e.target.select()} />
    <div className="flex flex-wrap gap-2"><a className={main} href={`https://wa.me/?text=${encodeURIComponent('Play a cricket match with me: ' + link)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
      <button className={btn} disabled={busy} onClick={() => call({ action: 'cancel', id: m.id })}>Cancel invite</button></div>
  </div>);
}
