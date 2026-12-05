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

  const f = (n) => ({ fontSize: `${n}cqw` });
  return (
    <div className="relative left-1/2 w-[calc(100vw-2rem)] max-w-page -translate-x-1/2 pb-10" style={{ containerType: 'inline-size' }}>
      <style>{CSS}</style>
      <div className="relative" style={{ height: '64cqw' }}>
        <h1 className={`absolute inset-x-0 top-0 select-none whitespace-nowrap text-center font-head transition-colors duration-700 ${broken ? 'text-deep' : 'text-brand/80'}`} style={{ fontSize: '21.5cqw', lineHeight: 0.85 }}>ABOUT US</h1>
        {!broken && (
          <img src={asset('pig-whole.png')} alt="Piggy bank — click to break it" onClick={smash} draggable={false}
            className={`absolute ${hit ? 'pig-shake' : ''}`} style={{ left: '1.4cqw', top: '1.4cqw', width: '110.4cqw', maxWidth: 'none' }} />)}
        {broken && (<>
          <img src={asset('pig-broken.png')} alt="" draggable={false} className="pig-burst absolute" style={{ left: '-1cqw', top: '0.3cqw', width: '114.4cqw', maxWidth: 'none' }} />
          <div className="about-rise absolute text-center" style={{ left: '40cqw', top: '19cqw', width: '56cqw', animationDelay: '.35s' }}>
            <h2 className="font-head text-deep" style={f(3.4)}>Keep the Tradition. Lose the Risk.</h2>
            <p className="mt-[1.4cqw] text-center font-hand leading-snug" style={f(2.1)}>As Filipinos, we know the power of <i>paluwagan</i>. Pooling weekly or monthly contributions with a group is one of the best ways to reach your financial goals faster. We also know the biggest headache: <i>takbuhan</i>—when someone takes their payout early and stops contributing.</p>
            <p className="mt-[1.4cqw] font-bold" style={f(2)}>by: Ralph Yan<br />BSIT-3A</p>
          </div>
        </>)}
      </div>

      <div className="grid grid-cols-2" style={{ width: '112cqw', marginLeft: '-6cqw', gap: '2.9cqw', height: '32cqw' }}>
        <section className="flex flex-col justify-center overflow-hidden border-brand/70 bg-white/55" style={{ borderWidth: '0.5cqw', borderRadius: '4cqw', padding: '2cqw 3cqw' }}>
          {!broken ? <p className="text-center font-head text-deep" style={f(3.3)}>click the pig to reveal</p> : (
            <div className="about-rise" style={{ animationDelay: '.6s' }}>
              <h3 className="text-center font-head text-deep" style={f(3.6)}>AND THIS WEBSITE</h3>
              <ul className="list-disc leading-snug" style={{ ...f(1.75), margin: '1cqw 0 0.8cqw', paddingLeft: '2.4cqw' }}>
                <li><b>Join or Create:</b> Hop into a public lobby that matches your budget, or start your own.</li>
                <li><b>Locked-In Commitment:</b> Lobbies lock automatically once full or started by the creator—no sudden changes mid-cycle.</li>
                <li><b>Guaranteed Accountability:</b> Every member puts down a security deposit before the match. We hold onto it until the full rotation is finished, ensuring everyone pays their fair share until the very last payout.</li>
              </ul>
              <h3 className="text-center font-head text-deep" style={f(3.6)}>SOLVES IT BY:</h3>
            </div>)}
        </section>
        <section className="overflow-hidden border-brand/70 bg-white/55" style={{ borderWidth: '0.5cqw', borderRadius: '4cqw' }}>
          {broken && <img src={asset('piggy-bank.png')} alt="Hand dropping a coin into a piggy bank" className="about-rise h-full w-full object-cover" style={{ animationDelay: '.8s' }} />}
        </section>
      </div>

      {!broken && pos && (
        <img ref={hammer} src={asset('hammer.png')} alt="" draggable={false}
          className={`pointer-events-none fixed left-0 top-0 z-[100] ${hit ? 'hammer-swing' : ''}`}
          style={{ left: pos.x, top: pos.y, width: '35.7cqw', transformOrigin: '85% 90%', ...(hit ? {} : { transform: 'translate(-28%,-26%)' }) }} />)}
    </div>
  );
}