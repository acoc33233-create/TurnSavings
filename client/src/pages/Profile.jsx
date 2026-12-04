import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar } from '../components/Layout';
import { Shell } from '../components/LobbyAdminModals';
import { bannerStyle, resizeImage } from '../lib';
import { downloadHistoryReport, downloadLobbyReport } from '../report';

// "Edit profile": same fields as sign-up (the email can't be changed here).
function EditProfileModal({ me, onClose, onSaved }) {
  const [f, setF] = useState({ firstName: me.firstName || '', lastName: me.lastName || '', gender: me.gender || '', birthdate: me.birthdate || '',
    address: me.street || '', city: me.city || '', phone: me.phone || '' });
  const [pic, setPic] = useState(me.avatarUrl || '');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pick = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try { setPic(await resizeImage(file, 320)); setErr(''); } catch { setErr('That file could not be read as an image.'); }
    e.target.value = '';
  };
  const save = async (e) => {
    e.preventDefault();
    if (!f.firstName.trim() || !f.lastName.trim()) return setErr('First and last name are required.');
    setBusy(true); setErr('');
    try { onSaved(await api('/me', { method: 'PATCH', body: { ...f, avatarUrl: pic || null } })); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Shell title="Edit profile" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div className="flex items-center gap-4">
          <Avatar size="h-20 w-20" src={pic} />
          <div className="space-x-3 text-sm">
            <button type="button" onClick={() => fileRef.current.click()} className="rounded-full border-2 border-brand px-4 py-1">{pic ? 'Change picture' : 'Add picture'}</button>
            {pic && <button type="button" onClick={() => setPic('')} className="underline">Remove</button>}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pick} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input className="field !py-2" placeholder="First name" aria-label="First name" value={f.firstName} onChange={set('firstName')} />
          <input className="field !py-2" placeholder="Last name" aria-label="Last name" value={f.lastName} onChange={set('lastName')} />
          <input className="field !py-2 opacity-60" value={me.email} disabled aria-label="Email (cannot be changed)" />
          <input className="field !py-2" type="date" aria-label="Birthdate" value={f.birthdate} onChange={set('birthdate')} />
          <select className="field !py-2" aria-label="Gender" value={f.gender} onChange={set('gender')}><option value="">Gender</option><option>Male</option><option>Female</option><option>Other</option></select>
          <input className="field !py-2" type="tel" placeholder="Phone" aria-label="Phone" value={f.phone} onChange={set('phone')} />
        </div>
        <input className="field !py-2" placeholder="Full address" aria-label="Address" value={f.address} onChange={set('address')} />
        <select className="field !py-2" aria-label="City" value={f.city} onChange={set('city')}><option value="">City</option>
          {[...new Set(['Obando', 'Malolos', 'Quezon City', 'Caloocan', f.city].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</select>
        {err && <p role="alert" className="text-red-700">{err}</p>}
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="rounded-full border-2 border-brand px-6 py-2">Cancel</button>
          <button disabled={busy} className="btn !py-2 disabled:opacity-60">{busy ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </Shell>
  );
}

export default function Profile() {
  const { refresh } = useAuth();
  const [me, setMe] = useState(null);
  const [hist, setHist] = useState([]);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(false);
  const admin = me?.role === 'admin';
  useEffect(() => { api('/me').then((m) => { setMe(m); if (m.role !== 'admin') api('/history').then(setHist).catch(() => {}); }).catch((e) => setErr(e.message)); }, []);
  if (!me) return err ? <p role="alert" className="text-red-700">{err}</p> : <p>Loading…</p>;
  // one finished paluwagan: fetch its full detail (order + payments) and download it as a PDF
  const one = async (e, h) => {
    e.preventDefault(); e.stopPropagation(); setBusy(h.id); setErr('');
    try { downloadLobbyReport(await api('/history/' + h.id)); } catch (x) { setErr(x.message); } finally { setBusy(''); }
  };
  const rows = [['Age', me.age ?? '-'], ['Gender', me.gender || '-'], ['Birthdate', me.birthdate || '-'], ['Phone', me.phone || '-'], ['Address', me.address || '-']];
  const card = (
    <aside className={`rounded-[3rem] border-2 border-brand bg-brand/20 p-8 text-center ${admin ? 'mx-auto w-full max-w-md' : ''}`}>
      <Avatar size="mx-auto h-48 w-48" src={me.avatarUrl} />
      <h1 className="mt-8 font-display text-4xl">{me.name}</h1><p>{me.email}</p>
      {admin && <p className="mt-1"><span className="pill !text-sm">Administrator</span></p>}
      <button onClick={() => setEditing(true)} className="mt-5 rounded-full border-2 border-brand px-6 py-1.5 font-semibold hover:bg-white/50">Edit profile ✎</button>
      <dl className="mt-6 space-y-1 text-left">{rows.map(([k, v]) => <div key={k} className="flex gap-4"><dt className="w-24 shrink-0 font-bold">{k}:</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>
      {!admin && (<>
        <p className="mt-8 text-left text-xl font-bold">Paluwagan Done: {hist.length}</p>
        <button onClick={() => downloadHistoryReport(me, hist)} disabled={!hist.length} title={hist.length ? undefined : 'Finish a paluwagan first'}
          className="mt-6 rounded-full bg-gray-500/80 px-8 py-3 font-semibold uppercase text-white hover:bg-gray-600 disabled:cursor-not-allowed disabled:opacity-50">Download reports</button></>)}
    </aside>
  );
  const modal = editing && <EditProfileModal me={me} onClose={() => setEditing(false)} onSaved={(m) => { setMe(m); setEditing(false); refresh(); }} />;
  if (admin) return <div className="flex justify-center">{card}{modal}</div>;
  return (
    <div className="grid gap-8 lg:grid-cols-[22rem_1fr]">
      {card}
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
      {modal}
    </div>
  );
}