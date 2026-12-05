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
    return () => {
      window.removeEventListener('mousemove', move);
      document.removeEventListener('mouseleave', leave);
      document.body.style.cursor = '';
    };
  }, [broken]);

  const smash = () => {
    if (broken || hit) return;
    setHit(true);
    setTimeout(() => {
      setBroken(true);
      setHit(false);
    }, 260);
  };

  const f = (n) => ({ fontSize: `${n}cqw` });

  return (
    <div
      className="min-h-screen w-full"
      style={{
        background: 'linear-gradient(180deg, #FFFFFF 16%, #BB8ED1 76%)',
      }}
    >
      <div
        className="mx-auto w-[calc(100vw-2rem)] max-w-[920px] pb-[6cqw]"
        style={{ containerType: 'inline-size' }}
      >
        <style>{CSS}</style>

        {/* Hero Stage */}
        <div className="relative" style={{ height: '62cqw' }}>
          <h1
            className={`pointer-events-none absolute inset-x-0 select-none whitespace-nowrap text-center font-head transition-colors duration-700 ${
              broken ? 'text-deep' : 'text-brand/80'
            }`}
            style={{ top: '1.5cqw', fontSize: '20.5cqw', lineHeight: 0.85 }}
          >
            ABOUT US
          </h1>

          {!broken && (
            <img
              src={asset('pig-whole.png')}
              alt="Piggy bank — click to break it"
              onClick={smash}
              draggable={false}
              className={`absolute cursor-none ${hit ? 'pig-shake' : ''}`}
              style={{
                left: '14.5cqw',
                top: '11cqw',
                width: '74cqw',
                maxWidth: 'none',
              }}
            />
          )}

          {broken && (
            <>
              <div
                className="pointer-events-none absolute inset-x-0 flex justify-center"
                style={{ top: '4.5cqw' }}
              >
                <img
                  src={asset('pig-broken.png')}
                  alt=""
                  draggable={false}
                  className="pig-burst"
                  style={{
                    width: '91cqw',
                    maxWidth: 'none',
                  }}
                />
              </div>

              <div
                className="about-rise relative z-10 text-center"
                style={{
                  marginLeft: '41cqw',
                  paddingTop: '20.5cqw',
                  width: '46cqw',
                  animationDelay: '.35s',
                }}
              >
                <h2
                  className="font-head leading-[1.05] text-deep"
                  style={f(2.2)}
                >
                  Keep the Tradition. Lose the Risk.
                </h2>
                <p
                  className="mt-[0.75cqw] text-center font-hand leading-[1.24] text-deep/90"
                  style={f(1.42)}
                >
                  As Filipinos, we know the power of <i>paluwagan</i>. Pooling
                  weekly or monthly contributions with a group is one of the best
                  ways to reach your financial goals faster. We also know the
                  biggest headache: <i>takbuhan</i>—when someone takes their
                  payout early and stops contributing.
                </p>
                <p
                  className="mt-[0.85cqw] font-bold leading-[1.12] text-deep"
                  style={f(1.32)}
                >
                  by: Ralph Yan
                  <br />
                  BSIT-3A
                </p>
              </div>
            </>
          )}
        </div>

        {/* Bottom Cards Grid */}
        <div
          className="mx-auto grid grid-cols-2"
          style={{
            width: '93cqw',
            gap: '2.4cqw',
            height: '25.5cqw',
          }}
        >
          <section
            className="flex flex-col justify-center overflow-hidden border-brand/70 bg-white/55"
            style={{
              borderWidth: '0.35cqw',
              borderRadius: '2.6cqw',
              padding: '1.6cqw 2.4cqw',
            }}
          >
            {!broken ? (
              <p className="text-center font-head text-deep" style={f(2.4)}>
                click the pig to
                <br />
                reveal
              </p>
            ) : (
              <div className="about-rise" style={{ animationDelay: '.6s' }}>
                <h3
                  className="text-center font-head text-deep"
                  style={f(2.35)}
                >
                  AND THIS WEBSITE
                </h3>
                <ul
                  className="list-disc leading-[1.26] text-deep"
                  style={{
                    ...f(1.2),
                    margin: '0.7cqw 0 0.7cqw',
                    paddingLeft: '1.8cqw',
                  }}
                >
                  <li>
                    <b>Join or Create:</b> Hop into a public lobby that matches
                    your budget, or start your own.
                  </li>
                  <li>
                    <b>Locked-In Commitment:</b> Lobbies lock automatically once
                    full or started by the creator—no sudden changes mid-cycle.
                  </li>
                  <li>
                    <b>Guaranteed Accountability:</b> Every member puts down a
                    security deposit before the match. We hold onto it until the
                    full rotation is finished, ensuring everyone pays their fair
                    share until the very last payout.
                  </li>
                </ul>
                <h3
                  className="text-center font-head text-deep"
                  style={f(2.35)}
                >
                  SOLVES IT BY:
                </h3>
              </div>
            )}
          </section>

          <section
            className="overflow-hidden border-brand/70 bg-white/55"
            style={{
              borderWidth: '0.35cqw',
              borderRadius: '2.6cqw',
            }}
          >
            {broken && (
              <img
                src={asset('piggy-bank.png')}
                alt="Hand dropping a coin into a piggy bank"
                className="about-rise h-full w-full object-cover"
                style={{ animationDelay: '.8s' }}
              />
            )}
          </section>
        </div>

        {/* Custom Hammer Cursor */}
        {!broken && pos && (
          <img
            ref={hammer}
            src={asset('hammer.png')}
            alt=""
            draggable={false}
            className={`pointer-events-none fixed left-0 top-0 z-[100] ${
              hit ? 'hammer-swing' : ''
            }`}
            style={{
              left: pos.x,
              top: pos.y,
              width: '285px',
              transformOrigin: '85% 90%',
              ...(hit ? {} : { transform: 'translate(-28%,-26%)' }),
            }}
          />
        )}
      </div>
    </div>
  );
}