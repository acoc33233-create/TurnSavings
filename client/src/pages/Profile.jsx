import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Avatar } from '../components/Layout';
import { bannerStyle } from '../lib';
import { downloadHistoryReport, downloadLobbyReport } from '../report';

export default function Profile() {
  const [me, setMe] = useState(null);
  const [hist, setHist] = useState([]);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { api('/me').then(setMe); api('/history').then(setHist); }, []);
  if (!me) return <p>Loading…</p>;
  // one finished paluwagan: fetch its full detail (order + payments) and download it as a PDF
  const one = async (e, h) => {
    e.preventDefault(); e.stopPropagation(); setBusy(h.id); setErr('');
    try { downloadLobbyReport(await api('/history/' + h.id)); } catch (x) { setErr(x.message); } finally { setBusy(''); }
  };
  const rows = [['Age', me.age], ['Gender', me.gender], ['Birthdate', me.birthdate], ['Address', me.address]];
  return (
    <div className="grid gap-8 lg:grid-cols-[22rem_1fr]">
      <aside className="rounded-[3rem] border-2 border-brand bg-brand/20 p-8 text-center">
        <Avatar size="mx-auto h-48 w-48" />
        <h1 className="mt-8 font-display text-4xl">{me.name}</h1><p>{me.email}</p>
        <dl className="mt-8 space-y-1 text-left">{rows.map(([k, v]) => <div key={k} className="flex gap-4"><dt className="w-24 font-bold">{k}:</dt><dd>{v}</dd></div>)}</dl>
        <p className="mt-8 text-left text-xl font-bold">Paluwagan Done: {hist.length}</p>
        <button onClick={() => downloadHistoryReport(me, hist)} disabled={!hist.length} title={hist.length ? undefined : 'Finish a paluwagan first'}
          className="mt-6 rounded-full bg-gray-500/80 px-8 py-3 font-semibold uppercase text-white hover:bg-gray-600 disabled:cursor-not-allowed disabled:opacity-50">Download reports</button>
      </aside>
      <section className="min-w-0"><h2 className="mb-3 font-display text-3xl text-brand">Paluwagan History</h2>
        {err && <p role="alert" className="mb-2 text-red-700">{err}</p>}
        {!hist.length && <p className="py-6">Your finished paluwagan will show up here, each with its own downloadable report.</p>}
        <div className="flex snap-x gap-6 overflow-x-auto pb-4">
          {hist.map((h) => (
            <Link key={h.id} to={`/match/${h.id}`} style={bannerStyle(h)} className="flex h-[34rem] w-[30rem] shrink-0 snap-start flex-col rounded-[2.5rem] p-8 text-white transition-transform hover:-translate-y-1">
              <p className="opacity-90">CREATOR:<br />{h.creator.toUpperCase()}</p><h3 className="my-3 font-hand text-6xl">{h.name}</h3>
              <p className="mt-6 text-xl">PAYOUT: {h.payout.toLocaleString()}</p>
              <p className="mt-6 text-xl">Date Started: {h.started}<br />Date Ended: {h.ended}</p>
              <div className="mt-auto flex items-center justify-between gap-3"><span className="pill !text-base">{h.isPublic ? 'PUBLIC' : 'PRIVATE'}</span>
                <button onClick={(e) => one(e, h)} disabled={busy === h.id} className="ml-auto rounded-full bg-white/25 px-4 py-1 text-base hover:bg-white/40 disabled:opacity-60">{busy === h.id ? 'Preparing…' : '⬇ Report'}</button><span className="text-4xl">➜</span></div>
            </Link>))}
        </div>
      </section>
    </div>
  );
}
