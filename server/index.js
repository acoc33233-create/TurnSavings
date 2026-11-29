import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'crypto';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const hash = (p) => crypto.createHash('sha256').update(p).digest('hex'); // demo only: use bcrypt/argon2 in production
const users = [{ id: 1, firstName: 'Ralph Peter', lastName: 'R. Yan', email: 'demo@turn.com', password: hash('demo1234'),
  age: 18, gender: 'Male', birthdate: '2005-12-09', address: 'Tawiran Obando Bulacan', phone: '09XX XXX XXXX' },
  // Second demo account with no lobby yet (for testing the "join or create" flow)
  { id: 2, firstName: 'Maria', lastName: 'Santos', email: 'new@turn.com', password: hash('demo1234'),
    age: 22, gender: 'Female', birthdate: '2004-03-15', address: 'Malolos Bulacan', phone: '09XX XXX XXXX' }];
const tokens = new Map();
const names = ['Jose Emil De Jesus', 'Sean Daiki Manalili', 'Rain Sydney Alberto', 'Lorenz Garcia', 'Roger Felix Lagasca IV', 'Karl Kevin Desposado'];
const lobbies = [{ id: 'A2DC', name: 'MagandangView', creator: 'Ralph Peter R. Yan', payment: 1000, frequency: 'Monthly', max: 24,
  isPublic: true, description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.', color: 'green', startDate: '2026-11-30',
  members: ['Ralph Peter R. Yan', ...names], paid: 7, createdAt: Date.now() }];
const extra = [['Barkada Ipon', 'Rain Sydney Alberto', 500, 'Weekly', 12, 'sky'], ['Kapitbahay Fund', 'Karl Kevin Desposado', 2000, 'Monthly', 10, 'navy'],
  ['Opisina Savers', 'Lorenz Garcia', 1500, 'Bi-weekly', 15, 'green'], ['Pamilya Pot', 'Justine Gerard Anastacio', 3000, 'Monthly', 8, 'sky']];
extra.forEach(([name, creator, payment, frequency, max, color], i) => lobbies.push({ id: crypto.randomBytes(2).toString('hex').toUpperCase(), name, creator, payment,
  frequency, max, isPublic: true, description: 'Save together, one turn at a time.', color, startDate: '2026-12-15',
  members: [creator, ...names.slice(0, 2 + i)], paid: 0, createdAt: Date.now() - (i + 1) * 864e5 }));
const fullName = (u) => `${u.firstName} ${u.lastName}`.trim();
const stepDays = { Weekly: 7, 'Bi-weekly': 14, Monthly: 30 };

// Colors for the sample rooms. New rooms save their own background + accent.
const P = {
  green: { background: 'linear-gradient(90deg,#8ED29B,#3E9B50 55%,#137D24)', accent: '#2E8B3E' },
  sky: { background: 'linear-gradient(180deg,#A9CDE0,#4FB0DE 60%,#00B1FF)', accent: '#1F8FC4' },
  navy: { background: 'linear-gradient(135deg,#0B2A5B,#1B3F8A)', accent: '#1B3F8A' },
};
const nextDate = (l) => { const step = (stepDays[l.frequency] || 30) * 864e5; let t = new Date(l.startDate).getTime(); const now = Date.now() - 864e5;
  while (t < now) t += step; return new Date(t).toISOString().slice(0, 10); };
const withOrder = (l) => ({ ...l, nextPayment: nextDate(l),
  background: l.background || P[l.color]?.background || null,
  accent: l.accent || P[l.color]?.accent || null,
  payout: l.payment * (l.members.length - 1),
  order: l.members.map((name, i) => ({ position: i + 1, name,
    payoutDate: new Date(new Date(l.startDate).getTime() + i * (stepDays[l.frequency] || 30) * 864e5).toISOString().slice(0, 10) })) });

