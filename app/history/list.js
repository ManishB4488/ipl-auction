'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { sb } from '../../lib/supabase';
import Scorecard from '../standalone/scorecard';
import { btn, main } from '../standalone/picker';

// Only the fields the list needs; the full match is loaded when its scorecard is opened.
const FIELDS = 'id,owner,opponent,updated_at,overs:state->overs,result:state->result,a:state->sides->A->>team,b:state->sides->B->>team,fa:state->sides->A->>fid,fb:state->sides->B->>fid,saved:setup->sides->A->>team,next:setup->>next,by:setup->>by';
const MAX = 500, PAGE = 10;
const TAG = { W: ['Won', 'bg-green-500/25 text-green-300'], L: ['Lost', 'bg-red-500/25 text-red-300'], T: ['Tied', 'bg-white/15'] };

export default function MatchList({ uid }) {
  const [list, setList] = useState(null), [err, setErr] = useState('');
  const [f, setF] = useState({ result: '', vs: '', overs: '' }), [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(null), [states, setStates] = useState({});
  const [busy, setBusy] = useState(''), [confirm, setConfirm] = useState('');

  const load = async () => {
    setErr('');
    const { data, error } = await sb.from('standalone_matches').select(FIELDS).eq('status', 'done').order('updated_at', { ascending: false }).limit(MAX);
    if (error) setErr('Could not load your matches. ' + error.message); else setList(data);
  };
  useEffect(() => { load(); }, []);

  const toggle = async (id) => {
    if (open === id) return setOpen(null);
    setOpen(id); setErr('');
    if (states[id]) return;
    const { data, error } = await sb.from('standalone_matches').select('state').eq('id', id).single();
    if (error) setErr('Could not load that scorecard. ' + error.message); else setStates((s) => ({ ...s, [id]: data.state }));
  };

  // Rematch (or accept one). Starting it ends your unfinished match, so ask first.
  async function rematch(r, accept) {
    setBusy(r.id); setErr('');
    try {
      if (confirm !== r.id) {
        const { data } = await sb.from('standalone_matches').select('id,status,opponent,owner').in('status', ['waiting', 'drafting', 'playing']);
        if (data?.some((x) => x.owner === uid && (x.status === 'waiting' || !x.opponent))) { setConfirm(r.id); setBusy(''); return; }
      }
      const { data: { session } } = await sb.auth.getSession();
      const res = await fetch('/api/standalone', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(accept ? { action: 'join', code: r.next } : { action: 'rematch', id: r.id }) });
      const j = await res.json();
      if (j.match) return window.location.assign('/standalone');
      setErr(j.error || 'Rematch failed');
    } catch { setErr('Network problem. Try again.'); }
    setBusy(''); setConfirm('');
  }

  if (!list) return err ? <div className="card space-y-2"><p role="alert" className="text-red-300">{err}</p><button className={btn} onClick={load}>Try again</button></div> : <p role="status" className="text-slate-400">Loading…</p>;
  if (!list.length) return <div className="card space-y-3 text-center"><p>No finished matches yet.</p><Link href="/standalone" className={main}>Play your first match</Link></div>;

  const rows = list.map((r) => {
    const me = r.opponent === uid ? 'b' : 'a', them = me === 'a' ? 'b' : 'a', won = r.result?.fid;
    return { ...r, mine: r[me], theirs: r[them], tag: !won ? 'T' : won === r['f' + me] ? 'W' : 'L', len: r.overs || 20 };
  }).filter((r) => (!f.result || r.tag === f.result) && (!f.vs || (f.vs === 'ai') === !r.opponent) && (!f.overs || r.len === +f.overs));
  const count = (t) => rows.filter((r) => r.tag === t).length;
  const filter = (k, label, options) => (<select className="inp !px-1.5 text-sm" aria-label={label} value={f[k]} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setShown(PAGE); }}>
    <option value="">{label}</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>);

  return (<div className="space-y-3">
    <div className="grid grid-cols-3 gap-2">{filter('result', 'All results', [['W', 'Won'], ['L', 'Lost'], ['T', 'Tied']])}{filter('vs', 'All rivals', [['ai', 'vs AI'], ['friend', 'vs friend']])}{filter('overs', 'All overs', [['5', '5 overs'], ['10', '10 overs'], ['20', '20 overs']])}</div>
    <p className="text-sm text-slate-400">{rows.length} matches: {count('W')} won · {count('L')} lost · {count('T')} tied{list.length === MAX ? ` (latest ${MAX} only)` : ''}</p>
    {err && <p role="alert" className="text-red-300">{err}</p>}
    {!rows.length && <p className="card">No matches fit these filters.</p>}
    {rows.slice(0, shown).map((r) => { const accept = !!r.next && r.by !== uid; return (<article key={r.id} className="card space-y-2">
      <div className="flex items-start gap-2">
        <span className={`rounded px-2 py-1 text-xs font-bold ${TAG[r.tag][1]}`}>{TAG[r.tag][0]}</span>
        <p className="flex-1 font-semibold">{r.mine} vs {r.theirs}<span className="block text-sm font-normal text-slate-300">{r.result?.text}</span>
          <span className="block text-xs font-normal text-slate-400">{r.len} overs · {r.opponent ? 'vs friend' : 'vs AI'} · {new Date(r.updated_at).toLocaleDateString()}</span></p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={btn} aria-expanded={open === r.id} onClick={() => toggle(r.id)}>{open === r.id ? 'Hide scorecard' : 'Scorecard'}</button>
        {r.saved && <button className={main} disabled={!!busy} onClick={() => rematch(r, accept)}>{busy === r.id ? 'Starting…' : confirm === r.id ? 'Yes, end it and start' : accept ? 'Accept rematch' : r.opponent ? 'Ask for rematch' : 'Rematch'}</button>}
        {confirm === r.id && <button className={btn} onClick={() => setConfirm('')}>Keep my match</button>}
      </div>
      {confirm === r.id && <p role="alert" className="text-sm text-ipl-gold">You have an unfinished match or invite. A rematch will end it.</p>}
      {open === r.id && (states[r.id] ? <Scorecard S={states[r.id]} /> : <p className="text-slate-400">Loading scorecard…</p>)}
    </article>); })}
    {rows.length > shown && <button className={`${btn} w-full`} onClick={() => setShown(shown + PAGE)}>Load more ({rows.length - shown} left)</button>}
  </div>);
}
