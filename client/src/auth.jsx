import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { api } from './api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

// session = Supabase login; profile = our own row from /api/me (includes the role: 'user' | 'admin')
export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const refresh = useCallback(async () => {
    try {
      let me = await api('/me');
      const key = 'pendingAvatar:' + (me.email || '').toLowerCase();       // picture chosen on the sign-up page
      try {
        const pending = localStorage.getItem(key);
        if (pending) { if (!me.avatarUrl) me = await api('/me', { method: 'PATCH', body: { avatarUrl: pending } }); localStorage.removeItem(key); }
      } catch { /* keep the profile as it is; the picture can be added from Profile */ }
      setProfile(me); setError('');
    } catch (e) { setProfile(null); setError(e.message); }  }, []);
  const uid = session?.user?.id;
  useEffect(() => { if (uid) refresh(); else { setProfile(null); setError(''); } }, [uid, refresh]);
  const loading = session === undefined || (!!session && !profile && !error);
  return <Ctx.Provider value={{ session, profile, error, loading, refresh }}>{children}</Ctx.Provider>;
}
