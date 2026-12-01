import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { notifyLobbyChanged } from '../lib';

const peso = (n) => `P${Number(n || 0).toLocaleString()}`;

// Opened by scanning the turn's QR code: "Pay [name]?" -> Yes records the payment on the lobby page.
export default function PayTurn() {
  const { id, round } = useParams();
  const [lobby, setLobby] = useState(undefined);   // undefined = loading, null = not found
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { api('/lobbies/mine').then((l) => setLobby(l.find((x) => x.id === id) || null)).catch((e) => { setErr(e.message); setLobby(null); }); }, [id]);

  const confirm = async () => {
    setBusy(true); setErr('');
    try { await api(`/lobbies/${id}/paid`, { method: 'POST' }); notifyLobbyChanged(); setDone(true); }
    catch (e) { setErr(e.message); setBusy(false); }
  };

  const receiver = lobby?.order?.[+round];
  let problem = '';
  if (lobby === null) problem = err || "You're not in this lobby.";
  else if (lobby) {
    if (!lobby.started) problem = 'This match has not started yet.';
    else if (lobby.round !== +round) problem = 'This QR code is for a different turn. Open the current one from your lobby page.';
    else if (lobby.receiverId === lobby.memberIds.find(() => false) ) problem = '';
  }
  const iPaid = lobby && lobby.paidIds?.includes(lobby.me?.id);

  return (
    <div className="mx-auto max-w-md rounded-[2rem] bg-white/80 p-10 text-center shadow-xl">
      {lobby === undefined ? <p>Loading…</p> : done ? (<>
        <p className="text-6xl">✅</p>
        <h1 className="mt-4 font-head text-5xl text-deep">Payment sent</h1>
        <p className="mt-3">Your payment to {receiver?.name} now shows on the lobby page.</p>
        <Link to="/lobby" className="btn mt-6 inline-block">Back to lobby</Link></>)
      : problem ? (<>
        <p className="text-6xl">🚫</p><p className="mt-4 text-xl">{problem}</p>
        <Link to="/lobby" className="btn mt-6 inline-block">Go to lobby</Link></>)
      : (<>
        <h1 className="font-head text-5xl text-deep">Pay {receiver?.name}?</h1>
        <p className="mt-3 text-2xl font-semibold">Turn #{+round + 1} · {peso(lobby.payment)}</p>
        <p className="mt-2 text-sm">{lobby.name} (#{lobby.id})</p>
        {err && <p role="alert" className="mt-3 text-red-700">{err}</p>}
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/lobby" className="rounded-full border-2 border-brand px-8 py-3">No</Link>
          <button onClick={confirm} disabled={busy} className="btn disabled:opacity-60">{busy ? 'Sending…' : 'Yes, pay'}</button></div></>)}
    </div>
  );
}