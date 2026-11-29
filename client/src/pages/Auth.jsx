import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';

const Shell = ({ children, tall }) => (
  <div className={`min-h-screen bg-gradient-to-br from-mist via-brand/50 to-brand ${tall ? 'py-10' : 'flex items-center'}`}>{children}</div>
);
const Err = ({ msg }) => msg && <p role="alert" className="rounded-xl bg-white/80 px-4 py-2 text-sm text-red-700">{msg}</p>;

export function Login() {
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { const { token } = await api('/auth/login', { method: 'POST', body: f }); localStorage.setItem('token', token); nav('/home'); }
    catch (x) { setErr(x.message); }
  };
  return (
    <div className="relative min-h-screen overflow-hidden bg-cover bg-center"
      style={{ backgroundImage: "linear-gradient(rgba(250,240,255,.6),rgba(250,240,255,.6)), url('/piggy.jpg'), linear-gradient(135deg,#F3E6F8,#E0CBE6)" }}>
      <div className="absolute inset-y-0 left-[8vw] flex items-start pt-[10vh] md:items-center md:pt-0">
        <h1 className="login-fade font-head text-[20vw] leading-[0.9] text-deep md:text-[11vw]">Turn<br />Savings</h1>
      </div>
      <form onSubmit={submit} className="login-panel flex flex-col justify-center bg-brand/60 px-[6vw]">
        <div className="login-fade mx-auto w-full max-w-md space-y-4">
          <h2 className="mb-6 border-b-2 border-white pb-4 text-center font-serif text-3xl font-bold text-white md:text-4xl">Login to Continue</h2>
          <input className="field !bg-white" type="email" placeholder="Email address" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <input className="field !bg-white" type="password" placeholder="Password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
          <Err msg={err} />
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
  const submit = async (e) => {
    e.preventDefault();
    try { const { token } = await api('/auth/signup', { method: 'POST', body: f }); localStorage.setItem('token', token); nav('/home'); }
    catch (x) { setErr(x.message); }
  };
  const I = (k, ph, type = 'text') => <input className="field !border-gray-500 !bg-white" type={type} placeholder={ph} aria-label={ph} value={f[k]} onChange={set(k)} />;
  return (
    <Shell tall>
      <h1 className="text-center font-head text-6xl leading-[0.9] text-deep">Turn<br />Savings</h1>
      <form onSubmit={submit} className="mx-auto mt-8 max-w-3xl overflow-hidden rounded-[4rem] bg-white shadow-2xl">
        <div className="bg-brand/80 py-10 text-center"><h2 className="inline-block border-b-2 border-white pb-3 font-serif text-4xl font-bold text-white">Sign Up to Continue</h2></div>
        <div className="px-10 pb-10">
          <H>Personal information</H>
          <div className="grid gap-4 md:grid-cols-2">
            {I('firstName', 'First name')}{I('lastName', 'Last name')}
            {I('email', 'Email address', 'email')}
            <fieldset className="row-span-2 pl-6"><legend className="font-bold">Gender:</legend>
              {['Male', 'Female', 'Other'].map((g) => <label key={g} className="flex items-center gap-2 font-semibold"><input type="radio" name="gender" checked={f.gender === g} onChange={() => setF({ ...f, gender: g })} />{g}</label>)}
            </fieldset>
            {I('birthdate', 'Birthdate', 'date')}
          </div>
          <H>Contact Information</H>
          {I('address', 'Enter your full address')}
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <select className="field !border-gray-500 !bg-white" aria-label="City" value={f.city} onChange={set('city')}><option value="">City</option><option>Obando</option><option>Malolos</option><option>Quezon City</option><option>Caloocan</option></select>
            {I('phone', '09XX XXX XXXX', 'tel')}
          </div>
          <H>Account Information</H>
          <div className="flex flex-wrap items-start gap-6">
            <div className="min-w-[16rem] flex-1 space-y-4">{I('password', 'Password', 'password')}{I('confirmPassword', 'Confirm password', 'password')}</div>
            <label className="flex h-40 w-40 cursor-pointer items-center justify-center bg-gray-300 p-3 text-center text-gray-700">Click to add picture<br />*Optional<input type="file" accept="image/*" className="hidden" /></label>
          </div>
          <div className="mt-4"><Err msg={err} /></div>
          <div className="mt-8 flex justify-center gap-3">
            <button type="button" onClick={() => setF(empty)} className="rounded-full border-2 border-brand px-8 py-2 font-serif text-xl font-bold text-brand">Clear</button>
            <button className="rounded-full bg-brand px-8 py-2 font-serif text-xl font-bold text-white hover:bg-deep">Create Account</button>
          </div>
        </div>
      </form>
    </Shell>
  );
}
