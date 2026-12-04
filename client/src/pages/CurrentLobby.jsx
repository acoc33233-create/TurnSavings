import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { Avatar } from '../components/Layout';
import Qr from '../components/Qr';
import { DeleteLobbyModal, EditLobbyModal, Shell } from '../components/LobbyAdminModals';
import { AuditModal, ConfirmModal, Countdown, DepositModal, ProgressRing } from '../components/LobbyParts';
import { downloadLobbyReport } from '../report';
import { VIOLET, bannerStyle, notifyLobbyChanged, ringColor, showNotice } from '../lib';

const peso = (n) => `P${Number(n || 0).toLocaleString()}`;
const us = (iso) => { const [y, m, d] = String(iso).split('-'); return `${m}/${d}/${y}`; };          // 11/30/2026

const RULES_CREATOR = [
  'As a room creator, deleting the lobby prior to match start is allowed. Nobody has paid anything yet, so there is nothing to refund',
  'You can only edit lobby details prior to match start',
  'Lock the room to stop new players from joining. Players can still leave until the match starts',
  'When you start the match, every member (you too) has {H} hours to pay their deposit. Unpaid members are removed',
  'You cannot delete the lobby or kick anyone once you start',
  'Order of payout is randomized when the deposits are in (you are included)',
  "View the audit log to see players' activity",
];
const RULES_MEMBER = [
  'Joining is free. The deposit is only collected after the creator starts the match',
  'You may leave freely while the room is waiting',
  'Once the creator starts, you have {H} hours to pay your deposit or you are removed. It is refunded when the lobby is finished',
  'After the start the room locks and no one can exit',
  'Order of payout is randomized once the deposits are in',
  "View the audit log to see players' activity",
];
const RULES_DEPOSIT = [
  'Every member, including the creator, must pay the deposit before the deadline',
  'Members who do not pay in time are removed from the room',
  'The match begins as soon as everyone has paid, or when the deadline passes with enough deposits',
  'If the creator or too many members do not pay, the room opens up again and paid deposits are refunded',
  'Order of payout is randomized when the match begins',
  "View the audit log to see players' activity",
];

function Banner({ lobby, onAudit, onEdit }) {
  const [copied, setCopied] = useState(false);
  const waiting = !lobby.started && !lobby.depositing && lobby.status === 'open';
  const copy = () => { navigator.clipboard?.writeText('#' + lobby.id); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <section style={bannerStyle(lobby)} className="grid gap-4 rounded-[3rem] border-2 border-brand p-8 text-white md:grid-cols-[1fr_1.2fr]">
      <div>
        <p className="flex items-center gap-2"><Avatar src={lobby.creatorPicture} />{lobby.creator}
          <span className="ml-8">Members: {lobby.members.length}{waiting ? `/${lobby.max}` : ''}</span></p>
        <h1 className="my-2 font-head text-7xl">{lobby.name}</h1>
        <p className="font-hand text-xl">Frequency: {lobby.frequency.toUpperCase()} &nbsp; Payment: {peso(lobby.payment)} &nbsp; Payout: {peso(lobby.payout)}</p>
      </div>
      <div className="flex flex-col text-lg">
        <div className="flex justify-end gap-5 font-hand text-base">
          {(waiting || lobby.depositing) && lobby.locked && <span className="rounded-full bg-black/25 px-3 py-0.5 text-sm">{lobby.depositing ? ' Collecting deposits' : 'Locked'}</span>}
          <button onClick={onAudit} className="hover:underline">Audit Log</button>
          {onEdit && <button onClick={onEdit} className="hover:underline">Edit room ✎</button>}
        </div>
        <p className="mt-2">{lobby.description}</p>
        <button onClick={copy} className="mt-auto block w-full pt-4 text-right font-hand text-xl">Room ID #{lobby.id} {copied ? '✔ copied' : '📋'}</button>
      </div>
    </section>
  );
}

