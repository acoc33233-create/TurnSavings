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

  // =========================================================================
  // SIZING CONTROLS — Adjust these numbers to enlarge or shrink elements
  // =========================================================================
  const SIZE = {
    containerMaxWidth: '1300px', // Overall stage width
    heroHeight: '58cqw', // Height of the ABOUT US + pig area
    titleFont: 20.5, // "ABOUT US" font size in cqw
    wholePigWidth: 80, // Whole pig width in cqw
    wholePigTop: 8.5, // Whole pig vertical offset in cqw
    brokenPigWidth: 94, // Broken pig width in cqw
    brokenPigTop: 2.5, // Broken pig vertical offset in cqw
    storyLeft: 33, // Story text block left offset in cqw (26 = dead-center for width: 48)
    storyTop: 15.5, // Story text block top padding in cqw
    storyWidth: 48, // Story text block width in cqw
    storyHeading: 2.45, // "Keep the Tradition. Lose the Risk." font size in cqw
    storyBody: 1.55, // Story paragraph font size in cqw
    storyAuthor: 1.45, // "by: Ralph Yan / BSIT-3A" font size in cqw
    cardsTopMargin: '5cqw', // Extra top spacing so cards appear only when scrolled
    cardsWidth: 96, // Bottom 2-card grid width in cqw
    cardsHeight: 28, // Bottom 2-card grid height in cqw
    cardsGap: 2.6, // Gap between left and right cards in cqw
    promptFont: 2.75, // "click the pig to reveal" font size in cqw
    cardHeading: 2.55, // "AND THIS WEBSITE" / "SOLVES IT BY:" font size in cqw
    cardListFont: 1.32, // Bullet list font size in cqw
    hammerWidth: '275px', // Custom hammer cursor width
  };
  // =========================================================================

  return (
    <div
      className="relative left-1/2 w-[calc(100vw-2rem)] -translate-x-1/2 pb-[8cqw]"
      style={{ maxWidth: SIZE.containerMaxWidth, containerType: 'inline-size' }}
    >
      <style>{CSS}</style>

      {/* Hero Stage */}
      <div className="relative" style={{ height: SIZE.heroHeight }}>
        <h1
          className={`pointer-events-none absolute inset-x-0 top-0 select-none whitespace-nowrap text-center font-head transition-colors duration-700 ${
            broken ? 'text-deep' : 'text-brand/80'
          }`}
          style={{ fontSize: `${SIZE.titleFont}cqw`, lineHeight: 0.86 }}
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
              left: `${(100 - SIZE.wholePigWidth) / 2}cqw`,
              top: `${SIZE.wholePigTop}cqw`,
              width: `${SIZE.wholePigWidth}cqw`,
              maxWidth: 'none',
            }}
          />
        )}

        {broken && (
          <>
            <img
              src={asset('pig-broken.png')}
              alt=""
              draggable={false}
              className="pig-burst pointer-events-none absolute"
              style={{
                left: `${(100 - SIZE.brokenPigWidth) / 2}cqw`,
                top: `${SIZE.brokenPigTop}cqw`,
                width: `${SIZE.brokenPigWidth}cqw`,
                maxWidth: 'none',
              }}
            />

            <div
              className="about-rise relative z-10 text-center"
              style={{
                marginLeft: `${SIZE.storyLeft}cqw`,
                paddingTop: `${SIZE.storyTop}cqw`,
                width: `${SIZE.storyWidth}cqw`,
                animationDelay: '.35s',
              }}
            >
              <h2
                className="font-head leading-[1.05] text-deep"
                style={f(SIZE.storyHeading)}
              >
                Keep the Tradition. Lose the Risk.
              </h2>
              <p
                className="mt-[0.8cqw] text-center font-hand leading-[1.25] text-deep/90"
                style={f(SIZE.storyBody)}
              >
                As Filipinos, we know the power of <i>paluwagan</i>. Pooling
                weekly or monthly contributions with a group is one of the best
                ways to reach your financial goals faster. We also know the
                biggest headache: <i>takbuhan</i>—when someone takes their payout
                early and stops contributing.
              </p>
              <p
                className="mt-[0.9cqw] font-bold leading-[1.12] text-deep"
                style={f(SIZE.storyAuthor)}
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
          marginTop: SIZE.cardsTopMargin,
          width: `${SIZE.cardsWidth}cqw`,
          gap: `${SIZE.cardsGap}cqw`,
          height: `${SIZE.cardsHeight}cqw`,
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
            <p
              className="text-center font-head leading-[1.1] text-deep"
              style={f(SIZE.promptFont)}
            >
              click the pig to
              <br />
              reveal
            </p>
          ) : (
            <div className="about-rise" style={{ animationDelay: '.6s' }}>
              <h3
                className="text-center font-head text-deep"
                style={f(SIZE.cardHeading)}
              >
                AND THIS WEBSITE
              </h3>
              <ul
                className="list-disc leading-[1.26] text-deep"
                style={{
                  ...f(SIZE.cardListFont),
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
                style={f(SIZE.cardHeading)}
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
            width: SIZE.hammerWidth,
            transformOrigin: '85% 90%',
            ...(hit ? {} : { transform: 'translate(-28%,-26%)' }),
          }}
        />
      )}
    </div>
  );
}