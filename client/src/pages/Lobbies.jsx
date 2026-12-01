import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { Avatar } from '../components/Layout';
import { DeleteLobbyModal, EditLobbyModal } from '../components/LobbyAdminModals';
import { accentOf, bannerStyle, notifyLobbyChanged, shortDate, showNotice } from '../lib';

function JoinModal({ lobby, onClose, onJoined }) {
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const join = async () => { setBusy(true); setErr(''); try { await api(`/lobbies/${lobby.id}/join`, { method: 'POST' }); onJoined(); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl overflow-hidden rounded-[2rem] border-2 border-brand bg-ink text-white">
        <div style={bannerStyle(lobby)} className="p-6 text-white"><h3 className="text-center font-head text-5xl">{lobby.name}</h3><p>Creator: {lobby.creator}</p>
          <p>Payment: P {lobby.payment.toLocaleString()} · {lobby.frequency}</p></div>
        <div className="space-y-3 p-8">
          <h4 className="text-4xl">JOINING IS FREE</h4>
          <p className="text-sm">No payment is needed to join. When the creator starts the match, every member has {lobby.depositHours} hours to pay a deposit of <b>P {lobby.payment.toLocaleString()}</b>. Members who don't pay in time are removed, and the order of payout is randomized once the deposits are in. The deposit is refunded after all members have had their turn.</p>
          {err && <p role="alert" className="rounded-xl bg-red-900/60 p-3 text-sm">{err}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} disabled={busy} className="rounded-full border-2 border-white/50 px-6 py-2">Cancel</button>
            <button onClick={join} disabled={busy} style={{ background: accentOf(lobby) }} className="rounded-full px-8 py-2 text-lg text-white disabled:opacity-60">{busy ? 'Joining…' : 'Join lobby'}</button></div>
        </div></div></div>
  );
}

export default function Lobbies({ admin = false }) {
  const [tab, setTab] = useState('all');
  const [list, setList] = useState([]);
  const [sel, setSel] = useState(null);
  const [mine, setMine] = useState(null);       // the lobby this account is already in (one per account)
  const [joining, setJoining] = useState(null);
  const [f, setF] = useState({ q: '', min: '', max: '', frequency: '' });
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [tick, setTick] = useState(0);
  const loadMine = useCallback(() => (admin ? Promise.resolve() : api('/lobbies/mine').then((l) => setMine(l[0] || null))).catch(() => {}), [admin]);
  useEffect(() => { loadMine(); }, [loadMine]);
  useEffect(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    (admin ? api(`/admin/lobbies?scope=${tab === 'recent' ? 'all' : tab}&${qs}`) : tab === 'mine' ? api('/lobbies/mine') : api('/lobbies?' + qs)).then((d) => {
      const sorted = tab === 'recent' ? [...d].sort((a, b) => b.createdAt - a.createdAt) : d; setList(sorted); setSel(sorted[0] || null); }).catch((e) => setErr(e.message));
  }, [tab, f, admin, tick]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const label = (l) => (mine?.id === l.id ? 'JOINED' : l.locked ? 'LOCKED' : 'JOIN');
  const adminAct = async (l, kind) => {
    if (kind === 'start' && !window.confirm(`Start ${l.name}? The room locks and members get ${l.depositHours} hours to pay their deposit. The order is randomized once deposits are in.`)) return;
    try { await api(`/lobbies/${l.id}/${kind}`, { method: 'POST', body: kind === 'lock' ? { locked: !l.locked } : {} }); setErr(''); setTick((n) => n + 1); } catch (e) { setErr(e.message); }
  };
  const tryJoin = (l) => (admin ? showNotice("Admin accounts manage lobbies and can't join them.") : mine ? showNotice(mine.id === l.id ? "You're already in this lobby." : "You can't join another lobby. You're already in a lobby.") : l.locked ? showNotice('This lobby is locked by its creator. Ask them to unlock it.') : setJoining(l));
  const tryCreate = (e) => { if (mine) { e.preventDefault(); showNotice("You can't create a lobby. You're already in a lobby."); } };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_minmax(22rem,30%)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          {[['all', 'All Lobby'], ['recent', 'Recently Created'], ['mine', 'My Lobby'], ...(admin ? [['finished', 'FINISHED']] : [])].map(([k, l]) => (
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
            <li key={l.id} onMouseEnter={() => setSel(l)} className={`flex items-stretch overflow-hidden rounded-full border-2 border-brand ${sel?.id === l.id ? 'bg-hilite' : 'bg-mist/70'}`}>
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
        <aside className="flex h-full flex-col overflow-hidden rounded-[2rem] border-2 border-brand bg-panel font-hand text-white">
          {sel ? (<>
            <div style={bannerStyle(sel)} className="shrink-0 pt-4">
              <div className="flex items-center justify-between px-6 text-lg text-white/90"><span>#{sel.id}</span><span className="flex gap-2">{admin && <span className="pill !px-4 !py-1 !text-sm">{sel.status === 'finished' ? 'Finished' : sel.started ? 'In progress' : sel.depositing ? 'Collecting deposits' : sel.locked ? 'Locked' : 'Waiting'}</span>}<span className="pill !px-4 !py-1 !text-sm">{sel.isPublic ? 'Public' : 'Private'}</span></span></div>
              <h3 className="my-3 truncate px-6 text-center font-head text-[2.6rem] leading-none">{sel.name}</h3>
              <div className="space-y-1 px-6 text-lg">
                <p className="flex items-center gap-3 text-xl"><span className="truncate">Creator: {sel.creator}</span><Avatar size="h-10 w-10" src={sel.creatorPicture} /></p>
                <p>Payment: P {sel.payment.toLocaleString()}</p><p>Frequency: {sel.frequency}</p></div>
              <div className="mt-1 flex items-center justify-between gap-2 bg-white/15 px-6 py-2 text-lg"><span>Potential Max Payout: P{(sel.payment * sel.max).toLocaleString()}</span>
                {admin && <span className="flex shrink-0 flex-wrap justify-end gap-2 text-sm">
                  {sel.status === 'open' && !sel.started && !sel.depositing && <>
                    <button onClick={() => adminAct(sel, 'lock')} className="rounded-full bg-white/25 px-3 py-0.5 hover:bg-white/40">{sel.locked ? 'Unlock' : 'Lock'}</button>
                    <button onClick={() => adminAct(sel, 'start')} disabled={sel.members.length < 2} title={sel.members.length < 2 ? 'Needs at least 2 members' : undefined} className="rounded-full bg-emerald-700 px-3 py-0.5 hover:brightness-110 disabled:opacity-40">Start</button></>}
                  <button onClick={() => setEditing(sel)} className="rounded-full bg-amber-600 px-3 py-0.5 hover:brightness-110">Edit</button>
                  <button onClick={() => setDeleting(sel)} className="rounded-full bg-red-700 px-3 py-0.5 hover:brightness-110">Delete</button></span>}</div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col px-6 pb-16 pt-5">
              <div className="mb-3 grid shrink-0 grid-cols-2 items-end gap-x-4"><h4 className="text-2xl leading-none xl:text-3xl">Members: {sel.members.length}/{sel.max}</h4><span>Start date: {shortDate(sel.startDate)}</span></div>
              <div className="min-h-0 flex-1 overflow-y-auto"><ul className="columns-2 gap-x-4 leading-7 text-white/85">{sel.members.map((m, i) => <li key={i} className="break-inside-avoid">{m}</li>)}</ul></div></div></>)
          : <p className="m-auto px-8 text-center text-mist">Hover a lobby to see its details.</p>}
        </aside>
        {sel && <button onClick={() => tryJoin(sel)} style={{ background: accentOf(sel) }} className="absolute -bottom-5 right-3 w-[54%] rounded-full py-4 font-hand text-xl text-white shadow-lg hover:brightness-110">{mine?.id === sel.id ? 'JOINED' : sel.locked ? 'LOCKED' : 'JOIN NOW'}</button>}
      </div>
      {editing && <EditLobbyModal lobby={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setTick((n) => n + 1); }} />}
      {deleting && <DeleteLobbyModal lobby={deleting} onClose={() => setDeleting(null)} onDeleted={() => { setDeleting(null); setTick((n) => n + 1); }} />}
      {joining && <JoinModal lobby={joining} onClose={() => setJoining(null)} onJoined={() => { setJoining(null); setTab('mine'); loadMine(); notifyLobbyChanged(); }} />}
    </div>
  );
}
