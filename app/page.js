'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb, ensureUser } from '../lib/supabase';
import { IPL_TEAMS, teamInfo } from '../lib/teams';
import { Logo } from './components';
import { InstallCard } from './install';
import { History } from './standalone/extras';

function Form({ mode }) {
  const r = useRouter();
  const [f, setF] = useState({ code: '', room: '', owner: '', team: '', sets: 99, retained: true, order: 'shuffle' });
  const [taken, setTaken] = useState([]);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => {
    if (mode !== 'join' || f.code.length < 6) { setTaken([]); return; }
    sb.rpc('room_by_code', { p_code: f.code }).then(({ data }) => setTaken((data && data.teams) || []));
  }, [f.code, mode]);
  async function go(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      await ensureUser();
      const color = teamInfo(f.team).color;
      if (mode === 'create') {
        const { data, error } = await sb.rpc('create_room', { p_name: f.room, p_owner: f.owner, p_team: f.team, p_color: color, p_max_set: +f.sets, p_retained: f.retained, p_order: f.order });
        if (error) throw error; r.push(`/room/${data}`);
      } else {
        const { error } = await sb.rpc('join_room', { p_code: f.code, p_owner: f.owner, p_team: f.team, p_color: color });
        if (error) throw error; r.push(`/room/${f.code.toUpperCase()}`);
      }
    } catch (x) { setErr(/duplicate/i.test(x.message) ? 'That team is already taken in this room — pick another.' : x.message); setBusy(false); }
  }
  return (<form id={mode} onSubmit={go} className="card space-y-3">
    <h2 className="text-2xl font-bold uppercase">{mode === 'create' ? 'Create Auction (you are the host)' : 'Join Auction'}</h2>
    {mode === 'create' ? <input required className="inp" placeholder="Auction room name" value={f.room} onChange={set('room')} />
      : <input required className="inp uppercase" placeholder="Room code" value={f.code} onChange={set('code')} />}
    <input required className="inp" placeholder="Your display name" value={f.owner} onChange={set('owner')} />
    <div className="flex items-center gap-3">
      {f.team && <Logo team={f.team} size={40} />}
      <select required className="inp" value={f.team} onChange={set('team')}>
        <option value="">Choose your IPL franchise</option>
        {IPL_TEAMS.map((t) => <option key={t.name} value={t.name} disabled={taken.includes(t.name)}>{t.name}{taken.includes(t.name) ? ' (taken)' : ''}</option>)}
      </select></div>
    {mode === 'create' && <label className="block text-sm">Player pool: use first N auction sets (46 = all players)
      <input type="number" min="1" max="46" className="inp mt-1" value={f.sets} onChange={set('sets')} /></label>}
    {mode === 'create' && <label className="block text-sm">Auction order<select className="inp mt-1" value={f.order} onChange={set('order')}><option value="shuffle">Random mix — capped players first, then uncapped; shuffled across all roles (different every time), then accelerated round</option><option value="shuffle_all">Fully random — capped and uncapped all mixed together</option><option value="capped_first">Role blocks, shuffled inside — capped first (15 Ind bat, 10 Os bat, 15 AR, 10 WK, 10+10 bowl), then uncapped; order inside each block is random</option><option value="sets">Official IPL set order</option></select></label>}
    {mode === 'create' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.retained} onChange={(e) => setF({ ...f, retained: e.target.checked })} /> Include retained stars (Kohli, Gill, Rohit… auctioned first)</label>}
    {err && <p className="text-red-400 text-sm">{err}</p>}
    <button disabled={busy} className="btn w-full bg-amber-400 text-black">{mode === 'create' ? 'Create room' : 'Join room'}</button>
  </form>);
}
const WAYS = [
  ['#create', 'Create Auction', 'Host a live auction for your friends. AI bots fill empty seats.', 'Create a room'],
  ['#join', 'Join Auction', 'Have a room code? Pick your franchise and start bidding.', 'Enter code'],
  ['/standalone', 'Match Arena', 'No auction needed. Play Preset, Budget or Draft XI.', 'Play a match'],
];

export default function Home() {
  const [uid, setUid] = useState('');
  useEffect(() => { sb.auth.getSession().then(({ data }) => setUid(data.session?.user.id || '')); }, []); // no new login just for visiting
  return (<div className="space-y-6">
    <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-ipl-deep px-5 py-8 md:px-10 md:py-12">
      <svg viewBox="0 0 200 200" className="pointer-events-none absolute -right-10 -top-6 h-64 w-64 text-ipl-sky/20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="100" cy="100" r="96" /><circle cx="100" cy="100" r="56" strokeDasharray="4 6" /><rect x="90" y="68" width="20" height="64" /></svg>
      <p className="font-display text-sm font-bold uppercase tracking-[.3em] text-ipl-gold">Bid · Draft · Play</p>
      <h1 className="mt-2 max-w-xl text-4xl font-extrabold uppercase leading-none md:text-6xl">Build your team. <span className="text-amber-400">Then win with it.</span></h1>
      <p className="mt-3 max-w-lg text-slate-300">Run a cricket auction with friends, or jump straight into a 5, 10 or 20-over match.</p>
      <a href="/standalone" className="btn mt-5 inline-flex items-center bg-amber-400 px-8 text-lg text-black">▶ Play Now</a>
    </section>
    <section aria-label="Game modes" className="grid gap-3 md:grid-cols-3">
      {WAYS.map(([href, title, text, cta]) => (<a key={href} href={href} className="card flex flex-col transition hover:border-ipl-sky">
        <h2 className="text-2xl font-bold uppercase">{title}</h2><p className="mt-1 flex-1 text-sm text-slate-400">{text}</p><span className="mt-3 font-semibold text-ipl-sky">{cta} →</span></a>))}
    </section>
    <div className="grid gap-4 md:grid-cols-2"><Form mode="create" /><Form mode="join" /></div>
    {uid && <History uid={uid} />}
    <InstallCard />
    <p className="text-center text-sm text-slate-400">Spectators: just open the room link your host shares. · <a href="/rejoin" className="text-ipl-sky underline">Lost access to your team? Rejoin with your PIN</a></p></div>);
}