const auth = (req, res, next) => {
  const u = tokens.get((req.headers.authorization || '').replace('Bearer ', ''));
  if (!u) return res.status(401).json({ error: 'Please log in.' });
  req.user = u; next();
};
const publicUser = ({ password, ...u }) => ({ ...u, name: fullName(u) });
const issue = (u) => { const t = crypto.randomUUID(); tokens.set(t, u); return { token: t, user: publicUser(u) }; };

// ---- Auth ----
app.post('/api/auth/signup', (req, res) => {
  const { firstName, lastName, email, password, confirmPassword } = req.body;
  if (!firstName || !lastName || !email || !password) return res.status(400).json({ error: 'Fill in all required fields.' });
  if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match.' });
  if (users.some((u) => u.email === email)) return res.status(409).json({ error: 'Email is already registered.' });
  const u = { id: users.length + 1, ...req.body, password: hash(password) };
  delete u.confirmPassword; users.push(u);
  res.status(201).json(issue(u));
});
app.post('/api/auth/login', (req, res) => {
  const u = users.find((x) => x.email === req.body.email && x.password === hash(req.body.password || ''));
  if (!u) return res.status(401).json({ error: 'Incorrect email or password.' });
  res.json(issue(u));
});
app.get('/api/me', auth, (req, res) => res.json(publicUser(req.user)));

// ---- Lobbies ----
app.get('/api/lobbies', (req, res) => {
  const { q = '', frequency, min, max } = req.query;
  let list = lobbies.filter((l) => l.isPublic);
  if (q) list = list.filter((l) => (l.name + l.id).toLowerCase().includes(String(q).toLowerCase()));
  if (frequency) list = list.filter((l) => l.frequency === frequency);
  if (min) list = list.filter((l) => l.payment >= +min);
  if (max) list = list.filter((l) => l.payment <= +max);
  res.json(list.map(withOrder));
});
app.get('/api/lobbies/mine', auth, (req, res) =>
  res.json(lobbies.filter((l) => l.members.includes(fullName(req.user))).map(withOrder)));
