import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { api } from '../api';
import { useAuth } from '../auth';
import { asset, resizeImage } from '../lib';

const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}login`; // must be in Supabase > Auth > URL Configuration > Redirect URLs
const goHome = (p) => (p.role === 'admin' ? '/admin' : '/home');
// public/ files must go through the Vite base path (/TurnSavings/), otherwise they 404 on GitHub Pages
const bgStyle = () => ({ backgroundImage: `linear-gradient(rgba(250,240,255,.6),rgba(250,240,255,.6)), url('${asset('piggy.jpg')}'), linear-gradient(135deg,#F3E6F8,#E0CBE6)` });
const Shell = ({ children, tall }) => (
  <div style={bgStyle()} className={`min-h-screen bg-cover bg-fixed bg-center ${tall ? 'py-10' : 'flex items-center'}`}>{children}</div>
);
const Err = ({ msg }) => msg && <p role="alert" className="rounded-xl bg-white/80 px-4 py-2 text-sm text-red-700">{msg}</p>;

export function Login() {
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [info, setInfo] = useState('');
  const { profile } = useAuth();
  useEffect(() => { if (profile) nav(goHome(profile), { replace: true }); }, [profile, nav]);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setInfo('');
    const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (!error) return;
    const notConfirmed = error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message);
    setUnconfirmed(notConfirmed);
    if (notConfirmed) return setErr('Please verify your email first. Check your inbox for the link.');
    if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) {
      try {      // Supabase gives the same answer for both cases, so ask our server whether the account exists
        const { exists } = await api('/auth/email-exists?email=' + encodeURIComponent(f.email.trim()));
        return setErr(exists ? 'Incorrect password. Please try again.' : 'Invalid email. No account was found with that email address.');
      } catch { return setErr('Invalid email or password.'); }
    }
    setErr(error.message);
  };
  const resend = async () => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: f.email.trim(), options: { emailRedirectTo: redirectTo } });
    setErr(''); setInfo(error ? error.message : 'Verification email sent. Check your inbox.');
  };
  return (
    <div className="relative min-h-screen overflow-hidden bg-cover bg-center" style={bgStyle()}>
      <div className="absolute inset-y-0 left-[8vw] flex items-start pt-[10vh] md:items-center md:pt-0">
        <h1 className="login-fade font-head text-[20vw] leading-[0.9] text-deep md:text-[11vw]">Turn<br />Savings</h1>
      </div>
      <form onSubmit={submit} className="login-panel flex flex-col justify-center bg-brand/60 px-[6vw]">
        <div className="login-fade mx-auto w-full max-w-md space-y-4">
          <h2 className="mb-6 border-b-2 border-white pb-4 text-center font-serif text-3xl font-bold text-white md:text-4xl">Login to Continue</h2>
          <input className="field !bg-white" type="email" autoComplete="email" placeholder="Email address" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <input className="field !bg-white" type="password" autoComplete="current-password" placeholder="Password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
          <Err msg={err} />
          {unconfirmed && <button type="button" onClick={resend} className="w-full text-center text-sm text-white underline">Resend verification email</button>}
          {info && <p role="status" className="rounded-xl bg-white/80 px-4 py-2 text-sm text-deep">{info}</p>}
          <button className="w-full rounded-full border-2 border-white bg-brand py-3 text-lg text-white hover:bg-deep">Log in</button>
          <Link to="/signup" className="block text-center text-lg text-white">Create account</Link>
        </div>
      </form>
    </div>
  );
}

