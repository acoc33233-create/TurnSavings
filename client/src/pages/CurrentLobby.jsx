import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Avatar } from '../components/Layout';
import Qr from '../components/Qr';
import { bannerStyle } from '../lib';

export default function CurrentLobby() {
  const [lobby, setLobby] = useState(undefined);
  const [me, setMe] = useState(null);
  const [sent, setSent] = useState(false);
  useEffect(() => { Promise.all([api('/lobbies/mine'), api('/me')]).then(([l, u]) => { setLobby(l[0] || null); setMe(u); }); }, []);
  if (lobby === undefined) return <p>Loading…</p>;
  if (!lobby) return <p className="mt-20 text-center text-2xl">You haven't joined a lobby yet. <Link to="/lobbies" className="underline">Find one to join</Link>.</p>;
  const mine = lobby.order.find((o) => o.name === me.name);
  const myTurn = lobby.order[0]?.name === me.name;
  return (
    <div className="space-y-6">
      <section style={bannerStyle(lobby)} className="grid gap-4 rounded-[3rem] border-2 border-brand p-8 text-white md:grid-cols-[1fr_1.2fr]">
        <div><p className="flex items-center gap-2"><Avatar />{lobby.creator} <span className="ml-8">Members: {lobby.members.length}</span></p>
          <h1 className="my-2 font-head text-7xl">{lobby.name}</h1>
          <p className="font-hand text-xl">Frequency: {lobby.frequency.toUpperCase()} &nbsp; Payment: P{lobby.payment.toLocaleString()} &nbsp; Payout: P{lobby.payout.toLocaleString()}</p></div>
        <div className="text-lg"><p>{lobby.description}</p>
          <button onClick={() => navigator.clipboard?.writeText('#' + lobby.id)} className="mt-4 block w-full text-right font-hand text-xl">Room ID #{lobby.id} 📋</button></div>
      </section>
      <div className="grid gap-6 md:grid-cols-[22rem_1fr]">
        <div>
          <div className="rounded-2xl border-2 border-brand bg-mist/70 py-1 text-center font-display text-3xl">{myTurn ? 'YOUR TURN NOW' : `YOU - #${mine?.position}`}</div>
          <div className="mt-4 flex min-h-[22rem] flex-col items-center rounded-[2rem] border-2 border-brand bg-brand/30 p-6 text-center">
            {myTurn ? (<>
              <h3 className="text-3xl">Paid Members: <span className="text-red-600">{String(lobby.paid).padStart(2, '0')}</span> / {lobby.members.length - 1}</h3>
              <ul className="my-4 max-h-48 w-full space-y-1 overflow-y-auto text-sm">{lobby.members.slice(0, lobby.paid).map((m) => <li key={m}>{m}</li>)}</ul>
              <p className="mt-auto text-2xl">Payment: P{(lobby.paid * lobby.payment).toLocaleString()} / P{lobby.payout.toLocaleString()}</p></>)
              : (<><Qr value={me.name + lobby.id} size={220} /><p className="mt-4 text-xl font-bold text-white">{lobby.order[0]?.name}'s QR code</p>
                <button onClick={() => setSent(true)} className="btn mt-3 !py-2">{sent ? 'Payment sent' : 'I paid'}</button></>)}
          </div>
        </div>
        <div>
          <h2 className="rounded-2xl bg-deep/80 py-2 text-center font-display text-3xl text-white">ORDER OF PAYOUT</h2>
          <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-2">
            {lobby.order.map((o) => (
              <li key={o.position} className={`flex items-center gap-3 rounded-full border-2 border-brand px-5 py-1.5 ${o.name === me.name ? 'bg-[#D5C9FA]' : 'bg-mist/70'}`}>
                <span className="w-8">{o.position}.</span><Avatar /><span className="flex-1">{o.name}</span><span>Payout Date: {o.payoutDate}</span></li>))}
          </ul>
          <details className="mt-4 rounded-2xl bg-gray-400/60 px-5 py-2 text-white"><summary className="cursor-pointer text-center font-display text-2xl">Completed turns</summary>
            <p className="py-2 text-center text-sm">No turns completed yet.</p></details>
        </div>
      </div>
    </div>
  );
}