app.post('/api/lobbies', auth, (req, res) => {
  const { name, payment, frequency, max, isPublic, description, background, image, accent, startDate } = req.body;
  if (lobbies.some((x) => x.members.includes(fullName(req.user)))) return res.status(409).json({ error: 'You are already in a lobby. Each account can be in one lobby at a time.' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate || '') || Number.isNaN(Date.parse(startDate)) || Date.parse(startDate) < Date.now() - 2 * 864e5)
    return res.status(400).json({ error: 'Choose a valid start date for the first payment.' });
  if (!name || !payment || !frequency || !max) return res.status(400).json({ error: 'Lobby name, payment, frequency and max members are required.' });
  const l = { id: crypto.randomBytes(2).toString('hex').toUpperCase(), name, creator: fullName(req.user), payment: +payment, frequency,
    max: +max, isPublic: !!isPublic, description: description || '',
    background: typeof background === 'string' && background.startsWith('linear-gradient(') ? background : null,
    image: typeof image === 'string' && image.startsWith('data:image/') && image.length < 3e6 ? image : null,
    accent: /^(#[0-9a-fA-F]{6}|hsl\(\d{1,3} \d{1,3}% \d{1,3}%\))$/.test(accent || '') ? accent : null,
    startDate, members: [fullName(req.user)], paid: 0, createdAt: Date.now() };
  lobbies.push(l); res.status(201).json(withOrder(l));
});

// ---- HitPay (sandbox) ----
const HITPAY_URL = process.env.HITPAY_API_URL || 'https://api.sandbox.hit-pay.com/v1';
const CURRENCY = process.env.HITPAY_CURRENCY || 'PHP';
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const hp = async (path, { method = 'GET', form } = {}) => {
  if (!process.env.HITPAY_API_KEY) throw Object.assign(new Error('HitPay is not configured. Add HITPAY_API_KEY (sandbox key) to server/.env'), { status: 503 });
  const r = await fetch(HITPAY_URL + path, { method, headers: { 'X-BUSINESS-API-KEY': process.env.HITPAY_API_KEY,
    'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: form && new URLSearchParams(form).toString() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.message || 'HitPay request failed.'), { status: 502 });
  return j;
};
const pending = new Map(); // payment request id -> { userId, lobbyId }
const fail = (res, e) => res.status(e.status || 500).json({ error: e.message });

// Creates a HitPay sandbox payment request. The client turns checkoutUrl into a QR code.
app.post('/api/lobbies/:id/pay', auth, async (req, res) => {
  try {
    const me = fullName(req.user), l = lobbies.find((x) => x.id === req.params.id);
    if (!l) return res.status(404).json({ error: 'Lobby not found.' });
    if (l.members.includes(me)) return res.json({ status: 'paid' });
    if (lobbies.some((x) => x.members.includes(me))) return res.status(400).json({ error: "You're already in a lobby. Each account can be in one lobby at a time." });
    if (l.members.length >= l.max) return res.status(400).json({ error: 'This lobby is full.' });
    const r = await hp('/payment-requests', { method: 'POST', form: { amount: l.payment.toFixed(2), currency: CURRENCY, name: me, email: req.user.email,
      purpose: `Deposit - ${l.name} (#${l.id})`, reference_number: `${l.id}-${req.user.id}-${Date.now()}`,
      redirect_url: `${CLIENT_URL}/payment/result`, send_email: 'false', allow_repeated_payments: 'false' } });
    pending.set(r.id, { userId: req.user.id, lobbyId: l.id });
    res.json({ sessionId: r.id, checkoutUrl: r.url });
  } catch (e) { fail(res, e); }
});
// The page polls this; the lobby is joined only after HitPay reports the payment as completed.
app.post('/api/payments/:id/verify', auth, async (req, res) => {
  try {
    const p = pending.get(req.params.id);
    if (!p || p.userId !== req.user.id) return res.status(404).json({ error: 'Payment session not found.' });
    const r = await hp('/payment-requests/' + encodeURIComponent(req.params.id));
    const paid = r.status === 'completed' || r.payments?.some((x) => x.status === 'succeeded');
    if (!paid) return res.json({ status: 'pending' });
    const l = lobbies.find((x) => x.id === p.lobbyId), me = fullName(req.user);
    if (!l.members.includes(me) && l.members.length < l.max) l.members.push(me);
    pending.delete(req.params.id);
    res.json({ status: 'paid', lobby: withOrder(l) });
  } catch (e) { fail(res, e); }
});

// ---- History / match view ----
const fmt = (d) => new Date(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const mk = () => Array.from({ length: 18 }, (_, i) => (i === 14 ? 'Ralph Peter R. Yan' : names[i % names.length]));
const history = [
  { id: 1, name: 'Magandang View', creator: 'Ralph Peter R. Yan', payment: 1000, frequency: 'Monthly', isPublic: true, startDate: '2026-12-12', members: mk(), description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.', background: P.sky.background },
  { id: 2, name: 'Google Cloud Platform', creator: 'Gas Par Melchor', payment: 1000, frequency: 'Monthly', isPublic: false, startDate: '2026-12-12', members: mk(), description: 'Private savings group.', background: P.navy.background }];
const detail = (h) => { const d = withOrder(h); return { ...d, endDate: fmt(d.order.at(-1).payoutDate), startLabel: fmt(h.startDate) }; };
app.get('/api/history', auth, (req, res) => res.json(history.map((h) => { const d = detail(h);
  return { id: h.id, name: h.name, creator: h.creator, payout: d.payout, started: d.startLabel, ended: d.endDate, isPublic: h.isPublic, background: h.background }; })));
app.get('/api/history/:id', auth, (req, res) => {
  const h = history.find((x) => x.id === +req.params.id);
  if (!h) return res.status(404).json({ error: 'Not found.' });
  const d = detail(h);
  res.json({ ...d, me: d.order.find((o) => o.name === fullName(req.user)) || null });
});

app.listen(4000, () => console.log('API running on http://localhost:4000'));