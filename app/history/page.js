'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ensureUser } from '../../lib/supabase';
import { History } from '../standalone/extras';

export default function HistoryPage() {
  const [uid, setUid] = useState(''), [err, setErr] = useState('');
  useEffect(() => { ensureUser().then((u) => setUid(u.id)).catch((e) => setErr(e.message)); }, []);
  return (<div className="mx-auto max-w-2xl space-y-4">
    <h1 className="text-3xl font-bold uppercase">History</h1>
    <p className="text-sm text-slate-400">Your Standalone Match Arena results. Auction room matches stay inside their room.</p>
    {err && <p className="text-red-400">{err}</p>}
    {uid ? <History uid={uid} empty={<div className="card space-y-3 text-center"><p>No finished matches yet.</p><Link href="/standalone" className="btn inline-block bg-amber-400 text-black">Play your first match</Link></div>} /> : !err && <p className="text-slate-400">Loading…</p>}
  </div>);
}
