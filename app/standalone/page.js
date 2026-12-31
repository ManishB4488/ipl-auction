'use client';
import useMatch from './useMatch';
import Setup, { Invite, Waiting } from './setup';
import Draft from './draft';
import MatchView from './matchview';
import { History } from './extras';
import { btn } from './picker';

export default function Standalone() {
  const { m, setM, busy, err, uid, invite, endsAt, now, call } = useMatch();
  let body;
  if (invite) body = <Invite invite={invite} busy={busy} call={call} />;
  else if (m?.status === 'drafting') body = <Draft m={m} side={m.opponent === uid ? 'B' : 'A'} busy={busy} call={call} />;
  else if (m?.status === 'waiting') body = <Waiting m={m} busy={busy} call={call} />;
  else if (m?.status === 'cancelled') body = <div className="card space-y-3"><p>This match was cancelled or declined.</p><button className={btn} onClick={() => setM(null)}>New match</button></div>;
  else if (m?.state?.innings) body = <MatchView m={m} uid={uid} busy={busy} call={call} endsAt={endsAt} now={now} onNew={() => setM(null)} />;
  else body = <Setup busy={busy} call={call} />;

  return (<div className="mx-auto max-w-5xl space-y-4">
    <h1 className="text-2xl font-bold uppercase sm:text-3xl">Match Arena</h1>
    {err && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 p-3 text-red-300">{err}</p>}
    <div className={m?.state?.innings ? 'mx-auto max-w-xl' : ''}>{body}</div>
    {!m && !invite && <History uid={uid} />}
    {busy && <p role="status" className="text-slate-400">Loading…</p>}
  </div>);
}
