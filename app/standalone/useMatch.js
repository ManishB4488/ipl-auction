'use client';
import { useEffect, useRef, useState } from 'react';
import { sb, ensureUser } from '../../lib/supabase';

// All standalone match state: loading, resume, server calls and friend updates.
export default function useMatch() {
  const [m, setM] = useState(null), [busy, setBusy] = useState(true), [err, setErr] = useState('');
  const [uid, setUid] = useState(''), [invite, setInvite] = useState(null);
  const [endsAt, setEndsAt] = useState(null), [now, setNow] = useState(Date.now());
  const cur = useRef(null), working = useRef(false);
  cur.current = m;

  useEffect(() => { (async () => {
    try {
      setUid((await ensureUser()).id ?? (await sb.auth.getUser()).data.user.id);
      const link = new URLSearchParams(window.location.search).get('code');
      if (link) { await call({ action: 'peek', code: link }); return; }
      const { data, error } = await sb.from('standalone_matches').select('*').in('status', ['waiting', 'drafting', 'playing']).order('updated_at', { ascending: false }).limit(1);
      if (error) throw error;
      if (data[0]?.status === 'playing') await call({ action: 'sync', id: data[0].id });
      else setM(data[0] || null);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  })(); }, []);

  // friend matches: check for the other player's move every 2 seconds
  const live = m && (m.status === 'waiting' || (m.status === 'done' && m.opponent) || ((m.status === 'playing' || m.status === 'drafting') && m.opponent));
  useEffect(() => {
    if (!live) return;
    const t = setInterval(async () => {
      setNow(Date.now());
      if (working.current) return;
      working.current = true;
      const { data } = await sb.from('standalone_matches').select('*').eq('id', cur.current.id).single();
      const old = cur.current;
      if (data && old && data.id === old.id && (data.ver > old.ver || data.status !== old.status)) await call({ action: 'sync', id: data.id }, true);
      else if (old?.status === 'playing' && endsAt && Date.now() > endsAt + 1000) await call({ action: 'sync', id: old.id }, true);
      working.current = false;
    }, m.status === 'done' ? 10000 : 2000); // finished matches only wait for a rematch request
    return () => clearInterval(t);
  }, [live, m?.id, endsAt]);

  async function call(body, quiet) {
    if (!quiet) { setBusy(true); setErr(''); }
    try {
      const { data: { session } } = await sb.auth.getSession();
      const r = await fetch('/api/standalone', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(body) });
      const j = await r.json();
      if (j.match) { setM(j.match); setInvite(null); setEndsAt(j.left != null ? Date.now() + j.left : null); setNow(Date.now()); }
      if (j.invite) setInvite(j.invite);
      if (j.declined || j.cancelled) { setInvite(null); setM(null); }
      if (j.error) setErr(j.error);
    } catch { setErr('Network problem. Try again.'); }
    if (!quiet) setBusy(false);
  }
  return { m, setM, busy, err, uid, invite, endsAt, now, call };
}
