import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { Avatar } from '../components/Layout';
import { bannerStyle } from '../lib';
import { downloadLobbyReport } from '../report';

export default function MatchView() {
  const { id } = useParams();
  const [m, setM] = useState(undefined);
  const [myId, setMyId] = useState('');
  useEffect(() => { api('/history/' + id).then(setM).catch(() => setM(null)); api('/me').then((u) => setMyId(u.id)); }, [id]);
  if (m === undefined) return <p>Loading…</p>;
  if (!m) return <p className="mt-20 text-center text-2xl">Paluwagan not found. <Link to="/profile" className="underline">Back to profile</Link></p>;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Link to="/profile" className="text-lg">← Back to profile</Link>
        <button onClick={() => downloadLobbyReport(m)} className="rounded-full bg-gray-500/80 px-6 py-2 font-semibold uppercase text-white hover:bg-gray-600">Download report</button>
      </div>
      <section style={bannerStyle(m)} className="grid gap-8 rounded-[3rem] border-2 border-brand p-8 text-white md:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="flex items-center gap-3 text-lg"><Avatar size="h-12 w-12" />{m.creator}<span className="ml-8 text-base">Room ID #{m.id}</span></p>
          <h1 className="my-4 font-head text-7xl">{m.name}</h1>
          <p className="font-hand text-xl">Frequency: {m.frequency.toUpperCase()} &nbsp; Payment: P{m.payment.toLocaleString()} &nbsp; Payout: P{m.payout.toLocaleString()}</p>
          <p className="mt-8 text-xl">{m.description}</p>
          {m.me && <p className="mt-12 text-3xl">YOU - #{m.me.position}<br /><span className="text-2xl">Payout Date: {m.me.payoutDate}</span></p>}
        </div>
        <div>
          <h2 className="rounded-full bg-white/40 py-1 text-center font-display text-3xl text-deep">ORDER OF PAYOUT</h2>
          <ul className="mt-3 max-h-[26rem] space-y-2 overflow-y-auto pr-2 text-deep">
            {m.order.map((o) => (
              <li key={o.position} className={`flex items-center gap-3 rounded-full border-2 border-white/70 px-5 py-1.5 ${o.userId === myId ? 'bg-white' : 'bg-white/45'}`}>
                <span className="w-8">{o.position}.</span><Avatar /><span className="flex-1">{o.name}</span><span>Payout Date: {o.payoutDate}</span></li>))}
          </ul>
        </div>
      </section>
    </div>
  );
}
