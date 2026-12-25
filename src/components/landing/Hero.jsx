import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, ChevronDown } from 'lucide-react';
import GavelHero from '../three/GavelHero.jsx';
import { flow } from './FlowBackground.jsx';
import { reducedMotion, useActive } from './data.jsx';

const PHASES = ['GOING ONCE.', 'GOING TWICE.', 'SOLD.'];
const HOLD = [2300, 2100, 2800];   // ms each phrase stays up
const TYPE_MS = 55;                // per character, deleting and typing
const IMPACT_MS = 1054;            // GavelHero: 1700 ms strike, head meets block at 62%

/** Characters to delete/type to get from one phrase to the next (shared prefix stays). */
function morphFrames(from, to) {
  let k = 0;
  while (k < from.length && k < to.length && from[k] === to[k]) k++;
  const out = [];
  for (let i = from.length - 1; i >= k; i--) out.push(from.slice(0, i));
  for (let i = k + 1; i <= to.length; i++) out.push(to.slice(0, i));
  return out;
}

export function CodeJoin() {
  const navigate = useNavigate();
  const [chars, setChars] = useState(['', '', '', '', '', '']);
  const refs = useRef([]);
  const clean = (s) => s.replace(/[^a-z0-9]/gi, '').toUpperCase();
  const setAt = (i, v) => setChars((c) => c.map((x, j) => (j === i ? v : x)));
  const submit = (e) => {
    e.preventDefault();
    const code = chars.join('');
    if (code.length === 6) navigate(`/a/${code}`);
    else refs.current[chars.findIndex((c) => !c)]?.focus();
  };
  return (
    <form className="lp-code" onSubmit={submit} aria-label="Join an auction with a code">
      <label htmlFor="lp-c0">Have a code? Join an auction</label>
      <div className="lp-code-row">
        {chars.map((ch, i) => (
          <input
            key={i}
            id={i === 0 ? 'lp-c0' : undefined}
            ref={(el) => { refs.current[i] = el; }}
            value={ch}
            maxLength={2}
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-label={`Code character ${i + 1}`}
            onChange={(e) => {
              const v = clean(e.target.value).slice(-1);
              setAt(i, v);
              if (v && i < 5) refs.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !ch && i > 0) refs.current[i - 1]?.focus();
              if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
              if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
            }}
            onPaste={(e) => {
              const t = clean(e.clipboardData.getData('text') || '').slice(0, 6);
              if (!t) return;
              e.preventDefault();
              setChars((c) => c.map((x, j) => t[j] ?? (j < t.length ? '' : x)));
              refs.current[Math.min(5, t.length)]?.focus();
            }}
          />
        ))}
        <button type="submit" className="lp-btn lp-btn-glass lp-join">Join<ArrowRight aria-hidden="true" /></button>
      </div>
    </form>
  );
}

export default function Hero() {
  const root = useRef(null);
  const gavel = useRef(null);
  const active = useActive(root, { threshold: 0.35 });
  const [text, setText] = useState(PHASES[0]);
  const [sold, setSold] = useState(false);
  const strong = useRef(false); // full flash for SOLD, a softer one for the calls

  // Timed headline: GOING ONCE → GOING TWICE → SOLD (the gavel lands as each phrase completes), then round again.
  useEffect(() => {
    if (!active || reducedMotion()) return undefined;
    let alive = true;
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(() => alive && fn(), ms));
    let phase = 0;
    const run = () => {
      const next = (phase + 1) % PHASES.length;
      const frames = morphFrames(PHASES[phase], PHASES[next]);
      const typeEnd = frames.length * TYPE_MS;
      frames.forEach((f, i) => at((i + 1) * TYPE_MS, () => { setText(f); if (next !== 2) setSold(false); }));
      // Start the swing so the head meets the block the moment the phrase is complete.
      at(Math.max(0, typeEnd - IMPACT_MS), () => { strong.current = next === 2; gavel.current?.strike(); });
      at(typeEnd, () => {
        if (next === 2) setSold(true);
        phase = next;
        at(HOLD[next], run);
      });
    };
    at(HOLD[0], run);
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, [active]);


  const lines = text.split(' ');
  return (
    <section ref={root} id="hero" className="lp-hero" aria-label="Introduction">
      <div className="lp-hero-copy">
        <h2 className="lp-headline" aria-label="Going once. Going twice. Sold.">
          <span aria-hidden="true" className={sold ? 'is-sold' : ''}>
            {lines.map((l, i) => <span key={i} className="lp-hl-line">{l}{i === lines.length - 1 && <i className="lp-caret" />}</span>)}
          </span>
        </h2>
        <p className="lp-lead">
          Run a live cricket player auction with your friends. Teams bid from their phones, the app keeps every purse honest,
          and the hammer falls on your call.
        </p>
      </div>
      <div className="lp-hero-gavel">
        <GavelHero ref={gavel} onImpact={() => { flow.pulse = strong.current ? 1 : 0.45; }} />
      </div>
      <div className="lp-hero-meta"><span><b>Free</b> to run</span><span><b>2–16</b> teams</span><span>Excel in, Excel out</span></div>
      <a href="#block" className="lp-scroll-cue" aria-label="Scroll to the next section"><span><ChevronDown /></span></a>
    </section>
  );
}
