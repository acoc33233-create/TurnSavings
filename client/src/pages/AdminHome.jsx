import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { asset } from '../lib';

// Positions are measured in the pig image's own pixels (1920 x 785), so the overlays stay on the lenses at any screen size.
const IMG = { w: 1920, h: 785 };
const BOX = { x: 530, y: 480, w: 860, h: 260 };               // hover zone around the glasses
const pc = (v, total) => `${(v / total) * 100}%`;
const at = (x, y) => ({ left: pc(x - BOX.x, BOX.w), top: pc(y - BOX.y, BOX.h) });

const Ring = ({ done, total }) => {
  const C = 2 * Math.PI * 40, p = total ? done / total : 0;
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
      <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="12" />
      <circle cx="50" cy="50" r="40" fill="none" stroke="#7BE07F" strokeWidth="12" strokeDasharray={`${p * C} ${C}`} />
    </svg>
  );
};

export default function AdminHome() {
  const [stats, setStats] = useState(null);
  const [on, setOn] = useState(false);            // true = glasses turn into shades
  useEffect(() => { api('/admin/stats').then(setStats).catch(() => setStats({})); }, []);
  useEffect(() => { new Image().src = asset('adminbaboy2.png'); }, []);   // preload so the swap never flickers
  const n = (v) => (stats && v != null ? v.toLocaleString() : '—');
  const fade = { opacity: on ? 1 : 0, pointerEvents: on ? 'auto' : 'none', transition: 'opacity .3s ease .08s' };
  return (
    <section className="page-bg relative h-screen min-h-[640px] overflow-hidden">
      <div className="absolute inset-x-0 top-[30%] text-center">
        <h1 className="font-head text-7xl text-deep md:text-9xl">Welcome</h1>
        <p className="mt-2 text-xl text-deep md:text-2xl">Start to manage the website now</p>
      </div>
      <div className="absolute bottom-0 left-1/2 w-[92%] -translate-x-1/2 md:w-[93%]">
        <img src={asset('adminbaboy.png')} alt="" className="w-full" />
        <img src={asset('adminbaboy2.png')} alt="" aria-hidden className="pointer-events-none absolute inset-0 w-full" style={{ opacity: on ? 1 : 0, transition: 'opacity .3s ease' }} />
        <div className="absolute left-[23%] top-[35%] -translate-x-1/2 text-center text-white">
          <p className="font-head text-3xl md:text-6xl">{n(stats?.activeUsers)}</p><p className="text-xs font-semibold md:text-xl">ACTIVE USER</p></div>
        <div className="absolute left-[74%] top-[35%] -translate-x-1/2 text-center text-white">
          <p className="font-head text-3xl md:text-6xl">{n(stats?.totalRooms)}</p><p className="text-xs font-semibold md:text-xl">TOTAL ROOM CREATED</p></div>

        {/* Glasses -> shades on hover / keyboard focus / tap */}
        <div tabIndex={0} role="group" aria-label="Pig with glasses. Hover, focus or tap to show the audit log and finished paluwagan stats."
          className="absolute outline-none"
          style={{ left: pc(BOX.x, IMG.w), top: pc(BOX.y, IMG.h), width: pc(BOX.w, IMG.w), height: pc(BOX.h, IMG.h), containerType: 'inline-size' }}
          onPointerEnter={(e) => e.pointerType !== 'touch' && setOn(true)} onPointerLeave={(e) => e.pointerType !== 'touch' && setOn(false)}
          onPointerDown={(e) => e.pointerType === 'touch' && setOn((v) => !v)}
          onFocus={() => setOn(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOn(false); }}>
          {/* left lens: audit log */}
          <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ ...at(715, 568), ...fade }}>
            <Link to="/admin/audit" tabIndex={on ? 0 : -1} onPointerDown={(e) => e.stopPropagation()}
              className="block whitespace-nowrap rounded-full bg-white font-hand font-bold text-brand hover:bg-mist focus:outline focus:outline-2 focus:outline-brand"
              style={{ fontSize: 'clamp(9px, 3.8cqw, 36px)', padding: '1cqw 3cqw' }}>Audit Log</Link>
          </div>
          {/* right lens: finished paluwagan */}
          <div className="absolute flex items-center justify-between text-white"
            style={{ left: pc(1040 - BOX.x, BOX.w), width: pc(300, BOX.w), top: pc(520 - BOX.y, BOX.h), height: pc(160, BOX.h), ...fade }}>
            <p className="text-center font-hand leading-tight" style={{ fontSize: 'clamp(7px, 2.5cqw, 22px)' }}>FINISHED<br />PALUWAGAN:</p>
            <div className="relative aspect-square h-full"><Ring done={stats?.finishedRooms || 0} total={stats?.totalRooms || 0} />
              <span className="absolute inset-0 flex items-center justify-center text-center font-hand leading-tight" style={{ fontSize: 'clamp(7px, 2cqw, 18px)' }}>
                {stats?.finishedRooms ?? 0} out of {stats?.totalRooms ?? 0}</span></div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-2 -right-0 w-40 md:w-[22vw]">
        <img src={asset('money.png')} alt="" className="w-full" />
        <div className="absolute inset-0 flex -rotate-[8deg] flex-col items-center justify-center pt-4 text-black">
          <span className="absolute left-[27%] top-[35%] font-head text-5xl md:text-[7vw] md:leading-none">{String(stats?.finishedRooms ?? 0).padStart(2, '0')}</span>
          <span className="absolute left-[27%] top-[70%] text-[9px] font-black md:text-sm">PALUWAGAN DONE</span></div>
      </div>
    </section>
  );
}