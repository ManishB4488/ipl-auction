'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { sb } from '../../lib/supabase';

// Choose an Impact Player swap. It happens with your next shot or bowler.
export function Impact({ team, value, onChange }) {
  if (!team || team.impactUsed || !team.bench.length) return <p className="text-xs opacity-50">⚡ Impact Player already used or not available</p>;
  const pick = (k, label, list) => (<select className="inp" value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })}>
    <option value="">{label}</option>{list.map((p, i) => <option key={p.pid} value={i}>{p.name} ({p.role}, {p.rt})</option>)}</select>);
  return (<details className="rounded-lg border border-amber-400/40 p-2 text-sm"><summary className="min-h-[44px] cursor-pointer py-2.5 font-bold">⚡ Impact Player (once per match)</summary>
    <div className="mt-2 grid gap-2">{pick('out', 'Take off…', team.xi)}{pick('in', 'Bring on…', team.bench)}</div>
    <p className="mt-1 opacity-60">Choose both, then play your shot or pick your bowler.</p></details>);
}

export function History({ uid, empty = null }) {
  const [list, setList] = useState(null);
  useEffect(() => { sb.from('standalone_matches').select('*').eq('status', 'done').order('updated_at', { ascending: false }).limit(20).then(({ data }) => setList(data || [])); }, []);
  if (!list) return null;
  if (!list.length) return empty;
  const rows = list.map((m) => {
    const S = m.state, mine = m.opponent === uid ? 'B' : 'A', them = mine === 'A' ? 'B' : 'A', won = S.result?.fid;
    return { m, S, mine, them, tag: !won ? 'T' : won === S.sides[mine].fid ? 'W' : 'L' };
  });
  const count = (t) => rows.filter((r) => r.tag === t).length;
  return (<div className="card space-y-2">
    <p className="text-xl font-bold uppercase">Match history</p>
    <p className="text-sm opacity-70">Last {rows.length}: {count('W')} won · {count('L')} lost · {count('T')} tied</p>
    {rows.map(({ m, S, mine, them, tag }) => (<div key={m.id} className="flex items-center gap-3 border-t border-white/10 pt-2 text-sm">
      <span className={`w-6 rounded text-center font-bold ${tag === 'W' ? 'bg-green-500/30' : tag === 'L' ? 'bg-red-500/30' : 'bg-white/20'}`}>{tag}</span>
      <span className="flex-1">{S.sides[mine].team} vs {S.sides[them].team}<span className="block opacity-60">{S.result?.text}</span></span>
      <span className="opacity-60">{S.overs || 20} ov · {new Date(m.updated_at).toLocaleDateString()}</span>
    </div>))}
    <Link href="/history" className="flex min-h-[44px] items-center font-semibold text-ipl-sky">All matches, scorecards and rematch →</Link>
  </div>);
}
