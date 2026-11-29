import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import Qr from '../components/Qr';
import { Avatar } from '../components/Layout';
import { accentOf, bannerStyle, notifyLobbyChanged, shortDate, showNotice } from '../lib';

function JoinModal({ lobby, onClose, onJoined }) {
  const [s, setS] = useState({ status: 'loading' });
  useEffect(() => {
    let alive = true, timer;
    api(`/lobbies/${lobby.id}/pay`, { method: 'POST' }).then((d) => {
      if (!alive) return;
      if (d.status === 'paid') return onJoined();
      setS({ status: 'waiting', ...d });
      timer = setInterval(async () => {
        try { const r = await api(`/payments/${d.sessionId}/verify`, { method: 'POST' }); if (r.status === 'paid') { clearInterval(timer); onJoined(); } } catch { /* keep polling */ }
      }, 3000);
    }).catch((e) => alive && setS({ status: 'error', message: e.message }));
    return () => { alive = false; clearInterval(timer); };
  }, [lobby.id]);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl overflow-hidden rounded-[2rem] border-2 border-brand bg-ink text-white">
        <div style={bannerStyle(lobby)} className="p-6 text-white"><h3 className="text-center font-head text-5xl">{lobby.name}</h3><p>Creator: {lobby.creator}</p>
          <p>Payment: P {lobby.payment.toLocaleString()} · {lobby.frequency}</p></div>
        <div className="flex flex-wrap items-center gap-8 p-8">
          {s.status === 'waiting' ? <Qr value={s.checkoutUrl} /> : <div className="flex h-[216px] w-[216px] items-center justify-center bg-white/10">{s.status === 'loading' ? 'Preparing…' : '—'}</div>}
          <div className="min-w-[16rem] flex-1"><h4 className="text-4xl">DEPOSIT PAYMENT: P {lobby.payment.toLocaleString()}</h4>
            <p className="mt-3 text-sm">This is done to avoid members from running away after their payment. The deposit will be refunded by the website after all members have their turn.</p>
            {s.status === 'waiting' && <>
              <p className="mt-4 text-sm text-mist">Scan the QR to open the HitPay sandbox checkout and complete the test payment. This window updates automatically.</p>
              <a href={s.checkoutUrl} target="_blank" rel="noreferrer" style={{ background: accentOf(lobby) }} className="mt-4 inline-block rounded-full px-8 py-3 text-lg text-white">Open payment page</a>
              <p className="mt-3 animate-pulse text-sm">Waiting for payment…</p></>}
            {s.status === 'error' && <p role="alert" className="mt-4 rounded-xl bg-red-900/60 p-3 text-sm">{s.message}</p>}
          </div></div>
      </div></div>
  );
}

