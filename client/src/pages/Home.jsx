import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Lobbies from './Lobbies';
import Footer from '../components/Footer';
import { api } from '../api';
import { asset, heroDate } from '../lib';

export default function Home() {
  const { hash } = useLocation();
  const [info, setInfo] = useState({ lobby: null, done: 0, me: '' });
  useEffect(() => { Promise.all([api('/lobbies/mine'), api('/history'), api('/me')])
    .then(([l, h, u]) => setInfo({ lobby: l[0] || null, done: h.length, me: u.id })).catch(() => {}); }, []);
  const mine = info.lobby?.order.find((o) => o.userId === info.me);   // no order (so '--/--/--') until the creator starts the match
  const dates = { payout: mine ? heroDate(mine.payoutDate) : '--/--/--', next: info.lobby ? heroDate(info.lobby.nextPayment) : '--/--/--' };
  useEffect(() => { if (hash) document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }); else window.scrollTo(0, 0); }, [hash]);
  return (
    <>
      {/* Page 1: welcome hero */}
      <section className="page-bg relative h-screen min-h-[640px] overflow-hidden">
        <div className="absolute inset-x-0 top-[30%] text-center">
          <h1 className="font-head text-7xl text-deep md:text-9xl">Welcome</h1>
          <p className="mt-2 text-xl text-deep md:text-2xl">Start saving your money now</p>
        </div>
        <div className="absolute bottom-0 left-1/2 w-[92%] -translate-x-1/2 md:w-[93%]">
          <img src={asset('pig.png')} alt="" className="w-full" />
          <div className="absolute left-[23%] top-[35%] -translate-x-1/2 text-center text-white">
            <p className="font-head text-3xl md:text-6xl">{dates.payout}</p><p className="text-xs font-semibold md:text-xl">PAY-OUT DATE</p></div>
          <div className="absolute left-[74%] top-[35%] -translate-x-1/2 text-center text-white">
            <p className="font-head text-3xl md:text-6xl">{dates.next}</p><p className="text-xs font-semibold md:text-xl">NEXT PAYMENT DATE</p></div>
        </div>
        <div className="absolute -bottom-2 -right-0 w-40 md:w-[22vw]">
          <img src={asset('money.png')} alt="" className="w-full" />
          <div className="absolute inset-0 flex -rotate-[8deg] flex-col items-center justify-center pt-4 text-black">
            <span className="font-head text-5xl md:text-[7vw] md:leading-none absolute left-[27%] top-[35%]">{String(info.done).padStart(2, '0')}</span>
            <span className="text-[9px] font-black md:text-sm absolute left-[27%] top-[70%]">PALUWAGAN DONE</span></div>
        </div>
      </section>
      {/* Page 2: lobbies, reached by scrolling */}
      <section id="lobbies" className="lobby-bg min-h-screen px-4 pb-24 pt-36">
        <div className="mx-auto max-w-page"><Lobbies /></div>
      </section>
      <Footer />
    </>
  );
}