// ---------- before the match: the waiting room (creator view / member view) ----------
function Waiting({ lobby, me, setLobby, onGone, reload }) {
  const nav = useNavigate();
  const creator = lobby.creatorId === me.id;
  const [dlg, setDlg] = useState(null);           // audit | edit | delete | start | leave
  const [err, setErr] = useState('');
  const toggleLock = async () => {
    try { setLobby(await api(`/lobbies/${lobby.id}/lock`, { method: 'POST', body: { locked: !lobby.locked } })); setErr(''); } catch (e) { setErr(e.message); }
  };
  const left = lobby.max - lobby.members.length;
  return (
    <div className="space-y-6">
      <Banner lobby={lobby} onAudit={() => setDlg('audit')} onEdit={creator ? () => setDlg('edit') : undefined} />
      <div className="grid gap-6 md:grid-cols-[22rem_1fr]">
        <div>
          <div className="rounded-2xl border-2 border-brand bg-mist/70 py-1 text-center font-display text-2xl">Rules and Guidelines</div>
          <ul className="mt-4 list-disc space-y-2 rounded-[2rem] border-2 border-brand bg-brand/20 py-5 pl-9 pr-6 text-sm">
            {(creator ? RULES_CREATOR : RULES_MEMBER).map((r) => <li key={r}>{r.replace('{H}', lobby.depositHours)}</li>)}
          </ul>
          {err && <p role="alert" className="mt-3 text-red-700">{err}</p>}
          {creator ? (
            <div className="mt-4 space-y-3">
              <button onClick={() => setDlg('start')} disabled={lobby.members.length < 2} title={lobby.members.length < 2 ? 'You need at least 2 members to start' : undefined}
                className="w-full rounded-[1.5rem] bg-deep/70 py-4 font-display text-2xl text-white hover:bg-deep disabled:cursor-not-allowed disabled:opacity-50">Start the match now</button>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={toggleLock} className="rounded-2xl border-2 border-brand bg-white/70 py-2 font-semibold hover:bg-white">{lobby.locked ? '🔓 Unlock room' : '🔒 Lock room'}</button>
                <button onClick={() => setDlg('delete')} className="rounded-2xl bg-red-700 py-2 font-semibold text-white hover:bg-red-800">Delete room</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setDlg('leave')} className="mt-4 w-full rounded-[1.5rem] bg-[#C86F86] py-4 font-display text-2xl text-white hover:brightness-110">Leave Now</button>
          )}
        </div>
        <div>
          <h2 className="rounded-2xl bg-deep/80 py-2 text-center font-display text-3xl text-white">Members:</h2>
          <ul className="mt-3 max-h-[26rem] space-y-2 overflow-y-auto pr-2">
            {lobby.members.map((name, i) => (
              <li key={lobby.memberIds[i]} className={`flex items-center gap-3 rounded-full border-2 border-brand px-5 py-1.5 ${lobby.memberIds[i] === me.id ? 'bg-hilite' : 'bg-mist/70'}`}>
                <span className="w-8">{i + 1}.</span><Avatar /><span className="flex-1">{name}{lobby.memberIds[i] === me.id && ' (you)'}</span>
                {lobby.memberIds[i] === lobby.creatorId && <span className="pill">Creator</span>}</li>))}
          </ul>
          <p className="mt-3 text-center text-sm">{left > 0 ? `${left} seat${left === 1 ? '' : 's'} still open${lobby.locked ? ' (room is locked)' : ''}.` : 'The room is full.'} Deposits are collected, and the order of payout randomized, after the creator starts the match.</p>
        </div>
      </div>

      {dlg === 'audit' && <AuditModal lobbyId={lobby.id} onClose={() => setDlg(null)} />}
      {dlg === 'edit' && <EditLobbyModal creator lobby={lobby} onClose={() => setDlg(null)} onSaved={() => { setDlg(null); reload(); }} />}
{dlg === 'delete' && <DeleteLobbyModal creator lobby={lobby} onClose={() => setDlg(null)} onStart={onGone} onDeleted={() => { onGone(); nav('/home'); }} />}
        {dlg === 'start' && (
        <ConfirmModal title="Start the match now?" confirmLabel="Start" onClose={() => setDlg(null)}
          onConfirm={async () => { setLobby(await api(`/lobbies/${lobby.id}/start`, { method: 'POST' })); setDlg(null); }}>
          <p>Every member, <b>including you</b>, will have <b>{lobby.depositHours} hours</b> to pay a deposit of {peso(lobby.payment)}. Members who don't pay in time are removed.</p>
          <p>The match begins as soon as everyone has paid, or when the time is up. Then everyone is placed in a random order of payout.</p>
          <p>The room locks right away: nobody can join or leave, and it can no longer be edited or deleted.</p>
          {left > 0 && <p>{left} seat{left === 1 ? ' is' : 's are'} still empty. The match will run with the members who pay.</p>}
        </ConfirmModal>)}
      {dlg === 'leave' && (
        <ConfirmModal title="Leave this lobby?" confirmLabel="Leave" danger onClose={() => setDlg(null)}
          onConfirm={async () => { onGone(); await api(`/lobbies/${lobby.id}/leave`, { method: 'POST' }); nav('/home#lobbies'); }}>
          <p>You will be removed from <b>{lobby.name}</b>. You haven't paid anything yet, so there's nothing to refund.</p>
          <p>You can join another lobby afterwards.</p>
        </ConfirmModal>)}
    </div>
  );
}

