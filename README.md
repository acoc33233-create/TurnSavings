# TurnSavings (Paluwagan app)
React + Vite + Tailwind frontend (`client/`) and Node/Express backend (`server/`).

1. `npm run install:all`
2. Terminal A: `npm run dev:server` (http://localhost:4000)
3. Terminal B: `npm run dev:client` (http://localhost:5173, proxies /api to the server)

Demo logins (password `demo1234`): `demo@turn.com` (already in a lobby) and `new@turn.com` (no lobby yet). Server data is in memory (swap in a database later).
Landing photo: put your piggy-bank image at `client/public/piggy.jpg`.

## HitPay sandbox
1. Create a HitPay **sandbox** account and copy its API key.
2. Copy `server/.env.example` to `server/.env` and fill in `HITPAY_API_KEY` (and `HITPAY_CURRENCY` if your sandbox isn't PHP).
3. Joining a lobby creates a HitPay sandbox payment request; the QR encodes its checkout URL. Scanning it opens the HitPay test checkout where you complete (or fail) a test payment.
4. To pay from a phone, `CLIENT_URL` must be reachable from the phone (LAN IP such as `http://192.168.1.5:5173`, or an ngrok URL). Run Vite with `npm run dev -- --host`.
5. The join popup polls the server, which asks HitPay whether the request is completed, and only then adds you to the lobby.

Each account can be in one lobby at a time (create or join).
