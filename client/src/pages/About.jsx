import { useEffect, useRef, useState } from 'react';
import { asset } from '../lib';

const CSS = `
@keyframes pig-shake { 0%,100%{transform:translate(0,0) rotate(0)} 20%{transform:translate(-8px,2px) rotate(-3deg)} 40%{transform:translate(8px,-2px) rotate(3deg)} 60%{transform:translate(-6px,1px) rotate(-2deg)} 80%{transform:translate(6px,0) rotate(2deg)} }
@keyframes pig-burst { 0%{opacity:0;transform:scale(.55) rotate(-6deg)} 60%{opacity:1;transform:scale(1.06) rotate(1deg)} 100%{opacity:1;transform:scale(1) rotate(0)} }
@keyframes about-rise { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
@keyframes hammer-swing { 0%{transform:translate(-18%,-12%) rotate(0)} 40%{transform:translate(-18%,-12%) rotate(-35deg)} 100%{transform:translate(-18%,-12%) rotate(25deg)} }
.pig-shake{animation:pig-shake .35s ease-in-out}
.pig-burst{animation:pig-burst .7s cubic-bezier(.2,.8,.3,1) both}
.about-rise{animation:about-rise .6s ease-out both}
.hammer-swing{animation:hammer-swing .25s ease-in forwards}
`;

export default function About() {
  const [broken, setBroken] = useState(false);
  const [hit, setHit] = useState(false);
  const [pos, setPos] = useState(null);
  const hammer = useRef(null);

  useEffect(() => {
    if (broken) return undefined;
    const move = (e) => setPos({ x: e.clientX, y: e.clientY });
    const leave = () => setPos(null);
    window.addEventListener('mousemove', move);
    document.addEventListener('mouseleave', leave);
    document.body.style.cursor = 'none';
    return () => { window.removeEventListener('mousemove', move); document.removeEventListener('mouseleave', leave); document.body.style.cursor = ''; };
  }, [broken]);

  const smash = () => {
    if (broken || hit) return;
    setHit(true);
    setTimeout(() => { setBroken(true); setHit(false); }, 260);
  };

  return (
    <div className="relative pb-10">
      <style>{CSS}</style>
      <h1 className={`select-none text-center font-head text-[8rem] leading-none transition-colors duration-700 md:text-[12rem] ${broken ? 'text-deep' : 'text-brand/80'}`}>ABOUT US</h1>

      <div className="relative -mt-10 h-[30rem] md:-mt-24">
        {!broken && (
          <img src={asset('buo na baboy.png')} alt="Piggy bank — click to break it" onClick={smash} draggable={false}
            className={`absolute left-1/2 top-0 h-[26rem] -translate-x-1/2 ${hit ? 'pig-shake' : ''}`} />)}
        {broken && (<>
          <img src={asset('durog na baboy.png')} alt="" draggable={false} className="pig-burst absolute left-0 top-0 w-[72%] max-w-[46rem]" />
          <div className="about-rise absolute left-[60%] top-[3.5rem] w-[min(32rem,55%)] -translate-x-1/2 text-center" style={{ animationDelay: '.35s' }}>
            <h2 className="font-head text-3xl text-deep md:text-4xl">Keep the Tradition. Lose the Risk.</h2>
            <p className="mt-4 text-left font-hand text-lg leading-snug">As Filipinos, we know the power of <i>paluwagan</i>. Pooling weekly or monthly contributions with a group is one of the best ways to reach your financial goals faster. We also know the biggest headache: <i>takbuhan</i>—when someone takes their payout early and stops contributing.</p>
            <p className="mt-4 font-bold">by: Ralph Yan<br />BSIT-3A</p>
          </div>
        </>)}
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="flex min-h-[18rem] flex-col justify-center rounded-[2rem] border-[3px] border-brand/70 bg-white/55 p-8">
          {!broken ? <p className="text-center font-head text-4xl text-deep">click the pig to reveal</p> : (
            <div className="about-rise" style={{ animationDelay: '.6s' }}>
              <h3 className="text-center font-head text-4xl text-deep">AND THIS WEBSITE</h3>
              <ul className="mt-3 list-disc space-y-2 pl-6">
                <li><b>Join or Create:</b> Hop into a public lobby that matches your budget, or start your own.</li>
                <li><b>Locked-In Commitment:</b> Lobbies lock automatically once full or started by the creator—no sudden changes mid-cycle.</li>
                <li><b>Guaranteed Accountability:</b> Every member puts down a security deposit before the match. We hold onto it until the full rotation is finished, ensuring everyone pays their fair share until the very last payout.</li>
              </ul>
              <h3 className="mt-4 text-center font-head text-4xl text-deep">SOLVES IT BY:</h3>
            </div>)}
        </section>
        <section className="min-h-[18rem] overflow-hidden rounded-[2rem] border-[3px] border-brand/70 bg-white/55">
          {broken && <img src={asset('Rectangle 10.png')} alt="Hand dropping a coin into a piggy bank" className="about-rise h-full w-full object-cover" style={{ animationDelay: '.8s' }} />}
        </section>
      </div>

      {!broken && pos && (
        <img ref={hammer} src={asset('hammer.png')} alt="" draggable={false}
          className={`pointer-events-none fixed left-0 top-0 z-[100] w-56 ${hit ? 'hammer-swing' : ''}`}
          style={{ left: pos.x, top: pos.y, transformOrigin: '85% 90%', ...(hit ? {} : { transform: 'translate(-18%,-12%)' }) }} />)}
    </div>
  );
}