const empty = { firstName: '', lastName: '', email: '', birthdate: '', gender: '', address: '', city: '', phone: '', password: '', confirmPassword: '' };
const H = ({ children }) => <h3 className="mb-3 mt-8 font-serif text-2xl font-bold text-brand">{children}</h3>;
export function Signup() {
  const nav = useNavigate();
  const [f, setF] = useState(empty);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [sent, setSent] = useState('');
  const [note, setNote] = useState('');
  const [pic, setPic] = useState('');       // chosen profile picture (small data URL), shown as a preview
  const [picWarn, setPicWarn] = useState('');
  const [busy, setBusy] = useState(false);
  const { profile } = useAuth();
  useEffect(() => { if (profile) nav(goHome(profile), { replace: true }); }, [profile, nav]);
  // Saves the sign-up picture on the server, tied to the NEW ACCOUNT'S ID. That way it no longer matters which browser or
  // device opens the verification email. Retries a few times because the free Render server may still be waking up.
  const savePicture = async (data) => {
    for (let i = 0; i < 3; i++) {
      try {
        const r = data.session
          ? await api('/me', { method: 'PATCH', body: { avatarUrl: pic } })                                      // email confirmation is off: already logged in
          : await api('/auth/signup-avatar', { method: 'POST', body: { userId: data.user.id, avatarUrl: pic } });
        return r.ok !== false;
      } catch { await new Promise((done) => setTimeout(done, 3000)); }
    }
    return false;
  };
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setPicWarn('');
    if (busy) return;
    if (!f.firstName || !f.lastName || !f.email || !f.password) return setErr('Fill in all required fields.');
    if (f.password.length < 8) return setErr('Password must be at least 8 characters.');
    if (f.password !== f.confirmPassword) return setErr('Passwords do not match.');
    setBusy(true);
    try {
      // Backup copy: if the verification link is opened in this same browser, the picture is also applied on the first login (see auth.jsx).
      const picKey = 'pendingAvatar:' + f.email.trim().toLowerCase();
      try { if (pic) localStorage.setItem(picKey, pic); else localStorage.removeItem(picKey); } catch { /* storage blocked: sign up without the backup copy */ }
      const { data, error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.password, options: { emailRedirectTo: redirectTo,
        data: { first_name: f.firstName, last_name: f.lastName, gender: f.gender, birthdate: f.birthdate, address: f.address, city: f.city, phone: f.phone } } });
      if (error) { try { localStorage.removeItem(picKey); } catch { /* ignore */ } return setErr(error.message); }
      if (data.user && data.user.identities?.length === 0) { try { localStorage.removeItem(picKey); } catch { /* ignore */ } return setErr('That email is already registered. Try logging in.'); }
      if (pic && data.user && !(await savePicture(data))) setPicWarn("Your account was created, but we couldn't upload your picture right now. You can add it later from Profile → Edit profile.");
      if (!data.session) setSent(f.email.trim()); // email confirmation is on: wait for the link
    } finally { setBusy(false); }
  };
  const pickPic = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try { setPic(await resizeImage(file, 320)); setErr(''); } catch { setErr('That file could not be read as an image.'); }
    e.target.value = '';
  };
  const resend = async () => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: sent, options: { emailRedirectTo: redirectTo } });
    setNote(error ? error.message : 'Sent again. Check your inbox (and spam).');
  };
  const I = (k, ph, type = 'text', ac) => <input className="field !border-gray-500 !bg-white" type={type} autoComplete={ac} placeholder={ph} aria-label={ph} value={f[k]} onChange={set(k)} />;
  if (sent) return (
    <Shell tall><div className="mx-auto mt-16 max-w-md rounded-[3rem] bg-white p-10 text-center shadow-2xl">
      <p className="text-6xl">📧</p><h2 className="mt-4 font-serif text-3xl font-bold text-brand">Check your email</h2>
      <p className="mt-3">We sent a verification link to <b>{sent}</b>. Click it, then log in.</p>
      <button onClick={resend} className="mt-5 text-brand underline">Resend email</button>
      {note && <p role="status" className="mt-2 text-sm">{note}</p>}
      {picWarn && <p role="status" className="mt-4 rounded-xl bg-gray-100 px-4 py-2 text-sm text-gray-700">{picWarn}</p>}
      <div><Link to="/login" className="btn mt-4 inline-block">Go to login</Link></div></div></Shell>);
  return (
    <Shell tall>
      <h1 className="text-center font-head text-6xl leading-[0.9] text-deep">Turn<br />Savings</h1>
      <form onSubmit={submit} className="mx-auto mt-8 max-w-3xl overflow-hidden rounded-[4rem] bg-white shadow-2xl">
        <div className="bg-brand/80 py-10 text-center"><h2 className="inline-block border-b-2 border-white pb-3 font-serif text-4xl font-bold text-white">Sign Up to Continue</h2></div>
        <div className="px-10 pb-10">
          <H>Personal information</H>
          <div className="grid gap-4 md:grid-cols-2">
            {I('firstName', 'First name', 'text', 'given-name')}{I('lastName', 'Last name', 'text', 'family-name')}
            {I('email', 'Email address', 'email', 'email')}
            <fieldset className="row-span-2 pl-6"><legend className="font-bold">Gender:</legend>
              {['Male', 'Female', 'Other'].map((g) => <label key={g} className="flex items-center gap-2 font-semibold"><input type="radio" name="gender" checked={f.gender === g} onChange={() => setF({ ...f, gender: g })} />{g}</label>)}
            </fieldset>
            {I('birthdate', 'Birthdate', 'date', 'bday')}
          </div>
          <H>Contact Information</H>
          {I('address', 'Enter your full address', 'text', 'street-address')}
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <select className="field !border-gray-500 !bg-white" aria-label="City" value={f.city} onChange={set('city')}><option value="">City</option><option>Obando</option><option>Malolos</option><option>Quezon City</option><option>Caloocan</option></select>
            {I('phone', '09XX XXX XXXX', 'tel', 'tel')}
          </div>
          <H>Account Information</H>
          <div className="flex flex-wrap items-start gap-6">
            <div className="min-w-[16rem] flex-1 space-y-4">{I('password', 'Password', 'password', 'new-password')}{I('confirmPassword', 'Confirm password', 'password', 'new-password')}</div>
            <div className="text-center">
              <label className="relative flex h-40 w-40 cursor-pointer items-center justify-center overflow-hidden bg-gray-300 text-center text-gray-700">
                {pic ? <img src={pic} alt="Your profile picture" className="h-full w-full object-cover" /> : <span className="p-3">Click to add picture<br />*Optional</span>}
                <input type="file" accept="image/*" className="hidden" onChange={pickPic} /></label>
              {pic && <button type="button" onClick={() => setPic('')} className="mt-1 text-sm text-brand underline">Remove picture</button>}
            </div>
          </div>
          <div className="mt-4"><Err msg={err} /></div>
          <div className="mt-8 flex justify-center gap-3">
            <button type="button" onClick={() => { setF(empty); setPic(''); }} className="rounded-full border-2 border-brand px-8 py-2 font-serif text-xl font-bold text-brand">Clear</button>
            <button disabled={busy} className="rounded-full bg-brand px-8 py-2 font-serif text-xl font-bold text-white hover:bg-deep disabled:opacity-60">{busy ? 'Creating account…' : 'Create Account'}</button>
          </div>
        </div>
      </form>
    </Shell>
  );
}