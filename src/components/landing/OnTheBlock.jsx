import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Gavel } from 'lucide-react';
import { GavelSvg } from '../Loader.jsx';
import { flow } from './FlowBackground.jsx';
import { PHOTOS } from './playerPhotos.js';
import { BLOCK_PLAYERS, TEAMS, YOU, increment, moneyBits, moneyStr, reducedMotion, useActive, TeamMark } from './data.jsx';

const CLOCK = 600;       // the countdown after each bid (each player is on screen ~3 s)
const OPEN_DELAY = 250;  // first bid after the player comes up
const SOLD_HOLD = 1000;  // SOLD stays up before the next player
const RING = 144.5;      // 2πr for r = 23

const rand = (a, b) => a + Math.random() * (b - a);

function freshSim(i) {
  const P = BLOCK_PLAYERS[i];
  return { i, price: P.base, leader: null, bids: [], phase: 'open', nextAt: 0, deadline: Infinity, soldAt: 0, lastAuto: P.b, youIn: false };
}

/**
 * The live broadcast of one lot, on a clock (not on scroll): automatic bids every 0.3–0.4 s, about 3 s per player, the countdown, the hammer,
 * SOLD, a pause, the next player. The visitor can bid as Mumbai Indians, which resets the clock like the real room.
 */
