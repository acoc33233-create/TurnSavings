import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { api, logout } from '../api';
import { useAuth } from '../auth';
import { showNotice } from '../lib';

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" className="h-8 w-8 fill-none stroke-brand" strokeWidth="2.5" strokeLinecap="round"><path d={d} /></svg>
);
export const Avatar = ({ size = 'h-8 w-8', src }) => src
  ? <img src={src} alt="" className={`${size} shrink-0 rounded-full object-cover`} />
  : (
    <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-full bg-slate-300`}>
      <svg viewBox="0 0 24 24" className="h-3/5 w-3/5 fill-white"><circle cx="12" cy="8" r="4.5" /><path d="M3 22c0-5 4-8 9-8s9 3 9 8z" /></svg>
    </span>
  );

function Notice() {
  const [n, setN] = useState(null);
  useEffect(() => { const on = (e) => setN(e.detail); window.addEventListener('notice', on); return () => window.removeEventListener('notice', on); }, []);
  if (!n) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/50 p-4" onClick={() => setN(null)}>
      <div role="alertdialog" aria-label={n.msg} onClick={(e) => e.stopPropagation()} className="glass max-w-sm rounded-[2rem] !bg-white/85 p-8 text-center">
        <p className="text-5xl">{n.ok ? 'SUCCESS' : 'FAIL'}</p><p className="mt-3 text-xl text-deep">{n.msg}</p>
        <button autoFocus onClick={() => setN(null)} className="btn mt-5">OK</button></div>
    </div>
  );
}

const ADMIN_LINKS = [['View all lobby', '/admin/lobbies'], ['Create Lobby', '/lobbies/new'], ['Manage User', '/admin/users'], ['Manage Lobby', '/admin/manage-lobbies']];

export default function Layout({ children, wide }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const { profile } = useAuth();
  const admin = profile?.role === 'admin';
  const [menu, setMenu] = useState(false);
  const [inLobby, setInLobby] = useState(null); // null = still checking
  const [hasRecap, setHasRecap] = useState(false); // a lobby just finished and its recap is waiting on the current-lobby page
  useEffect(() => {
    if (admin) return undefined;
    const load = () => api('/lobbies/mine').then(async (l) => { setInLobby(l.length > 0); setHasRecap(l.length ? false : !!(await api('/lobbies/recap').catch(() => null))); }).catch(() => setInLobby(false));
    load();
    window.addEventListener('lobby-changed', load);
    return () => window.removeEventListener('lobby-changed', load);
  }, [admin]);
  return (
    <div data-theme={admin ? 'admin' : undefined} className={`text-deep ${wide ? '' : 'page-bg pb-36'}`}>
      <header className="glass fixed left-1/2 top-5 z-50 flex w-[calc(100%-2rem)] max-w-page -translate-x-1/2 items-center justify-between rounded-full px-8 py-3">
        <Link to={admin ? '/admin' : '/home'} className="font-display text-4xl tracking-tight text-brand">TurnSavings</Link>
        <nav className="relative flex items-center gap-4">
          {admin && <Link to="/admin/new" aria-label="Add another admin" title="Add another admin"><Icon d="M12 8v8M8 12h8M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z" /></Link>}
          <Link to={admin ? '/admin/lobbies' : '/home#lobbies'} aria-label="Search lobbies"><Icon d="M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zm6 .5 4.5 4.5" /></Link>
          <Link to="/about" aria-label="About"><Icon d="M12 11v6m0-10h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z" /></Link>
          <button onClick={() => setMenu(!menu)} aria-label="Account menu"><Avatar size="h-10 w-10" src={profile?.avatarUrl} /></button>
          {menu && (
            <div className="glass absolute right-0 top-14 w-44 rounded-2xl p-2">
              <NavLink to="/profile" onClick={() => setMenu(false)} className="block rounded-xl px-4 py-2 hover:bg-white/50">Profile</NavLink>
              <button className="w-full rounded-xl px-4 py-2 text-left hover:bg-white/50" onClick={async () => { await logout(); nav('/login'); }}>Log out</button>
            </div>
          )}
        </nav>
      </header>
      <main className={wide ? '' : 'mx-auto max-w-6xl px-4 pt-36'}>{children}</main>

      {/* Bottom bar: hidden on the create-lobby page (and the current-lobby page for members) */}
      {admin && pathname !== '/lobbies/new' && (
        <div className="glass fixed bottom-6 left-1/2 z-50 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-3 overflow-x-auto rounded-full p-3">
          {ADMIN_LINKS.map(([label, to]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `whitespace-nowrap rounded-full px-7 py-3 font-hand text-lg ${isActive ? 'bg-brand text-white' : 'bg-white/90 text-brand hover:bg-white'}`}>{label}</NavLink>))}
        </div>
      )}
      {!admin && !['/lobbies/new', '/lobby'].includes(pathname) && inLobby !== null && (
        <div className="glass fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-6 rounded-full p-3">
          {inLobby || hasRecap
            ? <Link to="/lobby" className="rounded-full bg-brand px-8 py-4 font-semibold text-white hover:bg-deep">VIEW CURRENT LOBBY</Link>
            : <Link to="/home#lobbies" className="rounded-full bg-brand px-8 py-4 font-semibold text-white hover:bg-deep">JOIN A LOBBY</Link>}
          <Link to="/lobbies/new" onClick={(e) => { if (inLobby) { e.preventDefault(); showNotice("You can't create a lobby. You're already in a lobby."); } }}
            className="flex items-center gap-3 rounded-full bg-white/90 px-8 py-4 font-semibold text-brand">
            CREATE LOBBY <span className="text-3xl leading-none">⊕</span></Link>
        </div>
      )}
      <Notice />
      {!wide && !admin && (
        <footer className="mx-auto px-4 pb-32 pt-16 text-center text-sm text-deep">
          <div className="mb-2 flex justify-center gap-6"><Link to="/">Landing</Link><Link to="/login">Login</Link><Link to="/signup">Sign up</Link><Link to="/home">Homepage</Link></div>
          © {new Date().getFullYear()} TurnSavings. Save together, one turn at a time.
        </footer>)}
    </div>
  );
}