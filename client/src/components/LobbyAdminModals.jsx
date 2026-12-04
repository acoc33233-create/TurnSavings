import { useRef, useState } from 'react';
import { api } from '../api';
import { averageColor, bannerStyle, randomLook, resizeImage } from '../lib';

export const Shell = ({ title, onClose, children, wide }) => (
  <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4" onClick={onClose}>
    <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title} className={`max-h-[92vh] w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} overflow-y-auto rounded-[2rem] border-2 border-brand bg-white p-8 text-deep`}>
      <h3 className="mb-4 font-head text-4xl">{title}</h3>{children}</div>
  </div>
);

// creator = the room creator editing their own room (PATCH /lobbies/:id, no status field); otherwise the admin editor.
export function EditLobbyModal({ lobby, onClose, onSaved, creator = false }) {
  const [f, setF] = useState({ name: lobby.name, payment: lobby.payment, max: lobby.max, frequency: lobby.frequency, startDate: lobby.startDate,
    status: lobby.status, isPublic: lobby.isPublic, description: lobby.description });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    try { await api(creator ? `/lobbies/${lobby.id}` : `/admin/lobbies/${lobby.id}`, { method: 'PATCH', body: { ...f, ...(lookChanged && { look }) } }); onSaved(); } catch (x) { setErr(x.message); }
  };
  const L = ({ t, children }) => <label className="block text-sm font-semibold">{t}<div className="mt-1 font-normal">{children}</div></label>;
    const [look, setLook] = useState({ background: lobby.background, image: lobby.image, accent: lobby.accent });
  const [lookChanged, setLookChanged] = useState(false);
  const fileRef = useRef(null);
  const changeLook = (l) => { setLook(l); setLookChanged(true); };
  const pick = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { const image = await resizeImage(file); changeLook({ background: null, image, accent: await averageColor(image) }); setErr(''); }
    catch { setErr('That file could not be read as an image.'); }
    e.target.value = '';
  };
  return (
    <Shell title={`Edit #${lobby.id}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
                <div style={bannerStyle(look)} className="flex h-24 flex-wrap items-end justify-end gap-2 rounded-2xl border-2 border-brand p-3 text-[11px] font-semibold text-white">
          {look.image && <button type="button" onClick={() => changeLook({ background: null, image: null, accent: null })} className="rounded-full bg-black/70 px-2.5 py-0.5">Remove picture</button>}
          <button type="button" onClick={() => changeLook(randomLook())} className="rounded-full bg-black/70 px-2.5 py-0.5">Shuffle Color</button>
          <button type="button" onClick={() => fileRef.current.click()} className="rounded-full bg-black/70 px-2.5 py-0.5">Custom Background</button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pick} /></div>
        <L t="Lobby name"><input className="field !py-2" maxLength={24} value={f.name} onChange={set('name')} /></L>
        <div className="grid grid-cols-2 gap-3">
          <L t="Payment per member"><input className="field !py-2 disabled:opacity-60" type="number" min="20" value={f.payment} onChange={set('payment')} /></L>
          <L t="Max members"><input className="field !py-2" type="number" min={Math.max(2, lobby.members.length)} value={f.max} onChange={set('max')} /></L>
          <L t="Frequency"><select className="field !py-2" value={f.frequency} onChange={set('frequency')}><option>Weekly</option><option>Bi-weekly</option><option>Monthly</option></select></L>
          <L t="Start date"><input className="field !py-2" type="date" value={f.startDate} onChange={set('startDate')} /></L>
          {!creator && <L t="Status"><select className="field !py-2" value={f.status} onChange={set('status')}><option value="open">Open</option><option value="finished">Finished</option></select></L>}
          <label className="flex items-center gap-2 pt-6 font-semibold"><input type="checkbox" className="h-5 w-5" checked={f.isPublic} onChange={(e) => setF({ ...f, isPublic: e.target.checked })} />Public</label>
        </div>
        <L t="Description"><textarea className="field !py-2" rows={3} maxLength={500} value={f.description} onChange={set('description')} /></L>
        {err && <p role="alert" className="text-red-700">{err}</p>}
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="rounded-full border-2 border-brand px-6 py-2">Cancel</button><button className="btn !py-2">Save changes</button></div>
      </form>
    </Shell>
  );
}

export function DeleteLobbyModal({ lobby, onClose, onDeleted, onStart, creator = false }) {const [err, setErr] = useState('');
  const del = async () => { onStart?.(); try { await api(creator ? `/lobbies/${lobby.id}` : `/admin/lobbies/${lobby.id}`, { method: 'DELETE' }); onDeleted(); } catch (x) { setErr(x.message); } };
  return (
    <Shell title="Delete lobby?" onClose={onClose}>
      <p>This permanently deletes <b>{lobby.name}</b> (#{lobby.id}) and removes its {lobby.members.length} member{lobby.members.length === 1 ? '' : 's'}. This can't be undone.</p>
      {err && <p role="alert" className="mt-3 text-red-700">{err}</p>}
      <div className="mt-6 flex justify-end gap-3"><button onClick={onClose} className="rounded-full border-2 border-brand px-6 py-2">Cancel</button>
        <button onClick={del} className="rounded-full bg-red-700 px-6 py-2 font-semibold text-white hover:bg-red-800">Delete</button></div>
    </Shell>
  );
}