// ---------- the deposit stage: the creator pressed Start, everyone pays before the deadline ----------
function Deposit({ lobby, me, setLobby, reload }) {
  const [dlg, setDlg] = useState(null);           // audit | pay
  const iPaid = lobby.depositPaidIds.includes(me.id);
    // while the QR is open: refresh often, and close with a success prompt as soon as the payment shows up
  useEffect(() => { if (dlg !== 'pay') return undefined; const t = setInterval(reload, 3000); return () => clearInterval(t); }, [dlg, reload]);
  useEffect(() => { if (dlg === 'pay' && iPaid) { setDlg(null); showNotice('Payment successful!', true); } }, [iPaid, dlg]);
  const paid = lobby.depositPaidIds.length, total = lobby.members.length;
  return (
    <div className="space-y-6">
      <Banner lobby={lobby} onAudit={() => setDlg('audit')} />
      <div className="grid gap-6 md:grid-cols-[22rem_1fr]">
        <div>
          <div className="rounded-2xl border-2 border-brand bg-mist/70 py-1 text-center font-display text-2xl">Pay your deposit</div>
          <div className="mt-4 flex flex-col items-center rounded-[2rem] border-2 border-brand bg-brand/20 p-6 text-center">
            <ProgressRing value={total ? paid / total : 0} color={ringColor(lobby)} size="h-36 w-36">
              <span className="text-2xl font-bold" style={{ color: ringColor(lobby) }}>{paid} / {total}</span></ProgressRing>
            <p className="mt-3 text-lg font-semibold">Deposits paid</p>
            <p className="mt-2 text-sm">Deadline in <b><Countdown to={lobby.depositDeadline} onDone={reload} /></b></p>
          </div>
<button onClick={() => setDlg('pay')} disabled={iPaid} className="mt-4 w-full rounded-[1.5rem] bg-deep/80 py-3 font-display text-2xl text-white hover:bg-deep disabled:cursor-default disabled:opacity-60">            {iPaid ? 'Deposit paid' : `Pay deposit ${peso(lobby.payment)}`}</button>
          {iPaid && <p className="mt-2 text-center text-sm">Waiting for the others. The match begins once everyone has paid or the time is up.</p>}
        </div>
        <div>
          <h2 className="rounded-2xl bg-deep/80 py-2 text-center font-display text-3xl text-white">Members:</h2>
          <ul className="mt-3 max-h-[30rem] space-y-2 overflow-y-auto pr-2">
            {lobby.members.map((name, i) => { const id = lobby.memberIds[i], ok = lobby.depositPaidIds.includes(id); return (
              <li key={id} className={`flex items-center gap-3 rounded-full border-2 border-brand px-5 py-1.5 ${id === me.id ? 'bg-hilite' : 'bg-mist/70'}`}>
                <span className="w-8">{i + 1}.</span><Avatar /><span className="flex-1">{name}{id === me.id && ' (you)'}</span>
                {id === lobby.creatorId && <span className="pill">Creator</span>}
                <span className={ok ? 'font-semibold text-emerald-800' : 'opacity-70'}>{ok ? 'Paid ✔' : 'Not paid yet'}</span></li>); })}
          </ul>
        </div>
      </div>
      {dlg === 'audit' && <AuditModal lobbyId={lobby.id} onClose={() => setDlg(null)} />}
      {dlg === 'pay' && <DepositModal lobby={lobby} onClose={() => { setDlg(null); reload(); }} onPaid={(l) => { if (l) { setLobby(l); showNotice('Payment successful! Your deposit has been received.', true); } setDlg(null); reload(); }} />}    </div>
  );
}

