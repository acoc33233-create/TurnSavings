# TurnSavings (Paluwagan app)
React + Vite + Tailwind frontend (`client/`) and Node/Express backend (`server/`).

1. `npm run install:all`
2. Terminal A: `npm run dev:server` (http://localhost:4000)
3. Terminal B: `npm run dev:client` (http://localhost:5173, proxies /api to the server)

Demo logins (password `demo1234`): `demo@turn.com` (already in a lobby) and `new@turn.com` (no lobby yet). Server data is in memory (swap in a database later).
Landing photo: put your piggy-bank image at `client/public/piggy.jpg`.

## Supabase setup (database, login, email verification)
1. Create a project at supabase.com.
2. **SQL Editor** -> paste `supabase/schema.sql` -> Run.
3. **Authentication -> Providers -> Email**: turn **Confirm email** ON.
4. **Authentication -> URL Configuration**: add your app URLs to *Redirect URLs*, e.g. `http://localhost:5173/TurnSavings/**` and your GitHub Pages URL. (Verification links send people back to `/login`.)
5. Copy `server/.env.example` -> `server/.env` and `client/.env.example` -> `client/.env`, then fill in the values from **Project Settings -> API**.
   The **service_role** key is secret: it goes in `server/.env` only, never in `client/`.
6. `npm run install:all`, then run the server and the client as before. The app is at `http://localhost:5173/TurnSavings/`.
7. Supabase's built-in email sender is rate-limited (a few emails per hour). For real use, add your own SMTP under **Authentication -> SMTP Settings**.

## Admin mode
- Sign up in the app, verify the email, then promote yourself once in the SQL Editor:
  `update public.profiles set role = 'admin' where email = 'you@example.com';`
- Admins land on `/admin` (green theme). The **+** in the navbar signs up another admin (they receive a verification email and can't log in until they verify).
- Hover the pig's glasses on the admin home: they turn into shades and reveal **Audit Log** and the finished-paluwagan ring.
- Admin pages: View all lobby (Edit / Delete), Create Lobby, Manage User (disable / enable), Manage Lobby, Audit Log.

## HitPay sandbox
1. Create a HitPay **sandbox** account and copy its API key into `HITPAY_API_KEY` (and set `HITPAY_CURRENCY` if your sandbox isn't PHP).
2. Joining a lobby creates a HitPay sandbox payment request; the QR encodes its checkout URL. The popup polls the server, which asks HitPay whether it is completed, and only then adds the member.
3. To pay from a phone, `CLIENT_URL` must be reachable from the phone (LAN IP or ngrok). Run Vite with `npm run dev -- --host`.

Each member account can be in one open lobby at a time. Admins manage lobbies and can't join them.
