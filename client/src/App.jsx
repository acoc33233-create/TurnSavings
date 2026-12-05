import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { logout } from './api';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import { Login, Signup } from './pages/Auth';
import Home from './pages/Home';
import CreateLobby from './pages/CreateLobby';
import CurrentLobby from './pages/CurrentLobby';
import Profile from './pages/Profile';
import MatchView from './pages/MatchView';
import Payment from './pages/Payment';
import About from './pages/About';
import AdminHome from './pages/AdminHome';
import AdminLobbies from './pages/AdminLobbies';
import { AddAdmin, AuditLog, ManageLobbies, ManageUsers } from './pages/AdminPages';
import PayTurn from './pages/PayTurn';
function AccountError({ msg }) {
  return (
    <div className="page-bg flex items-center justify-center p-6"><div className="max-w-md rounded-[2rem] bg-white/80 p-10 text-center shadow-xl">
      <h1 className="font-head text-4xl text-deep">We couldn't load your account</h1><p className="mt-3">{msg}</p>
      <button onClick={logout} className="btn mt-6">Log out</button></div></div>
  );
}

// role: 'user' = members only, 'admin' = admins only, undefined = any logged-in account
function Guard({ children, role }) {
  const { session, profile, error, loading } = useAuth();
  if (loading) return <p className="p-10 text-center">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  if (!profile) return <AccountError msg={error} />;
  if (role === 'admin' && profile.role !== 'admin') return <Navigate to="/home" replace />;
  if (role === 'user' && profile.role === 'admin') return <Navigate to="/admin" replace />;
  return children;
}
const page = (el, { wide, role } = {}) => <Guard role={role}><Layout wide={wide}>{el}</Layout></Guard>;

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/payment/result" element={<Payment />} />

      <Route path="/home" element={page(<Home />, { wide: true, role: 'user' })} />
      <Route path="/lobbies" element={<Navigate to="/home#lobbies" replace />} />
      <Route path="/lobby" element={page(<CurrentLobby />, { role: 'user' })} />
      <Route path="/lobbies/new" element={page(<CreateLobby />)} />
      <Route path="/match/:id" element={page(<MatchView />)} />
            <Route path="/about" element={page(<About />)} />
      <Route path="/profile" element={page(<Profile />)} />

      <Route path="/admin" element={page(<AdminHome />, { wide: true, role: 'admin' })} />
      <Route path="/admin/lobbies" element={page(<AdminLobbies />, { wide: true, role: 'admin' })} />
      <Route path="/admin/users" element={page(<ManageUsers />, { role: 'admin' })} />
      <Route path="/admin/manage-lobbies" element={page(<ManageLobbies />, { role: 'admin' })} />
      <Route path="/admin/audit" element={page(<AuditLog />, { role: 'admin' })} />
      <Route path="/admin/new" element={page(<AddAdmin />, { role: 'admin' })} />
      <Route path="*" element={<Navigate to="/" replace />} />
                  <Route path="/pay" element={<PayTurn />} />
    </Routes>
  );
}
