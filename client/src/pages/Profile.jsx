import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Avatar } from '../components/Layout';
import { bannerStyle } from '../lib';

export default function Profile() {
  const [me, setMe] = useState(null);
  const [hist, setHist] = useState([]);
  useEffect(() => { api('/me').then(setMe); api('/history').then(setHist); }, []);
  if (!me) return <p>Loading…</p>;
  const rows = [['Age', me.age], ['Gender', me.gender], ['Birthdate', me.birthdate], ['Address', me.address]];
  return (
    <div className="grid gap-8 lg:grid-cols-[22rem_1fr]">
      <aside className="rounded-[3rem] border-2 border-brand bg-brand/20 p-8 text-center">
        <Avatar size="mx-auto h-48 w-48" />
        <h1 className="mt-8 font-display text-4xl">{me.name}</h1><p>{me.email}</p>
        <dl className="mt-8 space-y-1 text-left">{rows.map(([k, v]) => <div key={k} className="flex gap-4"><dt className="w-24 font-bold">{k}:</dt><dd>{v}</dd></div>)}</dl>
        <p className="mt-8 text-left text-xl font-bold">Paluwagan Done: {hist.length}</p>
      </aside>
      <section className="min-w-0"><h2 className="mb-3 font-display text-3xl text-brand">Paluwagan History</h2>
        <div className="flex snap-x gap-6 overflow-x-auto pb-4">
          {hist.map((h) => (
            <Link key={h.id} to={`/match/${h.id}`} style={bannerStyle(h)} className="flex h-[34rem] w-[30rem] shrink-0 snap-start flex-col rounded-[2.5rem] p-8 text-white transition-transform hover:-translate-y-1">
              <p className="opacity-90">CREATOR:<br />{h.creator.toUpperCase()}</p><h3 className="my-3 font-hand text-6xl">{h.name}</h3>
              <p className="mt-6 text-xl">PAYOUT: {h.payout.toLocaleString()}</p>
              <p className="mt-6 text-xl">Date Started: {h.started}<br />Date Ended: {h.ended}</p>
              <div className="mt-auto flex items-center justify-between"><span className="pill !text-base">{h.isPublic ? 'PUBLIC' : 'PRIVATE'}</span><span className="text-4xl">➜</span></div>
            </Link>))}
        </div>
      </section>
    </div>
  );
}