export default function OnTheBlock() {
  const root = useRef(null);
  const active = useActive(root, { threshold: 0.3 });
  const reduced = useRef(reducedMotion()).current;
  const [sim, setSim] = useState(() => freshSim(0));
  const simRef = useRef(sim);
  const ringFg = useRef(null);
  const ringT = useRef(null);
  const ringEl = useRef(null);
  const [hammer, setHammer] = useState(0);

  const commit = useCallback((s) => { simRef.current = s; setSim(s); }, []);

  const goTo = useCallback((i, now = performance.now()) => {
    const s = freshSim((i + BLOCK_PLAYERS.length) % BLOCK_PLAYERS.length);
    s.nextAt = now + OPEN_DELAY;
    commit(s);
  }, [commit]);

  const place = useCallback((s, team, now) => {
    const P = BLOCK_PLAYERS[s.i];
    let price;
    if (!s.leader) price = P.base;
    else if (team === YOU) price = s.price + increment(s.price);
    else {
      // Automatic bidders jump a few increments at a time so a lot runs ~5 bids, and stop exactly at their limit.
      const per = (P.final - P.base) / 4;
      const steps = Math.max(1, Math.round((per * rand(0.6, 1.4)) / increment(s.price)));
      price = Math.min(P.final, s.price + steps * increment(s.price));
      if (price <= s.price) price = s.price + increment(s.price);
      if (P.win) {
        // a fixed winner: the other bidder never reaches the final price, the winner always tops the visitor
        if (team !== P.win) price = Math.min(price, P.final - increment(P.final));
        else if (s.leader === YOU || price >= P.final - increment(P.final)) price = Math.max(price, Math.max(P.final, s.price + increment(s.price)));
      }
    }
    const next = { ...s, price, leader: team, phase: 'bidding', deadline: now + CLOCK, bids: [{ team, price, id: now }, ...s.bids].slice(0, 8) };
    if (team === YOU) next.youIn = true; else next.lastAuto = team;
    // Automatic bidders answer while the price is under their limit (and always answer the visitor once they're in it).
    next.nextAt = price < P.final || (P.win && team === YOU) ? now + rand(280, 340) : 0;
    return next;
  }, []);

  // The clock: one rAF loop while the section is on screen and the tab is visible.
  useEffect(() => {
    if (!active || reduced) return undefined;
    let raf = 0;
    let pausedFor = 0;
    const resumeAt = performance.now();
    const s0 = simRef.current;
    if (s0.pausedAt) pausedFor = resumeAt - s0.pausedAt;
    if (pausedFor) {
      const shift = (t) => (t && Number.isFinite(t) ? t + pausedFor : t);
      commit({ ...s0, nextAt: shift(s0.nextAt), deadline: shift(s0.deadline), soldAt: shift(s0.soldAt), pausedAt: 0 });
    } else if (s0.phase === 'open' && !s0.nextAt) {
      commit({ ...s0, nextAt: resumeAt + OPEN_DELAY });
    }
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      let s = simRef.current;
      const P = BLOCK_PLAYERS[s.i];
      if (s.phase === 'sold') {
        if (now - s.soldAt > SOLD_HOLD) goTo(s.i + 1, now);
      } else {
        if (s.nextAt && now >= s.nextAt) {
          const team = P.win && P.win !== YOU && s.leader === YOU ? P.win : !s.leader ? P.a : s.leader === P.a ? P.b : s.leader === P.b ? P.a : (s.lastAuto === P.a ? P.b : P.a);
          s = place(s, team, now);
          commit(s);
        } else if (s.leader && now >= s.deadline) {
          commit({ ...s, phase: 'sold', soldAt: now, nextAt: 0 });
          setHammer((h) => h + 1);
          setTimeout(() => { flow.pulse = 0.9; }, 760);
        }
      }
      // Ring: drains over the clock after each bid.
      const cur = simRef.current;
      const rem = cur.phase === 'sold' ? 0 : Number.isFinite(cur.deadline) ? Math.max(0, (cur.deadline - now) / CLOCK) : 1;
      if (ringFg.current) ringFg.current.setAttribute('stroke-dashoffset', String(RING * (1 - rem)));
      if (ringT.current) ringT.current.textContent = String(Math.ceil(rem * (CLOCK / 1000)));
      ringEl.current?.classList.toggle('is-hot', rem < 0.4 && cur.phase !== 'sold');
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      simRef.current = { ...simRef.current, pausedAt: performance.now() };
    };
  }, [active, reduced, commit, goTo, place]);

  const P = BLOCK_PLAYERS[sim.i];
  const photo = PHOTOS[P.name];
  const sold = sim.phase === 'sold';
  const lead = sim.leader ? TEAMS[sim.leader] : null;
  const m = moneyBits(sim.price);
  const youLead = sim.leader === YOU;
  const nextBid = sim.leader ? sim.price + increment(sim.price) : sim.price;
  const wonByYou = sold && youLead && sim.youIn;

  const bid = () => {
    if (sold || youLead) return;
    const now = performance.now();
    commit(place(simRef.current, YOU, now));
  };
  const nav = (d) => {
    const i = sim.i + d;
    goTo(i);
    if (!active || reduced) simRef.current = { ...simRef.current, nextAt: 0 };
  };

  return (
    <section ref={root} id="block" className="lp-block" aria-label="On the block">
      <div className="lp-wrap">
        <div className="lp-block-top">
          <div className="lp-bug"><span className="lp-live"><i />LIVE</span><span className="lp-lot">Lot {String(P.lot).padStart(2, '0')} · {P.set}</span></div>
        </div>

        <div className="lp-block-grid">
          <figure className="lp-pcard" key={P.name}>
            <span className="lp-pcard-stripe" style={{ background: lead ? lead.c : 'rgba(243,236,226,.25)' }} />
            {photo
              ? <img className="lp-pcard-photo" src={photo.src} alt={P.name} width="560" height="700" loading="eager" decoding="async" />
              : <div className="lp-pcard-ini" aria-hidden="true">{P.ini}</div>}
            <figcaption className="lp-pcard-meta">
              <span className="lp-pcard-set">{P.set} · {String(P.lot).padStart(2, '0')}</span>
              <span className="lp-pcard-name">{P.name}</span>
              <span className="lp-tags"><span>{P.role}</span><span>{P.country}</span><span>Capped</span></span>
            </figcaption>
            <span className={`lp-stamp ${sold ? 'is-on' : ''}`} aria-hidden={!sold}>SOLD</span>
          </figure>

          <div className="lp-price-side">
            <div className="lp-price-label">
              <svg ref={ringEl} className="lp-ring" viewBox="0 0 54 54" aria-hidden="true">
                <circle className="bg" cx="27" cy="27" r="23" />
                <circle ref={ringFg} className="fg" cx="27" cy="27" r="23" strokeDasharray={RING} strokeDashoffset="0" />
                <text ref={ringT} x="27" y="27">{CLOCK / 1000}</text>
              </svg>
              <span className="lp-eyebrow">{sold ? (wonByYou ? 'Sold to you' : `Sold to ${lead?.name}`) : 'Current bid'}</span>
              {sold && <GavelSvg key={hammer} size={44} animate="once" className="lp-mini-gavel" />}
            </div>
            <div className="lp-price">
              <span className="rs">₹</span>{m.v}<small>{m.u}</small>
            </div>
            <div className="lp-lower">
              <span className="sw" style={{ background: lead ? lead.c : 'rgba(243,236,226,.2)' }} />
              <div className="lt">
                <small>{sold ? 'Sold to' : sim.leader ? 'Leading' : 'Opening at base price'}</small>
                <b>{lead ? lead.name : 'Waiting for the first bid'}{youLead && sim.youIn ? ' (you)' : ''}</b>
              </div>
              <span className="code3" style={lead ? { background: lead.c, color: lead.ink || '#fff' } : undefined}>{sim.leader || '—'}</span>
            </div>
            <div className="lp-bid-row">
              <button type="button" className="lp-btn lp-btn-red lp-btn-lg lp-bid" onClick={bid} disabled={sold || youLead}>
                <Gavel aria-hidden="true" />
                {sold ? 'Hammer down' : youLead ? 'You lead' : `Bid ${moneyStr(nextBid)}`}
              </button>
              <span className="lp-bid-as"><TeamMark k={YOU} /> You’re bidding as <b>{TEAMS[YOU].name}</b></span>
            </div>
            <div className="lp-block-nav">
              <button type="button" className="lp-icon-btn" onClick={() => nav(-1)} aria-label="Previous player"><ChevronLeft /></button>
              <div className="lp-dots" role="tablist" aria-label="Players">
                {BLOCK_PLAYERS.map((p, i) => (
                  <button key={p.name} type="button" role="tab" aria-selected={i === sim.i} aria-label={p.name} className={i === sim.i ? 'is-on' : ''} onClick={() => goTo(i)} />
                ))}
              </div>
              <button type="button" className="lp-icon-btn" onClick={() => nav(1)} aria-label="Next player"><ChevronRight /></button>
            </div>
            <div className="lp-base-line">Base price <b>{moneyStr(P.base)}</b> · {P.role} · {P.country}</div>
          </div>
        </div>
      </div>

      <div className="lp-ticker" aria-hidden="true">
        <span className="lp-ticker-tag">BIDS</span>
        <div className="lp-ticker-rail">
          <div className="lp-ticker-track">
            {[0, 1].map((copy) => (
              <span key={copy} className="lp-ticker-set">
                {sim.bids.length
                  ? sim.bids.map((b, j) => <span key={b.id} className={j === 0 ? 'is-lead' : ''}><em>{b.team}</em> {moneyStr(b.price)}</span>)
                  : <span><em>{P.name.toUpperCase()}</em> opens at {moneyStr(P.base)}</span>}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
