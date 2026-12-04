import { useEffect, useState } from 'react';
import { api } from '../api';
import { accentOf } from '../lib';
import Qr from './Qr';
import { Shell } from './LobbyAdminModals';

// Donut progress ring. `value` is 0..1; the colour is passed in (room colour, or violet on your own turn).
export function ProgressRing({ value, color, size = 'h-44 w-44', children }) {
  const C = 2 * Math.PI * 40, p = Math.min(1, Math.max(0, value || 0));
  return (
    <div className={`relative ${size}`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r="40" fill="none" strokeWidth="12" style={{ stroke: `color-mix(in srgb, ${color} 22%, white)` }} />
        <circle cx="50" cy="50" r="40" fill="none" strokeWidth="12" strokeLinecap="butt" style={{ stroke: color, transition: 'stroke-dasharray .6s ease, stroke .3s' }} strokeDasharray={`${p * C} ${C}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

// One-question confirmation used for start / leave. onConfirm may be async; errors are shown inside the dialog.
export function ConfirmModal({ title, children, confirmLabel, danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async () => { setBusy(true); setErr(''); try { await onConfirm(); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <Shell title={title} onClose={busy ? undefined : onClose}>
      <div className="space-y-2">{children}</div>
      {err && <p role="alert" className="mt-3 text-red-700">{err}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onClose} disabled={busy} className="rounded-full border-2 border-brand px-6 py-2 disabled:opacity-50">Cancel</button>
        <button onClick={go} disabled={busy} className={`rounded-full px-6 py-2 font-semibold text-white disabled:opacity-60 ${danger ? 'bg-red-700 hover:bg-red-800' : 'bg-brand hover:bg-deep'}`}>{busy ? 'Please wait…' : confirmLabel}</button>
      </div>
    </Shell>
  );
}

const SAY = {
  'lobby.create': () => 'created the room',
  'lobby.join': () => 'joined the room',
  'lobby.leave': () => 'left the room',
  'lobby.lock': () => 'locked the room',
  'lobby.unlock': () => 'unlocked the room',
  'lobby.update': () => 'edited the room details',
  'lobby.start': (d) => `started the match${d.members ? ` with ${d.members} members (order randomized)` : ''}`,
  'lobby.paid': (d) => `marked turn #${d.round} as paid${d.to ? ` to ${d.to}` : ''}${d.fee ? ` (late fee P${d.fee}, ${d.days} day${d.days === 1 ? '' : 's'} late)` : ''}`,
  'lobby.swap_request': (d) => `asked ${d.to || 'a member'} to swap payout turns`,
  'lobby.swap': (d) => `swapped payout turns with ${d.from || 'a member'}`,
  'lobby.swap_declined': (d) => `declined ${d.from ? `${d.from}'s` : 'a'} swap request`,
  'lobby.finish': () => 'finished the paluwagan',
  'lobby.reopen': () => 'reopened the paluwagan',
  'lobby.deposit_open': (d) => `started the match: ${d.members} members must now pay their deposit`,
  'lobby.deposit': () => 'paid their deposit',
  'lobby.deposit_removed': (d) => `${d.name || 'A member'} was removed for not paying the deposit in time`,
  'lobby.deposit_cancelled': () => 'cancelled the start: not enough deposits were paid, so the room is open again (paid deposits will be refunded)',
  'lobby.deposit_late': () => 'paid the deposit after the window closed (to be refunded)',
};
const when = (t) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// "Audit Log" in the lobby banner: what the players did in this room.
export function AuditModal({ lobbyId, onClose }) {
  const [rows, setRows] = useState(null), [err, setErr] = useState('');
  useEffect(() => { api(`/lobbies/${lobbyId}/audit`).then(setRows).catch((e) => setErr(e.message)); }, [lobbyId]);
  return (
    <Shell title="Audit Log" onClose={onClose} wide>
      {err && <p role="alert" className="text-red-700">{err}</p>}
      {!rows && !err && <p>Loading…</p>}
      {rows && !rows.length && <p>Nothing has happened in this room yet.</p>}
      {rows && rows.length > 0 && (
        <ul className="max-h-[55vh] space-y-2 overflow-y-auto pr-2">
          {rows.map((r, i) => (
            <li key={i} className="flex items-baseline justify-between gap-4 rounded-2xl border-2 border-brand/50 bg-mist/50 px-4 py-2">
              <span><b>{r.actor}</b> {(SAY[r.action] || (() => r.action.replace('lobby.', '')))(r.details)}</span>
              <span className="shrink-0 text-sm opacity-70">{when(r.at)}</span></li>))}
        </ul>)}
      <div className="mt-5 text-right"><button onClick={onClose} className="btn !py-2">Close</button></div>
    </Shell>
  );
}

// "23h 59m 12s" until `to`; calls onDone once when it hits zero.
export function Countdown({ to, onDone }) {
  const [left, setLeft] = useState(() => Date.parse(to) - Date.now());
  useEffect(() => {
    const t = setInterval(() => setLeft(Date.parse(to) - Date.now()), 1000);
    return () => clearInterval(t);
  }, [to]);
  useEffect(() => { if (left <= 0) onDone?.(); }, [left <= 0]);
  if (left <= 0) return <span>time is up, updating…</span>;
  const h = Math.floor(left / 36e5), m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60;
  return <span className="tabular-nums">{h}h {String(m).padStart(2, '0')}m {String(s).padStart(2, '0')}s</span>;
}

// Pays this member's deposit through HitPay. Polls until the payment completes, then hands back the refreshed lobby.
export function DepositModal({ lobby, onClose, onPaid }) {
  const [s, setS] = useState({ status: 'loading' });
  useEffect(() => {
    let alive = true, timer;
    api(`/lobbies/${lobby.id}/pay`, { method: 'POST' }).then((d) => {
      if (!alive) return;
      if (d.status === 'paid') return onPaid();
      setS({ status: 'waiting', ...d });
      timer = setInterval(async () => {
        try {
          const r = await api(`/payments/${d.sessionId}/verify`, { method: 'POST' });
          if (r.status === 'paid') { clearInterval(timer); onPaid(r.lobby); }
          else if (r.status === 'closed') { clearInterval(timer); setS({ status: 'error', message: r.message }); }
        } catch { /* keep polling */ }
      }, 3000);
    }).catch((e) => alive && setS({ status: 'error', message: e.message }));
    return () => { alive = false; clearInterval(timer); };
  }, [lobby.id]);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/60 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl overflow-hidden rounded-[2rem] border-2 border-brand bg-ink text-white">
        <div className="flex flex-wrap items-center gap-8 p-8">
          {s.status === 'waiting' ? <Qr value={s.checkoutUrl} /> : <div className="flex h-[216px] w-[216px] items-center justify-center bg-white/10">{s.status === 'loading' ? 'Preparing…' : '—'}</div>}
                    <div className="min-w-[16rem] flex-1"><h4 className="text-4xl">DEPOSIT PAYMENT:<br />P {lobby.payment.toLocaleString()}</h4>
            <p className="mt-3 text-sm">This is done to avoid members from running away after their payment. The deposit will be refunded by the website after all members have their turn.</p>
            {s.status === 'waiting' && <p className="mt-4 text-sm text-mist">Scan the QR to open the HitPay sandbox checkout and complete the test payment. This window updates automatically.</p>}
            {s.status === 'error' && <p role="alert" className="mt-4 rounded-xl bg-red-900/60 p-3 text-sm">{s.message}</p>}
            <div className="mt-4 flex items-center gap-3">
<a href={s.checkoutUrl} onClick={(e) => { e.preventDefault(); window.open(s.checkoutUrl, '_blank'); }} style={{ background: accentOf(lobby) }} className="inline-block rounded-full border-2 border-transparent px-8 py-3 text-lg text-white">Open payment page</a>              <button onClick={onClose} className="rounded-full border-2 border-white/50 px-8 py-3 text-lg text-white">Close</button>
            </div>
            {s.status === 'waiting' && <p className="mt-3 animate-pulse text-sm">Waiting for payment…</p>}
          </div></div>
      </div></div>
  );
}