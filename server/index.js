import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
// ---- simulation clock (demo only): shifts "now" on the server by a number of days ----
let simOffset = (+process.env.SIM_DAYS || 0) * 864e5;
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length === 0) super(RealDate.now() + simOffset); else super(...a); }
  static now() { return RealDate.now() + simOffset; }
};

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) { console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server/.env'); process.exit(1); }
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173/TurnSavings';

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '5mb' }));

// ---------- helpers ----------
const httpErr = (status, message) => Object.assign(new Error(message), { status });
const must = ({ data, error }) => { if (error) throw httpErr(500, error.message); return data; };
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch((e) => res.status(e.status || 500).json({ error: e.message }));
const nameOf = (p) => (p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.email || '' : '');
const FREQ = { Weekly: 7, 'Bi-weekly': 14, Monthly: 30 };
const LATE_PCT = +process.env.LATE_FEE_PERCENT || 5;     // late fee = this % of the payment for every day a turn payment is overdue (capped at 50%)
const lateFee = (payment, days) => Math.min(Math.ceil((payment * LATE_PCT / 100) * days), Math.ceil(payment / 2));
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const fmt = (d) => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const validDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d));
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };   // Fisher-Yates, crypto-grade randomness
const audit = async (req, action, targetType, targetId, details = null) => {
  try {
    const { error } = await db.from('audit_logs').insert({ actor_id: req.user.id, actor_email: req.user.email, action, target_type: targetType, target_id: String(targetId ?? ''), details });
    if (error) console.error('audit failed:', error.message);
  } catch (e) { console.error('audit failed:', e.message); }
};
// ---------- auth (Supabase JWT from the browser) ----------
const auth = wrap(async (req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) throw httpErr(401, 'Please log in.');
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw httpErr(401, 'Your session expired. Please log in again.');
  if (!data.user.email_confirmed_at) throw httpErr(403, 'Please verify your email first.');
  const p = must(await db.from('profiles').select('*').eq('id', data.user.id).maybeSingle());
  if (!p) throw httpErr(403, 'Account profile not found.');
  if (p.disabled) throw httpErr(403, 'This account has been disabled. Contact an administrator.');
  req.user = { ...p, name: nameOf(p) };
  await sweep();
  next();
});
const adminOnly = (req, res, next) => (req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only.' }));
const authMw = (req, res, next) => auth(req, res, next);
const admin = (handler) => [authMw, adminOnly, wrap(handler)];

// ---------- lobby shaping ----------
const DEPOSIT_HOURS = +process.env.DEPOSIT_HOURS || 24;   // how long members have to pay their deposit after the creator presses Start
const SELECT = '*, creator:profiles!creator_id(first_name,last_name,avatar_url), lobby_members(joined_at,user_id,position,dismissed,deposit_paid,profile:profiles(first_name,last_name,email)), contributions(round,payer_id,late_fee)';
// A lobby is in one of three phases: waiting room (started = false), running (started, status 'open'), finished (status 'finished').
// Before the start there is no payout order yet: it is randomized (creator included) by POST /lobbies/:id/start.
const shape = (l) => {
  const started = !!l.started_at, finished = l.status === 'finished';
  const ms = [...(l.lobby_members || [])];
  const ranked = (started || finished) && ms.length > 0 && ms.every((m) => m.position != null);
  ms.sort(ranked ? (a, b) => a.position - b.position : (a, b) => new Date(a.joined_at) - new Date(b.joined_at));
  const members = ms.map((m) => nameOf(m.profile)), n = ms.length;
  const step = (FREQ[l.frequency] || 30) * 864e5, start = new Date(l.start_date).getTime();
  // the turn being collected right now: a payout date stays "current" for one extra day, then the next turn begins
  const round = n ? Math.min(Math.max(0, Math.ceil((Date.now() - 864e5 - start) / step)), n - 1) : 0;
  const depositing = !started && !finished && !!l.deposit_deadline;      // the creator pressed Start: deposits are being collected
  const contribs = l.contributions || [];
  const paidIds = contribs.filter((c) => c.round === round).map((c) => c.payer_id);
    const DAY = 864e5, late = [];      // overdue payments: a turn's payment is due by the end of its payout date
  if (started && !finished) for (let r = 0; r < n && r <= round; r++) {
    const dueEnd = start + r * step + DAY;
    if (Date.now() <= dueEnd) continue;
    const days = Math.max(1, Math.ceil((Date.now() - dueEnd) / DAY));
    ms.forEach((m, i) => { if (i !== r && !contribs.some((c) => c.round === r && c.payer_id === m.user_id)) late.push({ round: r, userId: m.user_id, name: members[i], to: members[r], toId: ms[r].user_id, days, fee: lateFee(l.payment, days) }); });
  }
  const order = started || finished ? ms.map((m, i) => ({ position: i + 1, name: members[i], userId: m.user_id, payoutDate: iso(start + i * step),
    paid: contribs.filter((c) => c.round === i).length })) : [];
  return { id: l.id, name: l.name, creator: nameOf(l.creator) || 'Admin', creatorId: l.creator_id, creatorPicture: l.creator?.avatar_url || null, payment: l.payment, frequency: l.frequency,
    max: l.max, isPublic: l.is_public, description: l.description, background: l.background, image: l.image, accent: l.accent, startDate: l.start_date,
    status: l.status, locked: !!l.locked, depositing, depositDeadline: depositing ? l.deposit_deadline : null, depositHours: DEPOSIT_HOURS,
    depositPaidIds: ms.filter((m) => m.deposit_paid).map((m) => m.user_id), started, startedAt: l.started_at, finishedAt: l.finished_at, createdAt: Date.parse(l.created_at),
    members, memberIds: ms.map((m) => m.user_id), payout: l.payment * Math.max(0, n - 1), nextPayment: iso(start + (started ? round : 0) * step), order,
    late, lateFeePercent: LATE_PCT, round, completed: finished ? n : started ? round : 0, paid: started ? paidIds.length : 0, paidIds: started ? paidIds : [],
        receiverId: started ? order[round]?.userId || null : null, contribs: contribs.map((c) => [c.round, c.payer_id]) };
};
const getLobby = async (id) => { const l = must(await db.from('lobbies').select(SELECT).eq('id', id).maybeSingle()); return l ? shape(l) : null; };
const lobbiesByIds = async (ids, status) => {
  if (!ids.length) return [];
  let q = db.from('lobbies').select(SELECT).in('id', ids); if (status) q = q.eq('status', status);
  return must(await q.order('created_at', { ascending: false })).map(shape);
};
const myLobbyIds = async (uid) => must(await db.from('lobby_members').select('lobby_id').eq('user_id', uid)).map((r) => r.lobby_id);
const manage = async (req) => {      // the room creator (or an admin) may manage the room
  const l = await getLobby(req.params.id);
  if (!l) throw httpErr(404, 'Lobby not found.');
  if (req.user.role !== 'admin' && l.creatorId !== req.user.id) throw httpErr(403, 'Only the room creator can do that.');
  return l;
};
const beforeStart = (l, what) => {
  if (l.status !== 'open') throw httpErr(409, 'This lobby is already finished.');
  if (l.started) throw httpErr(409, `The match has already started, so you can't ${what} anymore.`);
  if (l.depositing) throw httpErr(409, `The match is about to start (deposits are being collected), so you can't ${what} anymore.`);
};
// Moves a lobby from the deposit stage into the running match: randomizes the order (creator included) and locks it for good.
const beginMatch = async (id, startDate, memberIds) => {
  const patch = { started_at: new Date().toISOString(), locked: true, deposit_deadline: null };
  if (Date.parse(startDate) < Date.parse(iso(Date.now()))) patch.start_date = iso(Date.now());   // the first payment can't be dated before the match starts
  const claimed = must(await db.from('lobbies').update(patch).eq('id', id).is('started_at', null).select('id'));   // only one request can win this
  if (!claimed.length) return false;
  try { must(await db.from('lobby_members').upsert(shuffle(memberIds).map((user_id, i) => ({ lobby_id: id, user_id, position: i + 1 })), { onConflict: 'lobby_id,user_id' })); }
  catch (e) { await db.from('lobbies').update({ started_at: null, deposit_deadline: new Date().toISOString() }).eq('id', id); throw e; }   // roll back; the next sweep retries
  return true;
};
const sysAudit = (rows) => db.from('audit_logs').insert(rows.map(([id, action, details]) => ({ actor_id: null, actor_email: 'system', action, target_type: 'lobby', target_id: id, details })));
// Runs whenever a deposit is paid and when a deposit deadline passes.
//  - everybody paid            -> the match begins
//  - deadline passed           -> members who didn't pay are removed, then the match begins (if the creator and at least 2 members paid)
//  - otherwise (creator unpaid, or fewer than 2 paid) -> back to the waiting room, nobody removed, paid deposits are marked for refund
const settleDeposits = async (id) => {
  const l = await getLobby(id);
  if (!l || !l.depositing) return l;
  const unpaid = l.memberIds.filter((u) => !l.depositPaidIds.includes(u));
  if (unpaid.length && Date.now() < Date.parse(l.depositDeadline)) return l;
  const paid = l.depositPaidIds, creatorIn = l.memberIds.includes(l.creatorId);
  if ((creatorIn && !paid.includes(l.creatorId)) || paid.length < 2) {
    must(await db.from('lobbies').update({ deposit_deadline: null, locked: false }).eq('id', id));
    must(await db.from('lobby_members').update({ deposit_paid: false }).eq('lobby_id', id));
    await sysAudit([[id, 'lobby.deposit_cancelled', { members: paid.length, refund: paid.length ? 'pending' : undefined }]]);
    return getLobby(id);
  }
  if (unpaid.length) {
    must(await db.from('lobby_members').delete().eq('lobby_id', id).in('user_id', unpaid));
    await sysAudit(unpaid.map((u) => [id, 'lobby.deposit_removed', { name: l.members[l.memberIds.indexOf(u)] }]));
  }
  if (await beginMatch(id, l.startDate, paid)) await sysAudit([[id, 'lobby.start', { members: paid.length }]]);
  return getLobby(id);
};
// Finishes every running lobby whose last payout date has passed, and settles deposit stages whose deadline passed (checked at most once a minute).
let lastSweep = 0;
const sweep = async () => {
  if (Date.now() - lastSweep < 6e4) return;
  lastSweep = Date.now();
  try {
    const due = must(await db.from('lobbies').select('id').eq('status', 'open').is('started_at', null).not('deposit_deadline', 'is', null).lte('deposit_deadline', new Date().toISOString()));
    for (const d of due) await settleDeposits(d.id);
    const rows = must(await db.from('lobbies').select('id,frequency,start_date,lobby_members(user_id)').eq('status', 'open').not('started_at', 'is', null));
    const cutoff = Date.now() - 864e5;
    const done = rows.filter((l) => cutoff > new Date(l.start_date).getTime() + Math.max(0, l.lobby_members.length - 1) * (FREQ[l.frequency] || 30) * 864e5).map((l) => l.id);
    if (!done.length) return;
    must(await db.from('lobbies').update({ status: 'finished', finished_at: new Date().toISOString() }).in('id', done));
    await sysAudit(done.map((id) => [id, 'lobby.finish', { auto: true }]));
  } catch (e) { console.error('sweep failed:', e.message); }
};
const inOpenLobby = async (uid) => (await lobbiesByIds(await myLobbyIds(uid), 'open')).length > 0;
const applyFilters = (q, { q: text = '', frequency, min, max }) => {
  const t = String(text).replace(/[^\w #-]/g, '').replace('#', '').trim();
  if (t) q = q.or(`name.ilike.%${t}%,id.ilike.%${t}%`);
  if (frequency) q = q.eq('frequency', frequency);
  if (min) q = q.gte('payment', +min);
  if (max) q = q.lte('payment', +max);
  return q;
};
const cleanLook = (b) => ({
  background: typeof b.background === 'string' && b.background.startsWith('linear-gradient(') ? b.background : null,
  image: typeof b.image === 'string' && b.image.startsWith('data:image/') && b.image.length < 3e6 ? b.image : null,
  accent: /^(#[0-9a-fA-F]{6}|hsl\(\d{1,3} \d{1,3}% \d{1,3}%\))$/.test(b.accent || '') ? b.accent : null });
const age = (d) => (d ? Math.floor((Date.now() - new Date(d)) / 31557600000) : null);
const logPatch = (p) => ({ ...p, image: p.image ? '[picture]' : p.image });
// Validates a lobby edit. Creators may edit before the match starts; admins may also change the status.
const buildPatch = (b, l, { admin }) => {
  const patch = {};
  
  if (b.name !== undefined) { if (!String(b.name).trim() || String(b.name).length > 24) throw httpErr(400, 'Name must be 1-24 characters.'); patch.name = String(b.name).trim(); }
  if (b.payment !== undefined && +b.payment !== l.payment) {
    if (!(+b.payment >= 20)) throw httpErr(400, 'Payment must be at least 20.');
    patch.payment = Math.round(+b.payment);
  }
  if (b.max !== undefined) { if (!(+b.max >= Math.max(2, l.members.length) && +b.max <= 100)) throw httpErr(400, 'Max members cannot be below the current member count.'); patch.max = Math.round(+b.max); }
  if (b.frequency !== undefined) { if (!FREQ[b.frequency]) throw httpErr(400, 'Invalid frequency.'); patch.frequency = b.frequency; }
  if (b.startDate !== undefined) { if (!validDate(b.startDate)) throw httpErr(400, 'Invalid start date.'); patch.start_date = b.startDate; }
  if (b.isPublic !== undefined) patch.is_public = !!b.isPublic;
  if (b.description !== undefined) patch.description = String(b.description).slice(0, 500);
    if (b.look !== undefined) Object.assign(patch, cleanLook(b.look));   // background / picture / accent, validated the same way as on create
  if (admin && b.status !== undefined) {
    if (!['open', 'finished'].includes(b.status)) throw httpErr(400, 'Invalid status.');
    patch.status = b.status; patch.finished_at = b.status === 'finished' ? new Date().toISOString() : null;
  }
  if (!Object.keys(patch).length) throw httpErr(400, 'Nothing to update.');
  return patch;
};

// ---------- me ----------
const meShape = (p) => ({ id: p.id, email: p.email, name: nameOf(p), firstName: p.first_name, lastName: p.last_name, role: p.role, gender: p.gender, birthdate: p.birthdate,
  age: age(p.birthdate), address: [p.address, p.city].filter(Boolean).join(', '), street: p.address, city: p.city, phone: p.phone, avatarUrl: p.avatar_url });
app.get('/api/me', authMw, wrap(async (req, res) => res.json(meShape(req.user))));
// edit your own profile (also used to save the picture chosen on the sign-up page)
app.patch('/api/me', authMw, wrap(async (req, res) => {
  const b = req.body || {}, patch = {};
  const text = (k, col, max) => { if (b[k] !== undefined) patch[col] = String(b[k] ?? '').trim().slice(0, max) || null; };
  text('firstName', 'first_name', 50); text('lastName', 'last_name', 50); text('gender', 'gender', 20); text('address', 'address', 200); text('city', 'city', 80); text('phone', 'phone', 30);
  if (b.firstName !== undefined && !patch.first_name) throw httpErr(400, 'First name is required.');
  if (b.lastName !== undefined && !patch.last_name) throw httpErr(400, 'Last name is required.');
  if (b.birthdate !== undefined) { if (b.birthdate && !validDate(b.birthdate)) throw httpErr(400, 'Invalid birthdate.'); patch.birthdate = b.birthdate || null; }
  if (b.avatarUrl !== undefined) {
    if (b.avatarUrl && !(typeof b.avatarUrl === 'string' && b.avatarUrl.startsWith('data:image/') && b.avatarUrl.length < 7e5)) throw httpErr(400, 'That picture is invalid or too large.');
    patch.avatar_url = b.avatarUrl || null;
  }
  if (!Object.keys(patch).length) throw httpErr(400, 'Nothing to update.');
  const { data, error } = await db.from('profiles').update(patch).eq('id', req.user.id).select('*').maybeSingle();
  if (error) throw httpErr(500, error.message);
  res.json(meShape(data));
}));
// public: lets the login page say "Incorrect password" (account exists) or "Invalid email" (no such account)
app.get('/api/auth/email-exists', wrap(async (req, res) => {
  const email = String(req.query.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.json({ exists: false });
  const p = must(await db.from('profiles').select('id').eq('email', email).maybeSingle());
  res.json({ exists: !!p });
}));

// It only works while that account is still unverified, so nobody can change the picture of an existing account.
app.post('/api/auth/signup-avatar', wrap(async (req, res) => {
  const { userId, avatarUrl: pic } = req.body || {};
  if (!/^[0-9a-f-]{36}$/i.test(String(userId || ''))) throw httpErr(400, 'Invalid account.');
  if (typeof pic !== 'string' || !pic.startsWith('data:image/') || pic.length >= 7e5) throw httpErr(400, 'That picture is invalid or too large.');
  const p = must(await db.from('profiles').select('id').eq('id', userId).maybeSingle());
  if (!p) return res.json({ ok: false, reason: 'no-profile' });
  const { data } = await db.auth.admin.getUserById(p.id);
  if (!data?.user || data.user.email_confirmed_at) return res.json({ ok: false, reason: 'already-verified' });
  must(await db.from('profiles').update({ avatar_url: pic }).eq('id', p.id));
  res.json({ ok: true });
}));
// ---------- lobbies ----------
app.get('/api/lobbies', wrap(async (req, res) => {
  await sweep();
  const rows = must(await applyFilters(db.from('lobbies').select(SELECT).eq('is_public', true).eq('status', 'open').is('started_at', null), req.query).order('created_at', { ascending: false }));
    const code = String(req.query.q || '').replace('#', '').trim().toUpperCase();
  if (/^[0-9A-F]{4}$/.test(code) && !rows.some((r) => r.id === code)) {
    const { data: priv } = await db.from('lobbies').select(SELECT).eq('id', code).eq('is_public', false).eq('status', 'open').is('started_at', null).maybeSingle();
    if (priv) rows.unshift(priv);
  }
  res.json(rows.map(shape));
}));
app.get('/api/lobbies/mine', authMw, wrap(async (req, res) => {
  let rows = await lobbiesByIds(await myLobbyIds(req.user.id), 'open');
  const overdue = rows.filter((l) => l.depositing && Date.now() >= Date.parse(l.depositDeadline));
  if (overdue.length) { for (const l of overdue) await settleDeposits(l.id); rows = await lobbiesByIds(await myLobbyIds(req.user.id), 'open'); }   // don't make people wait for the sweep
  res.json(rows);
}));
app.post('/api/lobbies', authMw, wrap(async (req, res) => {
  const b = req.body, isAdmin = req.user.role === 'admin';
  if (!isAdmin && await inOpenLobby(req.user.id)) throw httpErr(409, 'You are already in a lobby. Each account can be in one lobby at a time.');
  if (!b.name || !b.payment || !b.frequency || !b.max) throw httpErr(400, 'Lobby name, payment, frequency and max members are required.');
  if (!FREQ[b.frequency] || !(+b.payment >= 20) || !(+b.max >= 2 && +b.max <= 100) || String(b.name).length > 24) throw httpErr(400, 'Please check the lobby details.');
  if (!validDate(b.startDate) || Date.parse(b.startDate) < Date.now() - 2 * 864e5) throw httpErr(400, 'Choose a valid start date for the first payment.');
  let row = null;
  for (let i = 0; i < 5 && !row; i++) {
    const { data, error } = await db.from('lobbies').insert({ id: crypto.randomBytes(2).toString('hex').toUpperCase(), name: String(b.name).trim(), creator_id: req.user.id,
      payment: Math.round(+b.payment), frequency: b.frequency, max: Math.round(+b.max), is_public: !!b.isPublic, description: String(b.description || '').slice(0, 500),
      start_date: b.startDate, ...cleanLook(b) }).select('id').maybeSingle();
    if (!error) row = data; else if (error.code !== '23505') throw httpErr(500, error.message);   // 23505 = id collision, retry
  }
  if (!row) throw httpErr(500, 'Could not create the lobby. Try again.');
  if (!isAdmin) must(await db.from('lobby_members').insert({ lobby_id: row.id, user_id: req.user.id }));   // admins manage lobbies, they don't join them
  await audit(req, 'lobby.create', 'lobby', row.id, { name: b.name });
    res.status(201).json(await getLobby(row.id).catch(() => ({ id: row.id })));
}));

// ---------- HitPay (sandbox) ----------
const HITPAY_URL = process.env.HITPAY_API_URL || 'https://api.sandbox.hit-pay.com/v1';
const CURRENCY = process.env.HITPAY_CURRENCY || 'PHP';
const hp = async (path, { method = 'GET', form } = {}) => {
  if (!process.env.HITPAY_API_KEY) throw httpErr(503, 'HitPay is not configured. Add HITPAY_API_KEY (sandbox key) to server/.env');
  const r = await fetch(HITPAY_URL + path, { method, headers: { 'X-BUSINESS-API-KEY': process.env.HITPAY_API_KEY,
    'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: form && new URLSearchParams(form).toString() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw httpErr(502, j.message || 'HitPay request failed.');
  return j;
};
// Joining is free. The deposit is collected later, when the creator starts the match.
app.post('/api/lobbies/:id/join', authMw, wrap(async (req, res) => {
  if (req.user.role === 'admin') throw httpErr(403, "Admin accounts manage lobbies and can't join them.");
  const l = await getLobby(req.params.id);
  if (!l || l.status !== 'open') throw httpErr(404, 'Lobby not found.');
  if (l.memberIds.includes(req.user.id)) return res.json(l);
  if (l.started || l.depositing) throw httpErr(400, 'This match has already started.');
  if (l.locked) throw httpErr(400, 'This lobby is locked by its creator.');
  if (await inOpenLobby(req.user.id)) throw httpErr(400, "You're already in a lobby. Each account can be in one lobby at a time.");
  if (l.members.length >= l.max) throw httpErr(400, 'This lobby is full.');
  must(await db.from('lobby_members').upsert({ lobby_id: l.id, user_id: req.user.id }, { onConflict: 'lobby_id,user_id', ignoreDuplicates: true }));
  await audit(req, 'lobby.join', 'lobby', l.id);
  res.json(await getLobby(l.id));
}));
// Deposit payment (HitPay), only while the lobby is in its deposit stage.
app.post('/api/lobbies/:id/pay', authMw, wrap(async (req, res) => {
  const l = await getLobby(req.params.id);
  if (!l || !l.memberIds.includes(req.user.id)) throw httpErr(404, "You're not in this lobby.");
  if (l.depositPaidIds.includes(req.user.id)) return res.json({ status: 'paid' });
  if (!l.depositing) throw httpErr(400, 'Deposits are only collected after the creator starts the match.');
  if (Date.now() >= Date.parse(l.depositDeadline)) throw httpErr(400, 'The deposit deadline has passed.');
  const r = await hp('/payment-requests', { method: 'POST', form: { amount: l.payment.toFixed(2), currency: CURRENCY, name: req.user.name, email: req.user.email,
    purpose: `Deposit - ${l.name} (#${l.id})`, reference_number: `${l.id}-${req.user.id.slice(0, 8)}-${Date.now()}`,
    redirect_url: `${CLIENT_URL}/payment/result`, send_email: 'false', allow_repeated_payments: 'false' } });
  must(await db.from('payment_requests').insert({ id: r.id, user_id: req.user.id, lobby_id: l.id }));
  res.json({ sessionId: r.id, checkoutUrl: r.url });
}));
// ---------- no-login turn payment links (QR) ----------
// ---------- turn payments (with the late fee when a turn is overdue) ----------
const turnCheck = (l, uid, round) => {
  if (!l || !l.memberIds.includes(uid)) throw httpErr(404, "You're not in this lobby.");
  if (!l.started || l.status !== 'open') throw httpErr(400, 'Payments open once the match has started.');
  if (!Number.isInteger(round) || round < 0 || round > l.round) throw httpErr(400, 'That turn is not open for payment.');
  if (l.memberIds.indexOf(uid) === round) throw httpErr(400, 'That turn is yours to receive, so there is nothing to pay.');
  const late = l.late.find((x) => x.userId === uid && x.round === round);
  return { paid: l.contribs.some(([r, p]) => r === round && p === uid), fee: late?.fee || 0, days: late?.days || 0 };
};
const recordTurn = async (req, l, uid, round) => {
  const { paid, fee, days } = turnCheck(l, uid, round);
  if (paid) throw httpErr(409, 'Already paid for that turn.');
  must(await db.from('contributions').upsert({ lobby_id: l.id, round, payer_id: uid, late_fee: fee }, { onConflict: 'lobby_id,round,payer_id', ignoreDuplicates: true }));
  await audit(req, 'lobby.paid', 'lobby', l.id, { round: round + 1, to: l.order[round]?.name, ...(fee ? { fee, days } : {}) });
};
app.post('/api/lobbies/:id/paid', authMw, wrap(async (req, res) => {
  const l = await getLobby(req.params.id);
  await recordTurn(req, l, req.user.id, req.body.round === undefined ? l?.round : +req.body.round);
  res.json(await getLobby(l.id));
}));

// ---------- no-login turn payment links (QR) ----------
const PAY_SECRET = process.env.PAY_LINK_SECRET || crypto.createHash('sha256').update('pay-link:' + SUPABASE_SERVICE_ROLE_KEY).digest('hex');
const sigOf = (body) => crypto.createHmac('sha256', PAY_SECRET).update(body).digest('base64url');
const signPay = (lobbyId, round, uid) => { const body = `${lobbyId}.${round}.${uid}.${Date.now() + 30 * 6e4}`; return `${Buffer.from(body).toString('base64url')}.${sigOf(body)}`; };
const readPay = (token) => {
  const [b, sig] = String(token || '').split('.');
  if (!b || !sig) throw httpErr(400, 'This payment link is not valid.');
  const body = Buffer.from(b, 'base64url').toString();
  const want = Buffer.from(sigOf(body)), got = Buffer.from(sig);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) throw httpErr(400, 'This payment link is not valid.');
  const [lobbyId, round, uid, exp] = body.split('.');
  if (Date.now() > +exp) throw httpErr(410, 'This payment link has expired. Open a fresh QR from your lobby page.');
  return { lobbyId, round: +round, uid };
};
app.post('/api/lobbies/:id/pay-link', authMw, wrap(async (req, res) => {
  const l = await getLobby(req.params.id);
  const round = req.body.round === undefined ? l?.round : +req.body.round;
  if (turnCheck(l, req.user.id, round).paid) throw httpErr(400, 'You already paid that turn.');
  res.json({ token: signPay(l.id, round, req.user.id) });
}));
app.get('/api/pay-link', wrap(async (req, res) => {
  const { lobbyId, round, uid } = readPay(req.query.t);
  const l = await getLobby(lobbyId);
  const c = turnCheck(l, uid, round);
  res.json({ lobbyName: l.name, lobbyId: l.id, payment: l.payment, round, receiver: l.order[round]?.name, payer: l.members[l.memberIds.indexOf(uid)], alreadyPaid: c.paid, fee: c.fee, daysLate: c.days });
}));
app.post('/api/pay-link', wrap(async (req, res) => {
  const { lobbyId, round, uid } = readPay(req.body.t);
  const l = await getLobby(lobbyId);
  if (!turnCheck(l, uid, round).paid) {
    const profile = must(await db.from('profiles').select('id,email').eq('id', uid).maybeSingle());
    await recordTurn({ user: profile }, l, uid, round);
  }
  res.json({ ok: true });
}));

// ---------- swap payout turns ----------
// Two members can swap turns while the match runs, as long as both turns have not started yet. The other member must accept.
const swapCheck = (l, a, b) => {
  if (!l || !l.memberIds.includes(a) || !l.memberIds.includes(b)) throw httpErr(404, 'Both members must be in this lobby.');
  if (a === b) throw httpErr(400, 'Choose another member.');
  if (!l.started || l.status !== 'open') throw httpErr(400, 'Turns can be swapped only while the match is running.');
  if (l.memberIds.indexOf(a) <= l.round || l.memberIds.indexOf(b) <= l.round) throw httpErr(409, 'Only turns that have not started yet can be swapped.');
};
app.get('/api/lobbies/:id/swaps', authMw, wrap(async (req, res) => {
  const l = await getLobby(req.params.id);
  if (!l || !l.memberIds.includes(req.user.id)) throw httpErr(404, "You're not in this lobby.");
  const rows = must(await db.from('swap_requests').select('id,from_user,to_user').eq('lobby_id', l.id).eq('status', 'pending'));
  const nm = (u) => l.members[l.memberIds.indexOf(u)] || 'Former member', turn = (u) => l.memberIds.indexOf(u) + 1;
  res.json(rows.filter((r) => r.from_user === req.user.id || r.to_user === req.user.id)
    .map((r) => ({ id: r.id, fromId: r.from_user, toId: r.to_user, from: nm(r.from_user), to: nm(r.to_user), fromTurn: turn(r.from_user), toTurn: turn(r.to_user) })));
}));
app.post('/api/lobbies/:id/swaps', authMw, wrap(async (req, res) => {
  const l = await getLobby(req.params.id), to = String(req.body.toUserId || '');
  swapCheck(l, req.user.id, to);
  const open = must(await db.from('swap_requests').select('id').eq('lobby_id', l.id).eq('status', 'pending').eq('from_user', req.user.id));
  if (open.length) throw httpErr(409, 'You already have a swap request waiting. Cancel it first.');
  must(await db.from('swap_requests').insert({ lobby_id: l.id, from_user: req.user.id, to_user: to }));
  await audit(req, 'lobby.swap_request', 'lobby', l.id, { to: l.members[l.memberIds.indexOf(to)] });
  res.status(201).json({ ok: true });
}));
app.post('/api/swaps/:id/respond', authMw, wrap(async (req, res) => {
  const s = must(await db.from('swap_requests').select('*').eq('id', req.params.id).maybeSingle());
  if (!s || s.status !== 'pending') throw httpErr(404, 'This swap request is no longer open.');
  const action = req.body.action, now = new Date().toISOString();
  const close = async (status) => must(await db.from('swap_requests').update({ status, resolved_at: now }).eq('id', s.id).eq('status', 'pending').select('id'));
  if (action === 'cancel') {
    if (s.from_user !== req.user.id) throw httpErr(403, 'Only the member who asked can cancel.');
    await close('cancelled'); return res.json({ ok: true });
  }
  if (s.to_user !== req.user.id) throw httpErr(403, 'Only the member who was asked can answer.');
  const l = await getLobby(s.lobby_id);
  if (action === 'decline') { await close('declined'); await audit(req, 'lobby.swap_declined', 'lobby', s.lobby_id, { from: l?.members[l.memberIds.indexOf(s.from_user)] }); return res.json({ ok: true }); }
  if (action !== 'accept') throw httpErr(400, 'Unknown action.');
  swapCheck(l, s.from_user, s.to_user);
  if (!(await close('accepted')).length) throw httpErr(409, 'This swap request is no longer open.');
  const a = l.memberIds.indexOf(s.from_user) + 1, b = l.memberIds.indexOf(s.to_user) + 1;
  try { must(await db.from('lobby_members').upsert([{ lobby_id: l.id, user_id: s.from_user, position: b }, { lobby_id: l.id, user_id: s.to_user, position: a }], { onConflict: 'lobby_id,user_id' })); }
  catch (e) { await db.from('swap_requests').update({ status: 'pending', resolved_at: null }).eq('id', s.id); throw e; }
  await db.from('swap_requests').update({ status: 'cancelled', resolved_at: now }).eq('lobby_id', l.id).eq('status', 'pending').or(`from_user.in.(${s.from_user},${s.to_user}),to_user.in.(${s.from_user},${s.to_user})`);
  await audit(req, 'lobby.swap', 'lobby', l.id, { from: l.members[l.memberIds.indexOf(s.from_user)] });
  res.json({ ok: true });
}));

// The page polls this; the deposit is only recorded after HitPay reports the payment as completed.
app.post('/api/payments/:id/verify', authMw, wrap(async (req, res) => {
  const p = must(await db.from('payment_requests').select('*').eq('id', req.params.id).eq('user_id', req.user.id).maybeSingle());
  if (!p) throw httpErr(404, 'Payment session not found.');
  const r = await hp('/payment-requests/' + encodeURIComponent(p.id));
  const paid = r.status === 'completed' || r.payments?.some((x) => x.status === 'succeeded');
  if (!paid) return res.json({ status: 'pending' });
  await db.from('payment_requests').delete().eq('id', p.id);
  const l = await getLobby(p.lobby_id);
  if (!l || !l.depositing || !l.memberIds.includes(req.user.id)) {    // the window closed (or they were removed) while the payment was being made
    await audit(req, 'lobby.deposit_late', 'lobby', p.lobby_id, { payment: r.amount, refund: 'needed' });
    return res.json({ status: 'closed', message: 'The deposit window closed before your payment cleared. Your deposit will be refunded.' });
  }
  must(await db.from('lobby_members').update({ deposit_paid: true }).eq('lobby_id', l.id).eq('user_id', req.user.id));
  await audit(req, 'lobby.deposit', 'lobby', l.id, { payment: r.amount });
  res.json({ status: 'paid', lobby: await settleDeposits(l.id) });
}));

// ---------- history (finished lobbies the user was in) ----------
const detail = (l) => { const last = l.order.at(-1)?.payoutDate || l.startDate; return { ...l, endDate: fmt(last), startLabel: fmt(l.startDate) }; };
const mineIn = (d, uid) => {   // this user's row + how many turns they paid for
  const me = d.order.find((o) => o.userId === uid) || null;
  return me && { ...me, paidRounds: d.contribs.filter(([, id]) => id === uid).length, owedRounds: Math.max(0, d.members.length - 1) };
};
app.get('/api/history', authMw, wrap(async (req, res) => {
  const list = (await lobbiesByIds(await myLobbyIds(req.user.id), 'finished')).map(detail);
  res.json(list.map((d) => ({ id: d.id, name: d.name, creator: d.creator, payout: d.payout, started: d.startLabel, ended: d.endDate, isPublic: d.isPublic, background: d.background, image: d.image,
    frequency: d.frequency, payment: d.payment, memberCount: d.members.length, me: mineIn(d, req.user.id), wasCreator: d.creatorId === req.user.id })));
}));
app.get('/api/history/:id', authMw, wrap(async (req, res) => {
  const l = await getLobby(req.params.id);
  if (!l || l.status !== 'finished' || (!l.memberIds.includes(req.user.id) && req.user.role !== 'admin')) throw httpErr(404, 'Not found.');
  const d = detail(l); res.json({ ...d, me: mineIn(d, req.user.id) });
}));
// The "recently finished" recap: the newest finished lobby the member hasn't pressed "Leave Now" on yet.
app.get('/api/lobbies/recap', authMw, wrap(async (req, res) => {
  const ids = must(await db.from('lobby_members').select('lobby_id').eq('user_id', req.user.id).eq('dismissed', false)).map((r) => r.lobby_id);
  const l = (await lobbiesByIds(ids, 'finished'))[0];
  if (!l) return res.json(null);
  const d = detail(l); res.json({ ...d, me: mineIn(d, req.user.id) });
}));

// ---------- match flow: lock, start, leave, edit, delete, pay, audit ----------
app.post('/api/lobbies/:id/lock', authMw, wrap(async (req, res) => {
  const l = await manage(req); beforeStart(l, 'lock or unlock the room');
  if (typeof req.body.locked !== 'boolean') throw httpErr(400, 'locked must be true or false.');
  must(await db.from('lobbies').update({ locked: req.body.locked }).eq('id', l.id));
  await audit(req, req.body.locked ? 'lobby.lock' : 'lobby.unlock', 'lobby', l.id);
  res.json(await getLobby(l.id));
}));
// "Start the match now" opens the deposit stage: every member pays their deposit before the deadline, then the order is randomized (see settleDeposits).
app.post('/api/lobbies/:id/start', authMw, wrap(async (req, res) => {
  const l = await manage(req); beforeStart(l, 'start it');
  if (l.members.length < 2) throw httpErr(400, 'You need at least 2 members to start the match.');
  const deadline = new Date(Date.now() + DEPOSIT_HOURS * 36e5).toISOString();
  const claimed = must(await db.from('lobbies').update({ locked: true, deposit_deadline: deadline }).eq('id', l.id).is('started_at', null).is('deposit_deadline', null).select('id'));
  if (!claimed.length) throw httpErr(409, 'The match is already starting.');
  must(await db.from('lobby_members').update({ deposit_paid: false }).eq('lobby_id', l.id));
  await audit(req, 'lobby.deposit_open', 'lobby', l.id, { members: l.members.length });
  res.json(await getLobby(l.id));
}));
app.post('/api/lobbies/:id/leave', authMw, wrap(async (req, res) => {
  const l = await getLobby(req.params.id);
  if (!l || !l.memberIds.includes(req.user.id)) throw httpErr(404, "You're not in this lobby.");
  if (l.status === 'finished') {                                  // "Leave Now" on the finished recap just closes it
    must(await db.from('lobby_members').update({ dismissed: true }).eq('lobby_id', l.id).eq('user_id', req.user.id));
    return res.json({ ok: true });
  }
  if (l.started || l.depositing) throw httpErr(403, "The match is starting. Nobody can leave until it's finished.");
  if (l.creatorId === req.user.id) throw httpErr(400, 'You created this room. Delete the room instead of leaving it.');
  must(await db.from('lobby_members').delete().eq('lobby_id', l.id).eq('user_id', req.user.id));
  await audit(req, 'lobby.leave', 'lobby', l.id);
  res.json({ ok: true });
}));
app.patch('/api/lobbies/:id', authMw, wrap(async (req, res) => {
  const l = await manage(req); beforeStart(l, 'edit the room');
  const patch = buildPatch(req.body, l, { admin: false });
  must(await db.from('lobbies').update(patch).eq('id', l.id));
  await audit(req, 'lobby.update', 'lobby', l.id, logPatch(patch));
  res.json(await getLobby(l.id));
}));
app.delete('/api/lobbies/:id', authMw, wrap(async (req, res) => {
  const l = await manage(req); beforeStart(l, 'delete the room');
  must(await db.from('lobbies').delete().eq('id', l.id));
  await audit(req, 'lobby.delete', 'lobby', l.id, { name: l.name, members: l.members.length });
  res.json({ ok: true });
}));

// Per-room audit log, shown to the room's members (names only, no emails).
app.get('/api/lobbies/:id/audit', authMw, wrap(async (req, res) => {
  const l = await getLobby(req.params.id);
  if (!l) throw httpErr(404, 'Lobby not found.');
  if (!l.memberIds.includes(req.user.id) && req.user.role !== 'admin') throw httpErr(403, 'Only members can see the audit log.');
  const rows = must(await db.from('audit_logs').select('action,details,created_at,actor:profiles!actor_id(first_name,last_name)')
    .eq('target_type', 'lobby').eq('target_id', l.id).order('created_at', { ascending: false }).limit(100));
  const SAFE = ['round', 'to', 'from', 'fee', 'days', 'members', 'payment', 'name'];
    res.json(rows.map((r) => ({ action: r.action, actor: nameOf(r.actor) || 'System', at: r.created_at,
    details: Object.fromEntries(Object.entries(r.details || {}).filter(([k]) => SAFE.includes(k))) })));
}));

// ---------- admin ----------
app.get('/api/admin/stats', ...admin(async (req, res) => {
  const count = async (q) => { const { count: c, error } = await q; if (error) throw httpErr(500, error.message); return c || 0; };
  res.json({
    activeUsers: await count(db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'user').eq('disabled', false)),
    totalRooms: await count(db.from('lobbies').select('id', { count: 'exact', head: true })),
    finishedRooms: await count(db.from('lobbies').select('id', { count: 'exact', head: true }).eq('status', 'finished')) });
}));
app.get('/api/admin/lobbies', ...admin(async (req, res) => {
  let q = applyFilters(db.from('lobbies').select(SELECT), req.query);
  const scope = req.query.scope || 'all';
  if (scope === 'all') q = q.eq('status', 'open'); else if (scope === 'finished') q = q.eq('status', 'finished'); else if (scope === 'mine') q = q.eq('creator_id', req.user.id);
  res.json(must(await q.order('created_at', { ascending: false })).map(shape));
}));
app.patch('/api/admin/lobbies/:id', ...admin(async (req, res) => {
  const l = await getLobby(req.params.id);
  if (!l) throw httpErr(404, 'Lobby not found.');
  const patch = buildPatch(req.body, l, { admin: true });
  must(await db.from('lobbies').update(patch).eq('id', l.id));
  await audit(req, patch.status && patch.status !== l.status ? `lobby.${patch.status === 'finished' ? 'finish' : 'reopen'}` : 'lobby.update', 'lobby', l.id, logPatch(patch));
    res.json(await getLobby(l.id));
}));
app.delete('/api/admin/lobbies/:id', ...admin(async (req, res) => {
  const l = await getLobby(req.params.id);
  if (!l) throw httpErr(404, 'Lobby not found.');
  must(await db.from('lobbies').delete().eq('id', l.id));
  await audit(req, 'lobby.delete', 'lobby', l.id, { name: l.name, members: l.members.length });
  res.json({ ok: true });
}));
app.get('/api/admin/users', ...admin(async (req, res) => {
  let q = db.from('profiles').select('id,email,first_name,last_name,role,disabled,created_at');
  const t = String(req.query.q || '').replace(/[^\w@.\- ]/g, '').trim();
  if (t) q = q.or(`email.ilike.%${t}%,first_name.ilike.%${t}%,last_name.ilike.%${t}%`);
  res.json(must(await q.order('created_at', { ascending: false }).limit(200)).map((p) => ({ id: p.id, name: nameOf(p), email: p.email, role: p.role, disabled: p.disabled, createdAt: p.created_at })));
}));
app.patch('/api/admin/users/:id', ...admin(async (req, res) => {
  if (typeof req.body.disabled !== 'boolean') throw httpErr(400, 'disabled must be true or false.');
  if (req.params.id === req.user.id) throw httpErr(400, "You can't disable your own account.");
  const p = must(await db.from('profiles').update({ disabled: req.body.disabled }).eq('id', req.params.id).select('id,email').maybeSingle());
  if (!p) throw httpErr(404, 'User not found.');
  await db.auth.admin.updateUserById(p.id, { ban_duration: req.body.disabled ? '876000h' : 'none' });   // also blocks sign-in at Supabase
  await audit(req, req.body.disabled ? 'user.disable' : 'user.enable', 'user', p.id, { email: p.email });
  res.json({ ok: true });
}));
app.delete('/api/admin/users/:id', ...admin(async (req, res) => {
  if (req.params.id === req.user.id) throw httpErr(400, "You can't delete your own account.");
  const p = must(await db.from('profiles').select('id,email,role').eq('id', req.params.id).maybeSingle());
  if (!p) throw httpErr(404, 'User not found.');
  if (p.role === 'admin') {      // the oldest admin is the main admin and can never be deleted
    const first = must(await db.from('profiles').select('id').eq('role', 'admin').order('created_at', { ascending: true }).limit(1));
    if (first[0]?.id === p.id) throw httpErr(403, 'The main admin account cannot be deleted.');
  }
  if ((await lobbiesByIds(await myLobbyIds(p.id), 'open')).some((l) => l.started || l.depositing)) throw httpErr(409, 'This user is in a match that is running. Finish or delete that lobby first.');
  const { error } = await db.auth.admin.deleteUser(p.id);   // profile, memberships and payments go with it
  if (error) throw httpErr(500, error.message);
  await audit(req, 'user.delete', 'user', p.id, { email: p.email });
  res.json({ ok: true });
}));
// "+" in the admin navbar: signs the new admin up (Supabase emails them a verification link), then grants the role.
app.post('/api/admin/admins', ...admin(async (req, res) => {
  const { firstName, lastName, email, password, confirmPassword, gender, birthdate, address, city, phone } = req.body;
  if (!firstName || !lastName || !email || !password) throw httpErr(400, 'First name, last name, email and password are required.');
  if (password.length < 8) throw httpErr(400, 'Password must be at least 8 characters.');
  if (password !== confirmPassword) throw httpErr(400, 'Passwords do not match.');
  if (!SUPABASE_ANON_KEY) throw httpErr(503, 'Add SUPABASE_ANON_KEY to server/.env');
  const anon = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await anon.auth.signUp({ email, password, options: { emailRedirectTo: `${CLIENT_URL}/login`,
    data: { first_name: firstName, last_name: lastName, gender, birthdate, address, city, phone } } });
  if (error) throw httpErr(400, error.message);
  if (!data.user || data.user.identities?.length === 0) throw httpErr(409, 'That email is already registered.');
  must(await db.from('profiles').update({ role: 'admin' }).eq('id', data.user.id));
  await audit(req, 'admin.create', 'user', data.user.id, { email });
  res.status(201).json({ ok: true, email });
}));
app.get('/api/admin/audit', ...admin(async (req, res) => {
  let q = db.from('audit_logs').select('*');
  const t = String(req.query.q || '').replace(/[^\w@.\- ]/g, '').trim();
  if (t) q = q.or(`action.ilike.%${t}%,actor_email.ilike.%${t}%,target_id.ilike.%${t}%`);
  res.json(must(await q.order('created_at', { ascending: false }).limit(Math.min(+req.query.limit || 200, 1000))));
}));
// demo only: /api/sim-clock?days=7&key=YOUR_SIM_KEY   (days=0 returns to real time)
app.get('/api/sim-clock', wrap(async (req, res) => {
  if (!process.env.SIM_KEY || req.query.key !== process.env.SIM_KEY) throw httpErr(403, 'Not allowed.');
  simOffset = Math.round(+req.query.days || 0) * 864e5;
  lastSweep = 0;                       // run the deadline / finish checks right away
  res.json({ now: new Date().toISOString(), offsetDays: simOffset / 864e5 });
}));

app.listen(process.env.PORT || 4000, () => console.log('API running on http://localhost:' + (process.env.PORT || 4000)));