export default function Lobbies() {
  const [tab, setTab] = useState('all');
  const [list, setList] = useState([]);
  const [sel, setSel] = useState(null);
  const [mine, setMine] = useState(null);       // the lobby this account is already in (one per account)
  const [joining, setJoining] = useState(null);
  const [f, setF] = useState({ q: '', min: '', max: '', frequency: '' });
  const [err, setErr] = useState('');
  const loadMine = useCallback(() => api('/lobbies/mine').then((l) => setMine(l[0] || null)).catch(() => {}), []);
  useEffect(() => { loadMine(); }, [loadMine]);
  useEffect(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    (tab === 'mine' ? api('/lobbies/mine') : api('/lobbies?' + qs)).then((d) => {
      const sorted = tab === 'recent' ? [...d].sort((a, b) => b.createdAt - a.createdAt) : d; setList(sorted); setSel(sorted[0] || null); }).catch((e) => setErr(e.message));
  }, [tab, f]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const label = (l) => (mine?.id === l.id ? 'JOINED' : 'JOIN');
  const tryJoin = (l) => (mine ? showNotice(mine.id === l.id ? "You're already in this lobby." : "You can't join another lobby. You're already in a lobby.") : setJoining(l));
  const tryCreate = (e) => { if (mine) { e.preventDefault(); showNotice("You can't create a lobby. You're already in a lobby."); } };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_minmax(22rem,30%)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          {[['all', 'All Lobby'], ['recent', 'Recently Created'], ['mine', 'My Lobby']].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-2xl border-2 border-brand px-6 py-3 text-xl ${tab === k ? 'bg-brand text-white' : 'bg-white/60'}`}>{l}</button>))}
          <Link to="/lobbies/new" onClick={tryCreate} className="ml-auto rounded-2xl bg-deep px-6 py-3 text-xl text-white">CREATE LOBBY</Link>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <input className="field flex-1 !border-brand !py-2" placeholder="Enter room name or room id" value={f.q} onChange={set('q')} />
          <input className="field !w-24 !border-brand !py-2" placeholder="MIN" value={f.min} onChange={set('min')} />
          <input className="field !w-24 !border-brand !py-2" placeholder="MAX" value={f.max} onChange={set('max')} />
          <select className="field !w-40 !border-brand !py-2" value={f.frequency} onChange={set('frequency')}><option value="">Frequency</option><option>Weekly</option><option>Bi-weekly</option><option>Monthly</option></select>
        </div>
        {err && <p role="alert" className="mt-3 text-red-700">{err}</p>}
        <ul className="mt-4 h-[37rem] space-y-3 overflow-y-auto pr-2">
          {list.length === 0 && <li className="p-6 text-center">No lobbies match. Try different filters or create one.</li>}
          {list.map((l) => (
            <li key={l.id} onMouseEnter={() => setSel(l)} className={`flex items-stretch overflow-hidden rounded-full border-2 border-brand ${sel?.id === l.id ? 'bg-[#DCD0FA]' : 'bg-mist/70'}`}>
              <button onClick={() => setSel(l)} className="flex flex-1 items-center gap-3 px-6 py-2.5 text-left">
                <span className="w-64 truncate font-head text-3xl text-deep">{l.name}</span>
                <span className="pill">{l.isPublic ? 'Public' : 'Private'}</span><span className="pill">P {l.payment.toLocaleString()}</span><span className="pill">{l.frequency}</span>
                <span className="ml-auto text-lg">👥 {l.members.length}/{l.max}</span>
              </button>
              <button onClick={() => tryJoin(l)} style={{ background: accentOf(l) }} className="min-w-[7.5rem] px-6 text-xl text-white hover:brightness-110">{label(l)}</button>
            </li>))}
        </ul>
      </div>
      <div className="relative min-h-[36rem]">
        <aside className="flex h-full flex-col overflow-hidden rounded-[2rem] border-2 border-brand bg-[#4B2B5A] font-hand text-white">
          {sel ? (<>
            <div style={bannerStyle(sel)} className="shrink-0 pt-4">
              <div className="flex items-center justify-between px-6 text-lg text-white/90"><span>#{sel.id}</span><span className="pill !px-4 !py-1 !text-sm">{sel.isPublic ? 'Public' : 'Private'}</span></div>
              <h3 className="my-3 truncate px-6 text-center font-head text-[2.6rem] leading-none">{sel.name}</h3>
              <div className="space-y-1 px-6 text-lg">
                <p className="flex items-center gap-3 text-xl"><span className="truncate">Creator: {sel.creator}</span><Avatar size="h-10 w-10" src={sel.creatorPicture} /></p>
                <p>Payment: P {sel.payment.toLocaleString()}</p><p>Frequency: {sel.frequency}</p></div>
              <p className="mt-1 bg-white/15 px-6 py-2 text-lg">Potential Max Payout: P{(sel.payment * sel.max).toLocaleString()}</p>
            </div>
            <div className="flex min-h-0 flex-1 flex-col px-6 pb-16 pt-5">
              <div className="mb-3 grid shrink-0 grid-cols-2 items-end gap-x-4"><h4 className="text-2xl leading-none xl:text-3xl">Members: {sel.members.length}/{sel.max}</h4><span>Start date: {shortDate(sel.startDate)}</span></div>
              <div className="min-h-0 flex-1 overflow-y-auto"><ul className="columns-2 gap-x-4 leading-7 text-white/85">{sel.members.map((m, i) => <li key={i} className="break-inside-avoid">{m}</li>)}</ul></div></div></>)
          : <p className="m-auto px-8 text-center text-mist">Hover a lobby to see its details.</p>}
        </aside>
        {sel && <button onClick={() => tryJoin(sel)} style={{ background: accentOf(sel) }} className="absolute -bottom-5 right-3 w-[54%] rounded-full py-4 font-hand text-xl text-white shadow-lg hover:brightness-110">{mine?.id === sel.id ? 'JOINED' : 'JOIN NOW'}</button>}
      </div>
      {joining && <JoinModal lobby={joining} onClose={() => setJoining(null)} onJoined={() => { setJoining(null); setTab('mine'); loadMine(); notifyLobbyChanged(); }} />}
    </div>
  );
}
