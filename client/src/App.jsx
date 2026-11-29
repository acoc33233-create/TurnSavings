import { Navigate, Route, Routes } from 'react-router-dom';
import { getToken } from './api';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import { Login, Signup } from './pages/Auth';
import Home from './pages/Home';
import CreateLobby from './pages/CreateLobby';
import CurrentLobby from './pages/CurrentLobby';
import Profile from './pages/Profile';
import MatchView from './pages/MatchView';
import Payment from './pages/Payment';

const Private = ({ children }) => (getToken() ? children : <Navigate to="/login" replace />);
const inApp = (el, wide) => <Private><Layout wide={wide}>{el}</Layout></Private>;

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/home" element={inApp(<Home />, true)} />
      <Route path="/lobbies" element={<Navigate to="/home#lobbies" replace />} />
      <Route path="/lobbies/new" element={inApp(<CreateLobby />)} />
      <Route path="/lobby" element={inApp(<CurrentLobby />)} />
      <Route path="/match/:id" element={inApp(<MatchView />)} />
      <Route path="/payment/result" element={<Payment />} />
      <Route path="/profile" element={inApp(<Profile />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
