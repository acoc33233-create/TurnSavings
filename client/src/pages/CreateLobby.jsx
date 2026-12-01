import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { averageColor, bannerStyle, notifyLobbyChanged, randomLook, resizeImage, todayLocal } from '../lib';

const GREEN = 'linear-gradient(90deg, #8ED29B, #3E9B50 55%, #137D24)';   // default look, same as the lobby banner default
const FIELD = 'w-full rounded-2xl border-2 border-deep bg-white/60 px-4 py-2.5 text-sm text-deep placeholder-deep/80 outline-none focus:ring-2 focus:ring-brand';

export default function CreateLobby() {
  const nav = useNavigate();
  const { profile } = useAuth();
  const admin = profile?.role === 'admin';
  const fileRef = useRef(null);
  const [f, setF] = useState({ name: '', payment: '', frequency: '', max: '', startDate: '', isPublic: false, description: '' });
  const [bg, setBg] = useState({ background: null, image: null, accent: null });   // null = default green
  const [dateFocus, setDateFocus] = useState(false);
  const [nameFocus, setNameFocus] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pick = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { const image = await resizeImage(file); setBg({ ...bg, image, accent: await averageColor(image) }); setErr(''); }
    catch { setErr('That file could not be read as an image.'); }
    e.target.value = '';
  };
  // the Create button follows the banner: its gradient, or the picture's average color
  const btnStyle = { background: bg.image ? bg.accent : bg.background || GREEN };
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const name = f.name.trim();
    if (!name || name.length > 24) return setErr('Lobby name must be 1-24 characters.');
    if (!(+f.payment >= 20)) return setErr('Payment per member must be at least 20.');
    if (!f.frequency) return setErr('Choose a frequency.');
    if (!(+f.max >= 4 && +f.max <= 24)) return setErr('Max members must be between 4 and 24.');
    if (!f.startDate) return setErr('Choose the first payment date.');
    setBusy(true); setErr('');
    try {
      await api('/lobbies', { method: 'POST', body: { ...f, name, payment: +f.payment, max: +f.max, ...bg } });
      notifyLobbyChanged();
      nav(admin ? '/admin/manage-lobbies' : '/lobby');
    } catch (x) { setErr(x.message); setBusy(false); }
  };
  const typed = !!f.name;
  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4">
      <div style={bannerStyle(bg)} className="relative h-60 rounded-[3rem] border-2 border-brand p-6 text-white">
        <div className={`relative h-[calc(100%-1.5rem)] rounded-[2rem] px-7 py-4 ${typed ? '' : 'border-2 border-white'}`}>
          <label htmlFor="lname" className="text-xl">Lobby Name:</label>
          {!typed && !nameFocus && <span aria-hidden className="pointer-events-none absolute bottom-4 left-1/2 top-4 w-px bg-white/70" />}
          <input id="lname" autoComplete="off" maxLength={24} value={f.name} onChange={set('name')}
            onFocus={() => setNameFocus(true)} onBlur={() => setNameFocus(false)}
            className={`block w-full bg-transparent text-center outline-none ${typed ? 'mt-1 font-head text-6xl' : 'mt-2 text-2xl'}`} /></div>
        <div className="absolute bottom-4 right-8 flex items-center gap-2 text-[10px] font-semibold">
          {bg.image && <button type="button" onClick={() => setBg({ background: null, image: null, accent: null })} className="rounded-full bg-black/70 px-2.5 py-0.5">Remove picture</button>}
          <button type="button" onClick={() => setBg(randomLook())} className="rounded-full bg-black/70 px-2.5 py-0.5">Shuffle Color</button>
          <button type="button" onClick={() => fileRef.current.click()} className="rounded-full bg-black/70 px-2.5 py-0.5">Custom Background</button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pick} /></div>
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_14rem]">
        <input className={FIELD} type="number" min="20" placeholder="Payment per Member (min P200)" value={f.payment} onChange={set('payment')} />
        <select className={FIELD} aria-label="Frequency" value={f.frequency} onChange={set('frequency')}><option value="">Frequency</option><option>Weekly</option><option>Bi-weekly</option><option>Monthly</option></select>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <input className={`${FIELD} !w-48`} type="number" min="4" max="24" placeholder="Max Members (4-24)" value={f.max} onChange={set('max')} />
        <input className={`${FIELD} !w-48`} type={f.startDate || dateFocus ? 'date' : 'text'} placeholder="First payment date" aria-label="First payment date"
          min={todayLocal()} value={f.startDate} onChange={set('startDate')}
          onFocus={(e) => { setDateFocus(true); const el = e.target; setTimeout(() => { try { el.showPicker(); } catch { /* picker needs a click */ } }, 0); }}
          onBlur={() => setDateFocus(false)} />
        <div className="ml-4 flex items-center gap-5">
          {[['Public', true], ['Private', false]].map(([l, v]) => (
            <label key={l} className="flex items-center gap-2 text-sm font-bold"><input type="radio" name="vis" className="h-4 w-4 accent-black" checked={f.isPublic === v} onChange={() => setF({ ...f, isPublic: v })} />{l}</label>))}
        </div>
      </div>
      <textarea className={`${FIELD} h-28`} placeholder="Lobby description: (Optional)" maxLength={500} value={f.description} onChange={set('description')} />
      {err && <p role="alert" className="text-red-700">{err}</p>}
      <div className="flex justify-end gap-3">
        <Link to={admin ? '/admin/lobbies' : '/home'} className="rounded-2xl border-2 border-deep bg-white/60 px-9 py-2 text-sm font-semibold text-deep hover:bg-white/90">CANCEL</Link>
        <button disabled={busy} style={btnStyle} className="rounded-2xl px-7 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60">{busy ? 'CREATING…' : 'CREATE LOBBY'}</button>
      </div>
    </form>
  );
}