// ---------- the finished recap (shown over the lobby once the last payout date has passed) ----------
function Recap({ lobby, me, onGone }) {
  const nav = useNavigate();
  const mine = lobby.me;
  const long = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const leave = async () => { onGone(); try { await api(`/lobbies/${lobby.id}/leave`, { method: 'POST' }); } catch { } nav('/home'); };
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-auto bg-ink/60 p-4">
      <section role="dialog" aria-label="Paluwagan finished" style={bannerStyle(lobby)} className="grid h-[34rem] w-[72rem] max-w-none shrink-0 grid-cols-[1fr_1.1fr] gap-8 overflow-hidden rounded-[3rem] border-2 border-brand p-8 text-white">
        <div className="flex min-h-0 flex-col">
          <p className="flex items-center gap-3 text-lg"><Avatar size="h-12 w-12" src={lobby.creatorPicture} /><span className="truncate">{lobby.creator}</span><span className="ml-auto shrink-0 text-base">Room ID #{lobby.id}</span></p>
          <h2 className="my-3 line-clamp-2 break-words font-head text-6xl leading-tight">{lobby.name}</h2>
          <p className="font-hand text-xl">{lobby.frequency.toUpperCase()} &nbsp;·&nbsp; Payment: {peso(lobby.payment)} &nbsp;·&nbsp; Payout: {peso(lobby.payout)}</p>
          <p className="mt-4 line-clamp-4 text-lg">{lobby.description}</p>
          {mine && <p className="mt-auto text-3xl">YOU - #{mine.position}<br /><span className="text-2xl">Payout Date: {long(mine.payoutDate)}</span></p>}
          <p className="mt-6 font-bold tracking-wide text-white/70">DEPOSIT WILL BE REFUNDED SHORTLY.</p>
        </div>
        <div className="flex min-h-0 flex-col">
          <h3 className="shrink-0 rounded-full bg-gray-500/60 py-1 text-center font-display text-3xl text-white">ORDER OF PAYOUT</h3>
          <ul className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-2 text-deep">
            {lobby.order.map((o) => (<li key={o.position} className={`flex items-center gap-3 rounded-full border-2 border-white/70 px-5 py-1.5 ${o.userId === me.id ? 'bg-white' : 'bg-white/45'}`}>
              <span className="w-8">{o.position}.</span><Avatar size="h-8 w-8" src={o.picture} /><span className="flex-1 truncate">{o.name}</span><span className="shrink-0 text-sm">Payout Date: {us(o.payoutDate)}</span></li>))}
          </ul>
          <div className="mt-4 grid shrink-0 grid-cols-2 gap-3">
            <button onClick={() => downloadLobbyReport(lobby)} className="rounded-full bg-gray-500/70 py-3 font-semibold hover:bg-gray-500/90">DOWNLOAD REPORTS</button>
            <button onClick={leave} className="rounded-full bg-red-700 py-3 font-semibold hover:bg-red-800">Leave Now</button>
          </div>
        </div>
      </section>
    </div>
  );
}

