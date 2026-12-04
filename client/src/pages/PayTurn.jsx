import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';

const peso = (n) => `P${Number(n || 0).toLocaleString()}`;

// Opened by scanning the turn QR. No login: the token in the link says who is paying.
export default function PayTurn() {
  const t = useSearchParams()[0].get('t') || '';
  const [info, setInfo] = useState(undefined);      // undefined = loading, null = problem
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('/pay-link?t=' + encodeURIComponent(t)).then(setInfo).catch((e) => { setErr(e.message); setInfo(null); }); }, [t]);
  const confirm = async () => {
    setBusy(true); setErr('');
    try { await api('/pay-link', { method: 'POST', body: { t } }); setDone(true); }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <div className="page-bg flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[2rem] bg-white/80 p-10 text-center shadow-xl">
        {info === undefined ? <p>Loading…</p>
          : info === null ? (<><p className="text-6xl">🚫</p><p className="mt-4 text-xl">{err || 'This payment link is not valid.'}</p></>)
          : done || info.alreadyPaid ? (<><p className="text-6xl">✅</p><h1 className="mt-4 font-head text-5xl text-deep">{done ? 'Payment sent' : 'Already paid'}</h1>
              <p className="mt-3">Your payment to {info.receiver} shows on the lobby page. You can close this page.</p></>)
          : (<>
              <h1 className="font-head text-5xl text-deep">Pay {info.receiver}?</h1>
              <p className="mt-3 text-2xl font-semibold">Turn #{info.round + 1} · {peso(info.payment)}</p>
              {info.fee > 0 && <p className="mt-1 font-semibold text-red-700">+ {peso(info.fee)} late fee ({info.daysLate} day{info.daysLate === 1 ? '' : 's'} late)<br />Total {peso(info.payment + info.fee)}</p>}
              <p className="mt-2 text-sm">{info.lobbyName} (#{info.lobbyId}) · paying as {info.payer}</p>
              {err && <p role="alert" className="mt-3 text-red-700">{err}</p>}
              <div className="mt-6 flex justify-center gap-3">
                <button onClick={() => window.close()} className="rounded-full border-2 border-brand px-8 py-3">No</button>
                <button onClick={confirm} disabled={busy} className="btn disabled:opacity-60">{busy ? 'Sending…' : 'Yes, pay'}</button></div></>)}
      </div>
    </div>
  );
}