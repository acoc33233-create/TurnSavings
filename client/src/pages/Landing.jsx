import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { asset } from '../lib';
export default function Landing() {
const [play] = useState(() => new URLSearchParams(location.search).has('intro') || !sessionStorage.getItem('introSeen'));
  const [curtain, setCurtain] = useState(play);
  
  useEffect(() => { sessionStorage.setItem('introSeen', '1'); }, []);
  return (
    <div className={`flex min-h-screen items-center overflow-hidden bg-cover bg-center ${play ? 'intro-on' : ''}`}
      style={{ backgroundImage: `url('${asset('piggy.jpg')}'), linear-gradient(135deg,#E0CBE6,#A66BC4)` }}>
      {curtain && (
        <div className="intro-curtain" onAnimationEnd={(e) => e.target === e.currentTarget && setCurtain(false)}>
          <span className="anim-t1 font-head text-6xl text-white md:text-9xl">TURN SAVINGS</span>
          <span className="anim-t2 mt-3 px-4 text-center text-lg text-white md:text-3xl">SAVE TOGETHER, ONE TURN AT A TIME</span>
        </div>
      )}
      <section className="reveal flex min-h-screen w-full max-w-xl flex-col justify-center bg-brand/40 px-14 backdrop-blur-sm md:ml-[7vw] md:w-[36vw] md:max-w-none">
        <h1 className="font-head text-7xl leading-[0.9] text-deep md:text-8xl">Turn<br /><span className="text-white">Savings</span></h1>
        <p className="mt-8 max-w-md text-xl text-white">Save with people you trust. Everyone pays in each round and one member takes the pot, until every member has had a turn.</p>
        <Link to="/login" className="mt-10 inline-block self-start rounded-full border-4 border-white bg-brand px-14 py-4 text-2xl font-semibold text-white hover:bg-deep">Start saving now</Link>
      </section>
    </div>
  );
}