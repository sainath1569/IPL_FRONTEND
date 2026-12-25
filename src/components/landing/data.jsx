import { useEffect, useRef, useState } from 'react';

// Team logos: the franchises' own marks (from their Wikipedia articles), shown to describe fan auctions.
const LOGOS = import.meta.glob('../../assets/teams/*.png', { eager: true, import: 'default' });
const logoOf = (k) => LOGOS[`../../assets/teams/${k.toLowerCase()}.png`];
export const TEAMS = {
  RCB: { name: 'Royal Challengers Bengaluru', c: '#d11f2f' },
  SRH: { name: 'Sunrisers Hyderabad', c: '#f26b1d' },
  MI: { name: 'Mumbai Indians', c: '#2f6fe4' },
  CSK: { name: 'Chennai Super Kings', c: '#f9cd05', ink: '#1a1300' },
  KKR: { name: 'Kolkata Knight Riders', c: '#6d3fb8' },
  LSG: { name: 'Lucknow Super Giants', c: '#14a3c7' },
  DC: { name: 'Delhi Capitals', c: '#2448a8' },
  GT: { name: 'Gujarat Titans', c: '#4a6fa5' },
  RR: { name: 'Rajasthan Royals', c: '#e73895' },
  PBKS: { name: 'Punjab Kings', c: '#dd1f2d' },
};

/** The visitor bids as this team in the "On the block" demo, so it never appears as an automatic bidder there. */
export const YOU = 'MI';

// final = where the two automatic bidders stop. a / b = who fights for the player.
export const BLOCK_PLAYERS = [
  { name: 'Virat Kohli', ini: 'VK', role: 'Batter', country: 'India', set: 'Marquee', lot: 1, base: 200, final: 2100, a: 'RCB', b: 'SRH', win: 'RCB' }, // Kohli always goes to RCB, even if the visitor bids
  { name: 'Rohit Sharma', ini: 'RS', role: 'Batter', country: 'India', set: 'Marquee', lot: 2, base: 200, final: 1630, a: 'MI', b: 'CSK', win: 'MI' }, // Rohit always goes to Mumbai Indians
  { name: 'Jasprit Bumrah', ini: 'JB', role: 'Bowler', country: 'India', set: 'Marquee', lot: 3, base: 200, final: 1800, a: 'SRH', b: 'DC' },
  { name: 'Rishabh Pant', ini: 'RP', role: 'Wicketkeeper', country: 'India', set: 'Marquee', lot: 4, base: 200, final: 2700, a: 'LSG', b: 'GT' },
];

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Amount in lakhs → { v: '21', u: 'Cr' } */
export function moneyBits(l) {
  if (l >= 100) {
    const c = l / 100;
    return { v: Number.isInteger(c) ? String(c) : String(Number(c.toFixed(2))), u: 'Cr' };
  }
  return { v: String(Math.round(l)), u: 'L' };
}
export const moneyStr = (l) => { const m = moneyBits(l); return `₹${m.v} ${m.u}`; };

/** IPL-style bid increments, in lakhs. */
export const increment = (p) => (p < 100 ? 5 : p < 200 ? 10 : p < 500 ? 20 : 25);

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** True while the element is on screen and the tab is visible. */
export function useActive(ref, { threshold = 0.2, rootMargin = '0px' } = {}) {
  const [seen, setSeen] = useState(false);
  const [shown, setShown] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible');
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold, rootMargin });
    io.observe(el);
    const vis = () => setShown(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, [ref, threshold, rootMargin]);
  return seen && shown;
}

/** Adds .is-in to every [data-reveal] inside the root once it scrolls into view. */
export function useReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduced = reducedMotion();
    const io = reduced ? null : new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    const seen = new WeakSet();
    const scan = () => root.querySelectorAll('[data-reveal]').forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      if (reduced) el.classList.add('is-in'); else io.observe(el);
    });
    scan();
    // sections that render later (e.g. live auctions after their fetch) get picked up too
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); io?.disconnect(); };
  }, [rootRef]);
}

export function useLatest(v) {
  const r = useRef(v);
  r.current = v;
  return r;
}

export function TeamMark({ k, size }) {
  const T = TEAMS[k];
  const logo = logoOf(k);
  const dim = size ? { width: size, height: size } : null;
  if (logo) return <span className="lp-mk lp-mk-logo" style={dim} title={T.name}><img src={logo} alt={k} loading="lazy" decoding="async" /></span>;
  return <span className="lp-mk" style={{ background: T.c, color: T.ink || '#fff', ...dim }}>{k}</span>;
}
