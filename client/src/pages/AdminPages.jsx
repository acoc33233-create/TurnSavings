import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { DeleteLobbyModal, EditLobbyModal } from '../components/LobbyAdminModals';
import { downloadAuditReport } from '../report';
import { PROVINCES } from '../lib';
const Page = ({ title, children, right }) => (
  <div><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h1 className="font-head text-5xl text-deep">{title}</h1>{right}</div>{children}</div>
);
const Search = ({ value, onChange, ph }) => <input className="field !w-72 !border-brand !py-2" placeholder={ph} aria-label={ph} value={value} onChange={(e) => onChange(e.target.value)} />;
const Table = ({ head, children, empty }) => (
  <div className="overflow-x-auto rounded-3xl border-2 border-brand bg-white/70">
    <table className="w-full min-w-[40rem] text-left"><thead className="bg-brand/20"><tr>{head.map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
      <tbody className="[&_td]:px-4 [&_td]:py-3 [&_tr]:border-t [&_tr]:border-brand/20">{children}</tbody></table>
    {empty && <p className="p-6 text-center">Nothing to show.</p>}
  </div>
);
const Err = ({ msg }) => msg && <p role="alert" className="mb-3 rounded-xl bg-red-100 px-4 py-2 text-red-800">{msg}</p>;
const useDebounced = (load) => useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

export function ManageUsers() {
  const { profile } = useAuth();
  const [q, setQ] = useState(''); const [rows, setRows] = useState([]); const [err, setErr] = useState('');
  const load = useCallback(() => api('/admin/users?q=' + encodeURIComponent(q)).then(setRows).catch((e) => setErr(e.message)), [q]);
  useDebounced(load);
  const toggle = async (u) => {
    if (!u.disabled && !window.confirm(`Disable ${u.name}? They won't be able to log in.`)) return;
    try { await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { disabled: !u.disabled } }); load(); } catch (e) { setErr(e.message); }
  };
  const remove = async (u) => {
  if (!window.confirm(`Delete ${u.name} (${u.email})? This permanently removes the account and cannot be undone.`)) return;
  try { await api(`/admin/users/${u.id}`, { method: 'DELETE' }); load(); } catch (e) { setErr(e.message); }
};
  return (
    <Page title="Manage Users" right={<Search value={q} onChange={setQ} ph="Search name or email" />}>
      <Err msg={err} />
      <Table head={['Name', 'Email', 'Role', 'Status', 'Joined', '']} empty={!rows.length}>
        {rows.map((u) => (
          <tr key={u.id}><td className="font-semibold">{u.name}</td><td>{u.email}</td><td className="capitalize">{u.role}</td>
            <td><span className={`rounded-full px-3 py-0.5 text-sm text-white ${u.disabled ? 'bg-red-700' : 'bg-brand'}`}>{u.disabled ? 'Disabled' : 'Active'}</span></td>
            <td>{new Date(u.createdAt).toLocaleDateString()}</td>
<td className="space-x-2 text-right">{u.id !== profile.id && <>
  <button onClick={() => toggle(u)} className="rounded-full border-2 border-brand px-4 py-1 hover:bg-brand/20">{u.disabled ? 'Enable' : 'Disable'}</button>
  <button onClick={() => remove(u)} className="rounded-full bg-red-700 px-4 py-1 text-white hover:bg-red-800">Delete</button></>}</td></tr>))}      </Table>
    </Page>
  );
}