// ---------- after the match starts: progress ring, who to pay, order of payout ----------
function Active({ lobby, me, setLobby, recap, onGone, reload }){
  const [dlg, setDlg] = useState(null);           // audit | pay
  const [err, setErr] = useState('');
    const [payRound, setPayRound] = useState(0);        // which turn the Pay window is for: the current one, or an overdue one
  const [swaps, setSwaps] = useState([]), [swapMsg, setSwapMsg] = useState('');
    const [link, setLink] = useState(''), [payErr, setPayErr] = useState('');

  const finished = lobby.status === 'finished';
  const n = lobby.members.length, owed = n - 1;
  const mineRow = lobby.order.find((o) => o.userId === me.id);
  const myTurn = !finished && lobby.receiverId === me.id;
  const receiver = lobby.order[lobby.round];
  const iPaid = lobby.paidIds.includes(me.id);
  const nameOf = (id) => lobby.members[lobby.memberIds.indexOf(id)];
  const pct = (v) => `${Math.round(v * 100)}%`;
  const payTo = lobby.order[payRound], payLate = lobby.late.find((x) => x.userId === me.id && x.round === payRound);
  const paidThat = lobby.contribs.some(([r, p]) => r === payRound && p === me.id);
  useEffect(() => {      // a fresh personal QR link every time the Pay window opens
    if (dlg !== 'pay') { setLink(''); setPayErr(''); return; }
    api(`/lobbies/${lobby.id}/pay-link`, { method: 'POST', body: { round: payRound } }).then((d) => setLink(d.token)).catch((e) => setPayErr(e.message));
  }, [dlg, lobby.id, payRound]);
  // while the QR is open: refresh often, and close with a success prompt as soon as the payment shows up
  useEffect(() => { if (dlg !== 'pay') return undefined; const t = setInterval(reload, 3000); return () => clearInterval(t); }, [dlg, reload]);
  useEffect(() => { if (dlg === 'pay' && paidThat) { setDlg(null); showNotice('Payment successful!', true); } }, [paidThat, dlg]);
  // swapping payout turns
  const loadSwaps = useCallback(() => api(`/lobbies/${lobby.id}/swaps`).then(setSwaps).catch(() => {}), [lobby.id]);
  useEffect(() => { if (finished) return undefined; loadSwaps(); const t = setInterval(loadSwaps, 8000); return () => clearInterval(t); }, [loadSwaps, finished]);
  const myIdx = lobby.memberIds.indexOf(me.id);
  const canSwap = !finished && myIdx > lobby.round;
  const swapCandidates = lobby.memberIds.map((id, i) => ({ id, i, name: lobby.members[i] })).filter((m) => m.i > lobby.round && m.id !== me.id);
  const incoming = swaps.filter((x) => x.toId === me.id), outgoing = swaps.find((x) => x.fromId === me.id);
  const swapAct = async (path, body) => { try { await api(path, { method: 'POST', body }); setSwapMsg(''); await loadSwaps(); await reload(); } catch (e) { setSwapMsg(e.message); } };
  return (
    <div className="space-y-6">
      <Banner lobby={lobby} onAudit={() => setDlg('audit')} />
      <div className="grid gap-6 md:grid-cols-[22rem_1fr]">
        <div>
          <div className="rounded-2xl border-2 border-brand bg-mist/70 py-1 text-center font-display text-3xl">{myTurn ? 'YOUR TURN NOW' : `YOU - #${mineRow?.position}`}</div>
          <div className="mt-4 flex min-h-[20rem] flex-col items-center rounded-[2rem] border-2 border-brand bg-brand/20 p-6 text-center">
            {myTurn ? (<>
              <ProgressRing value={owed ? lobby.paid / owed : 0} color={VIOLET}>
                <span className="text-3xl font-bold" style={{ color: VIOLET }}>{String(lobby.paid).padStart(2, '0')}<span className="text-xl"> / {owed}</span></span></ProgressRing>
              <p className="mt-3 text-xl font-semibold">Members who paid you</p>
              <ul className="my-2 max-h-24 w-full space-y-0.5 overflow-y-auto text-sm">{lobby.paidIds.length ? lobby.paidIds.map((id) => <li key={id}>✔ {nameOf(id)}</li>) : <li className="opacity-70">Nobody has paid yet.</li>}</ul>
              <p className="mt-auto text-xl">Payment: {peso(lobby.paid * lobby.payment)} / {peso(lobby.payout)}</p></>)
              : (<>
                <ProgressRing value={finished ? 1 : lobby.completed / n} color={ringColor(lobby)}>
                  <span className="text-3xl font-bold" style={{ color: ringColor(lobby) }}>{pct(finished ? 1 : lobby.completed / n)}</span></ProgressRing>
                <p className="mt-3 text-xl font-semibold">Paluwagan Progress</p>
                <p className="mt-1 text-sm opacity-80">{finished ? 'All turns are done.' : `Turn ${lobby.round + 1} of ${n}: ${receiver?.name} receives on ${us(receiver?.payoutDate)}`}</p></>)}
          </div>
          {!myTurn && !finished && (
            <button onClick={() => { setPayRound(lobby.round); setDlg('pay'); }} disabled={iPaid}
              className="mt-4 w-full rounded-[1.5rem] border-2 border-brand bg-mist/70 py-3 font-display text-2xl text-deep hover:bg-white disabled:cursor-default disabled:opacity-70">
              {iPaid ? 'Paid for this turn ✔' : 'Click to pay the turnee'}</button>)}
                        {lobby.late.some((x) => x.userId === me.id) && (
            <div className="mt-4 rounded-[1.5rem] border-2 border-red-700/60 bg-red-100/70 p-4 text-sm text-red-900">
              <p className="font-display text-xl">Overdue payments</p>
              <ul className="mt-2 space-y-2">{lobby.late.filter((x) => x.userId === me.id).map((x) => (
                <li key={x.round} className="flex items-center justify-between gap-2"><span>Turn #{x.round + 1} to {x.to}: {peso(lobby.payment)} + <b>{peso(x.fee)}</b> late fee ({x.days} day{x.days === 1 ? '' : 's'} late)</span>
                  <button onClick={() => { setPayRound(x.round); setDlg('pay'); }} className="shrink-0 rounded-full bg-red-700 px-3 py-1 text-white">Pay</button></li>))}</ul>
              <p className="mt-2 text-xs opacity-80">Late fee: {lobby.lateFeePercent}% of the payment for each day late (up to 50%).</p></div>)}
          {myTurn && lobby.late.some((x) => x.toId === me.id) && (
            <div className="mt-4 rounded-[1.5rem] border-2 border-brand bg-mist/70 p-4 text-sm">
              <p className="font-display text-xl">Late payers</p>
              <ul className="mt-1">{lobby.late.filter((x) => x.toId === me.id).map((x) => <li key={x.userId + x.round}>{x.name}: {x.days} day{x.days === 1 ? '' : 's'} late (turn #{x.round + 1})</li>)}</ul></div>)}
          {canSwap && (
            <div className="mt-4 rounded-[1.5rem] border-2 border-brand bg-mist/70 p-4 text-sm">
              <p className="font-display text-xl">Swap turn</p>
              {incoming.map((x) => (
                <div key={x.id} className="mt-2 rounded-xl bg-white/70 p-2"><p><b>{x.from}</b> (turn #{x.fromTurn}) wants to swap with your turn #{x.toTurn}.</p>
                  <div className="mt-1 flex gap-2"><button onClick={() => swapAct(`/swaps/${x.id}/respond`, { action: 'accept' })} className="rounded-full bg-brand px-3 py-1 text-white">Accept</button>
                    <button onClick={() => swapAct(`/swaps/${x.id}/respond`, { action: 'decline' })} className="rounded-full border-2 border-brand px-3 py-1">Decline</button></div></div>))}
              {outgoing
                ? <p className="mt-2">Waiting for <b>{outgoing.to}</b> to answer your swap request. <button onClick={() => swapAct(`/swaps/${outgoing.id}/respond`, { action: 'cancel' })} className="underline">Cancel</button></p>
                : <button onClick={() => setDlg('swap')} disabled={!swapCandidates.length} className="mt-2 rounded-full border-2 border-brand px-4 py-1 hover:bg-white disabled:opacity-50">Ask to swap turns</button>}
              {swapMsg && <p role="alert" className="mt-2 text-red-700">{swapMsg}</p>}</div>)}
          {err && <p role="alert" className="mt-3 text-red-700">{err}</p>}
        </div>
        <div>
          <h2 className="rounded-2xl bg-deep/80 py-2 text-center font-display text-3xl text-white">ORDER OF PAYOUT</h2>
          <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-2">
            {lobby.order.map((o, i) => (
              <li key={o.position} className={`flex items-center gap-3 rounded-full border-2 border-brand px-5 py-1.5 ${!finished && i === lobby.round ? 'bg-hilite' : 'bg-mist/70'} ${i < lobby.completed ? 'opacity-60' : ''}`}>
                <span className="w-8">{o.position}.</span><Avatar />
                <span className={`flex-1 ${o.userId === me.id ? 'font-bold' : ''}`}>{o.name}{o.userId === me.id && ' (you)'}</span>
                {!finished && i === lobby.round && <span className="pill">NOW</span>}
                <span>Payout Date: {us(o.payoutDate)}</span></li>))}
          </ul>
          <details className="mt-4 rounded-2xl bg-gray-400/60 px-5 py-2 text-white"><summary className="cursor-pointer text-center font-display text-2xl">Completed turns ({lobby.completed})</summary>
            {lobby.completed === 0 ? <p className="py-2 text-center text-sm">No turns completed yet.</p>
              : <ul className="space-y-1 py-2 text-sm">{lobby.order.slice(0, lobby.completed).map((o) => <li key={o.position} className="flex justify-between gap-3"><span>{o.position}. {o.name}</span><span>{us(o.payoutDate)} · {o.paid}/{owed} paid</span></li>)}</ul>}
          </details>
        </div>
      </div>

      {dlg === 'audit' && <AuditModal lobbyId={lobby.id} onClose={() => setDlg(null)} />}
                      {dlg === 'pay' && payTo && (
        <Shell title={`Pay ${payTo.name}`} onClose={() => setDlg(null)}>
          <div className="flex flex-col items-center gap-3 text-center">
            {link
              ? <Qr value={`${window.location.origin}${import.meta.env.BASE_URL}pay?t=${link}`} size={220} />
              : <div className="flex h-[236px] w-[236px] items-center justify-center bg-black/5 p-4 text-sm">{payErr || 'Preparing…'}</div>}
            <p className="text-2xl font-semibold">Turn #{payRound + 1} · {peso(lobby.payment)}</p>
            {payLate && <p className="text-sm font-semibold text-red-700">+ {peso(payLate.fee)} late fee ({payLate.days} day{payLate.days === 1 ? '' : 's'} late). Total {peso(lobby.payment + payLate.fee)}</p>}
            <p className="text-sm">Scan this QR with your phone and press “Yes”. No login needed. It will show here automatically.</p>
            {link && <a href={`${import.meta.env.BASE_URL}pay?t=${link}`} target="_blank" rel="noreferrer" className="text-sm underline">Or open it on this device</a>}</div>
          <div className="mt-6 flex justify-end gap-3"><button onClick={() => setDlg(null)} className="rounded-full border-2 border-brand px-6 py-2">Close</button></div>
        </Shell>)}
      {dlg === 'swap' && (
        <Shell title="Swap turns" onClose={() => setDlg(null)}>
          <p className="text-sm">You are turn #{myIdx + 1}. Pick a member to swap payout dates with. They have to accept, and only turns that have not started yet can be swapped.</p>
          <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">{swapCandidates.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 rounded-full border-2 border-brand px-4 py-1.5"><span>#{m.i + 1} {m.name}</span>
              <button onClick={async () => { await swapAct(`/lobbies/${lobby.id}/swaps`, { toUserId: m.id }); setDlg(null); }} className="rounded-full bg-brand px-4 py-1 text-white">Ask</button></li>))}</ul>
          <div className="mt-5 text-right"><button onClick={() => setDlg(null)} className="rounded-full border-2 border-brand px-6 py-2">Close</button></div>
        </Shell>)}
      {recap && finished && <Recap lobby={lobby} me={me} onGone={onGone} />}
    </div>
  );
}

export default function CurrentLobby() {
  const { profile: me } = useAuth();
  const [lobby, setLobby] = useState(undefined);   // undefined = loading, null = none
  const [recap, setRecap] = useState(false);       // true when `lobby` is a finished one being shown as the recap
  const had = useRef(false);
  const load = useCallback(async () => {
    try {
      const [mine] = await api('/lobbies/mine');
      if (mine) { had.current = true; setRecap(false); setLobby(mine); return; }
      const r = await api('/lobbies/recap');
      if (had.current && !r) showNotice('This lobby was deleted by its creator.');
      had.current = false; notifyLobbyChanged();
      setRecap(!!r); setLobby(r);
    } catch { /* keep what's on screen; the next refresh tries again */ }
  }, []);
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 8000); return () => clearInterval(t); }, [load]);
  const onGone = () => { had.current = false; notifyLobbyChanged(); };     // we left / deleted / closed it ourselves: no "deleted" notice
  if (lobby === undefined) return <p>Loading…</p>;
  if (!lobby) return <p className="mt-20 text-center text-2xl">You haven't joined a lobby yet. <Link to="/home#lobbies" className="underline">Find one to join</Link>.</p>;
  if (lobby.depositing) return <Deposit lobby={lobby} me={me} setLobby={setLobby} reload={load} />;
  return lobby.started || lobby.status === 'finished'
    ? <Active lobby={lobby} me={me} setLobby={setLobby} recap={recap} onGone={onGone} reload={load} />
    : <Waiting lobby={lobby} me={me} setLobby={setLobby} onGone={onGone} reload={load} />;
}
