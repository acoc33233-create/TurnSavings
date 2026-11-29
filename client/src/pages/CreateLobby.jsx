import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { averageColor, bannerStyle, notifyLobbyChanged, randomLook, resizeImage, todayLocal } from '../lib';

export default function CreateLobby() {
  const nav = useNavigate();
  const fileRef = useRef(null);
  const [f, setF] = useState({ name: '', payment: '', frequency: '', max: '', startDate: '', isPublic: false, description: '' });
  const [bg, setBg] = useState(randomLook);
  const [dateFocus, setDateFocus] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pick = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { const image = await resizeImage(file); setBg({ ...bg, image, accent: await averageColor(image) }); }
    catch { setErr('That file could not be read as an image.'); }
  };
  const submit = async (e) => {
    e.preventDefault();
    try { await api('/lobbies', { method: 'POST', body: { ...f, ...bg } }); notifyLobbyChanged(); nav('/lobby'); }
    catch (x) { setErr(x.message); }
  };
  return (
    <form onSubmit={submit} className="mx-auto max-w-5xl space-y-5">
      <div style={bannerStyle(bg)} className="relative h-72 rounded-[3rem] border-2 border-brand p-8 text-white">
        <div className={`h-full w-3/5 rounded-[2rem] px-8 py-5 ${f.name ? '' : 'border-2 border-white'}`}>
          <label htmlFor="lname" className="text-xl">Lobby Name:</label>
          <input id="lname" className={`mt-2 block w-full bg-transparent outline-none placeholder-white/70 ${f.name ? 'font-head text-7xl' : 'text-2xl'}`}
            value={f.name} onChange={set('name')} placeholder="Type a name" maxLength={24} /></div>
        <div className="absolute bottom-5 right-8 flex items-center gap-4 font-hand text-xl font-bold">
          {bg.image && <button type="button" onClick={() => setBg(randomLook())} className="text-base underline">Remove picture</button>}
          <button type="button" onClick={() => setBg(randomLook())} className="text-base underline">Shuffle color</button>
          <button type="button" onClick={() => fileRef.current.click()} className="text-right">Click to Change Lobby background</button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pick} /></div>
      </div>
      <div className="grid gap-5 md:grid-cols-[1fr_20rem]">
        <input className="field" type="number" min="20" placeholder="Payment per member:" value={f.payment} onChange={set('payment')} />
        <select className="field" aria-label="Frequency" value={f.frequency} onChange={set('frequency')}><option value="">Frequency</option><option>Weekly</option><option>Bi-weekly</option><option>Monthly</option></select>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <input className="field !w-44" type="number" min="2" placeholder="Max members:" value={f.max} onChange={set('max')} />
        <input className="field !w-64" type={f.startDate || dateFocus ? 'date' : 'text'} placeholder="Start of Payment" aria-label="Start of payment"
          min={todayLocal()} required value={f.startDate} onChange={set('startDate')}
          onFocus={(e) => { setDateFocus(true); const el = e.target; setTimeout(() => { try { el.showPicker(); } catch { /* picker needs a click */ } }, 0); }}
          onBlur={() => setDateFocus(false)} />
        {[['Private', false], ['Public', true]].map(([l, v]) => (
          <label key={l} className="flex items-center gap-2 text-2xl font-bold"><input type="radio" className="h-6 w-6 accent-black" checked={f.isPublic === v} onChange={() => setF({ ...f, isPublic: v })} />{l}</label>))}
      </div>
      <textarea className="field h-40" placeholder="Lobby description: (Optional)" value={f.description} onChange={set('description')} />
      {err && <p role="alert" className="text-red-700">{err}</p>}
      <div className="text-right"><button className="rounded-full bg-deep px-24 py-5 text-3xl text-white hover:bg-ink">CREATE LOBBY</button></div>
    </form>
  );
}