export function ManageLobbies() {
  const [q, setQ] = useState(''); const [rows, setRows] = useState([]); const [err, setErr] = useState('');
  const [editing, setEditing] = useState(null); const [deleting, setDeleting] = useState(null);
  const load = useCallback(() => api('/admin/lobbies?scope=every&q=' + encodeURIComponent(q)).then(setRows).catch((e) => setErr(e.message)), [q]);
  useDebounced(load);
  const setStatus = async (l, status) => { try { await api(`/admin/lobbies/${l.id}`, { method: 'PATCH', body: { status } }); load(); } catch (e) { setErr(e.message); } };
  return (
    <Page title="Manage Lobbies" right={<Search value={q} onChange={setQ} ph="Search room name or id" />}>
      <Err msg={err} />
      <Table head={['Room', 'Name', 'Creator', 'Members', 'Payment', 'Status', '']} empty={!rows.length}>
        {rows.map((l) => (
          <tr key={l.id}><td>#{l.id}</td><td className="font-semibold">{l.name}</td><td>{l.creator}</td><td>{l.members.length}/{l.max}</td><td>P{l.payment.toLocaleString()} · {l.frequency}</td>
            <td><span className={`rounded-full px-3 py-0.5 text-sm text-white ${l.status === 'finished' ? 'bg-panel' : 'bg-brand'}`}>{l.status === 'finished' ? 'Finished' : l.started ? 'In progress' : l.depositing ? 'Collecting deposits' : l.locked ? 'Locked' : 'Waiting'}</span></td>
            <td className="space-x-2 whitespace-nowrap text-right">
              <button onClick={() => setEditing(l)} className="rounded-full border-2 border-brand px-3 py-1 hover:bg-brand/20">Edit</button>
              <button onClick={() => setStatus(l, l.status === 'finished' ? 'open' : 'finished')} className="rounded-full border-2 border-brand px-3 py-1 hover:bg-brand/20">{l.status === 'finished' ? 'Reopen' : 'Mark finished'}</button>
              <button onClick={() => setDeleting(l)} className="rounded-full bg-red-700 px-3 py-1 text-white hover:bg-red-800">Delete</button></td></tr>))}
      </Table>
      {editing && <EditLobbyModal lobby={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {deleting && <DeleteLobbyModal lobby={deleting} onClose={() => setDeleting(null)} onDeleted={() => { setDeleting(null); load(); }} />}
    </Page>
  );
}

export function AuditLog() {
  const [q, setQ] = useState(''); const [rows, setRows] = useState([]); const [err, setErr] = useState('');
  const load = useCallback(() => api('/admin/audit?q=' + encodeURIComponent(q)).then(setRows).catch((e) => setErr(e.message)), [q]);
   useDebounced(load);
  const [busy, setBusy] = useState(false);
  const download = async () => {       // the report holds up to the latest 1000 entries that match the search
    setBusy(true); setErr('');
    try { downloadAuditReport(await api('/admin/audit?limit=1000&q=' + encodeURIComponent(q)), q); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Page title="Audit Log" right={<span className="flex flex-wrap items-center gap-3"><Search value={q} onChange={setQ} ph="Search action, email or id" />
      <button onClick={download} disabled={busy} className="rounded-full bg-brand px-6 py-2 font-semibold text-white hover:bg-deep disabled:opacity-60">{busy ? 'Preparing…' : '⬇ Download report'}</button></span>}>
      <Err msg={err} />
      <Table head={['When', 'Who', 'Action', 'Target', 'Details']} empty={!rows.length}>
        {rows.map((r) => (
          <tr key={r.id} className="align-top"><td className="whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td><td>{r.actor_email || '—'}</td>
            <td><span className="rounded-full bg-brand/25 px-3 py-0.5 text-sm">{r.action}</span></td><td>{r.target_type} {r.target_id && `#${r.target_id}`}</td>
            <td className="max-w-xs break-words text-sm text-deep/80">{r.details ? JSON.stringify(r.details) : ''}</td></tr>))}
      </Table>
      <p className="mt-2 text-sm">Showing the latest 200 entries.</p>
    </Page>
  );
}

const empty = { firstName: '', lastName: '', email: '', birthdate: '', gender: '', address: '', city: '', phone: '', password: '', confirmPassword: '' };
export function AddAdmin() {
  const [f, setF] = useState(empty); const [err, setErr] = useState(''); const [done, setDone] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setDone('');
    try { const r = await api('/admin/admins', { method: 'POST', body: f }); setDone(`Admin account created. A verification email was sent to ${r.email}. They must verify it before logging in.`); setF(empty); }
    catch (x) { setErr(x.message); }
  };
  const I = (k, ph, type = 'text') => <input className="field" type={type} placeholder={ph} aria-label={ph} value={f[k]} onChange={set(k)} />;
  return (
    <Page title="Add another admin">
      <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4 rounded-[2rem] border-2 border-brand bg-white/70 p-8">
        <div className="grid gap-4 md:grid-cols-2">{I('firstName', 'First name')}{I('lastName', 'Last name')}{I('email', 'Email address', 'email')}{I('birthdate', 'Birthdate', 'date')}
          <select className="field" aria-label="Gender" value={f.gender} onChange={set('gender')}><option value="">Gender</option><option>Male</option><option>Female</option><option>Other</option></select>
          {I('phone', '09XX XXX XXXX', 'tel')}</div>
        {I('address', 'Full address')}<select className="field" aria-label="Province" value={f.city} onChange={set('city')}><option value="">Province</option>{PROVINCES.map((c) => <option key={c}>{c}</option>)}</select>
        <div className="grid gap-4 md:grid-cols-2">{I('password', 'Password (8+ characters)', 'password')}{I('confirmPassword', 'Confirm password', 'password')}</div>
        <Err msg={err} />{done && <p role="status" className="rounded-xl bg-brand/20 px-4 py-2">{done}</p>}
        <div className="flex justify-end gap-3"><button type="button" onClick={() => setF(empty)} className="rounded-full border-2 border-brand px-8 py-2">Clear</button><button className="btn !py-2">Create admin</button></div>
      </form>
    </Page>
  );
}