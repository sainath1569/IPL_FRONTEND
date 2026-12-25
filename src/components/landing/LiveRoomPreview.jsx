import { useEffect, useRef, useState } from 'react';
import { BrandIcon } from '../BrandMark.jsx';
import { PHOTOS } from './playerPhotos.js';
import { TEAMS, TeamMark, ease, moneyStr, reducedMotion, useActive } from './data.jsx';

const START_TEAMS = [
  { k: 'RCB', rem: 4120 }, { k: 'MI', rem: 3380 }, { k: 'CSK', rem: 5240 },
  { k: 'LSG', rem: 2960 }, { k: 'SRH', rem: 4710 }, { k: 'KKR', rem: 3890 },
];
const LOTS = [
  { n: 'Shubman Gill', i: 'SG', role: 'Batter', c: 'India', set: 'Batters', lot: 12, base: 200, to: 1650, a: 'CSK', b: 'RCB' },
  { n: 'Rashid Khan', i: 'RK', role: 'Bowler', c: 'Afghanistan', set: 'Bowlers', lot: 13, base: 200, to: 1800, a: 'SRH', b: 'MI', os: true },
  { n: 'Hardik Pandya', i: 'HP', role: 'All-rounder', c: 'India', set: 'All-rounders', lot: 14, base: 200, to: 1500, a: 'MI', b: 'LSG' },
];
const STEPS = 9;
const BEAT = 1250;

const startLot = (li) => ({ li, step: 0, bid: LOTS[li].base, lead: null, feed: [], sold: false, at: 0 });

export default function LiveRoomPreview() {
  const root = useRef(null);
  const active = useActive(root, { threshold: 0.2 });
  const [teams, setTeams] = useState(START_TEAMS);
  const [st, setSt] = useState(() => (reducedMotion() ? { ...startLot(0), step: 6, bid: 1200, lead: 'CSK' } : startLot(0)));
  const stRef = useRef(st);
  const timer = useRef(null);
  const [pulse, setPulse] = useState(0);

  useEffect(() => {
    if (!active || reducedMotion()) return undefined;
    const next = () => {
      const s = stRef.current;
      const L = LOTS[s.li];
      let n;
      if (s.step >= STEPS) {
        if (!s.sold) {
          n = { ...s, sold: true };
          setTeams((ts) => ts.map((t) => (t.k === L.a ? { ...t, rem: t.rem - s.bid } : t)));
        } else {
          n = startLot((s.li + 1) % LOTS.length);
        }
      } else {
        const step = s.step + 1;
        const k = step % 2 === STEPS % 2 ? L.a : L.b;
        const bid = step === 1 ? L.base : Math.round((L.base + (L.to - L.base) * ease(step / STEPS)) / 5) * 5;
        n = { ...s, step, bid, lead: k, at: performance.now(), feed: [{ k, bid, id: `${s.li}-${step}` }, ...s.feed].slice(0, 9) };
      }
      stRef.current = n;
      setSt(n);
      setPulse((p) => p + 1);
    };
    timer.current = setInterval(next, BEAT);
    return () => clearInterval(timer.current);
  }, [active]);

  const L = LOTS[st.li];
  const photo = PHOTOS[L.n];
  const lead = st.lead ? TEAMS[st.lead] : null;
  const showLead = st.sold ? L.a : st.lead;

  return (
    <section ref={root} id="room" className="lp-sec" aria-label="Live room preview">
      <div className="lp-wrap">
        <header className="lp-sec-head" data-reveal>
          <span className="lp-eyebrow">The live room</span>
          <h2>One screen. Every team.</h2>
          <p>Put it on the big TV. The player, the price, the clock and every purse, live for the organiser, the teams and anyone watching.</p>
        </header>
        <div className="lp-room-device" data-reveal aria-hidden="true">
          <div className="lp-laptop"><div className="lp-glass">
            <div className="lp-room">
              <div className="lp-room-top">
                <div className="l"><BrandIcon size={16} /><b>Auction Room</b><span>Friends League 2026</span></div>
                <div className="l"><span>38 watching</span><span className="lp-live-badge"><i />LIVE</span></div>
              </div>
              <div className="lp-room-body">
                <div className="lp-room-col side">
                  <div className="lp-room-h">Teams</div>
                  {teams.map((t) => (
                    <div key={t.k} className={`lp-rteam ${t.k === showLead ? 'is-lead' : ''}`}>
                      <TeamMark k={t.k} />
                      <div className="grow"><b>{TEAMS[t.k].name}</b><div className="pbar"><i style={{ width: `${(t.rem / 12000) * 100}%` }} /></div></div>
                      <span className="amt">{moneyStr(t.rem).replace('₹', '')}</span>
                    </div>
                  ))}
                </div>
                <div className="lp-room-col lp-stage">
                  <span key={pulse} className="lp-stage-glow" />
                  <div className="st-lot">{L.set} · Lot {L.lot} of 240</div>
                  <div className="st-player">
                    {photo ? <img className="st-photo" src={photo.src} alt="" loading="lazy" decoding="async" /> : <div className="st-mono">{L.i}</div>}
                    <div><div className="st-name">{L.n}</div><div className="st-tags"><span>{L.role}</span><span>{L.c}</span><span>{L.os ? 'Overseas' : 'Capped'}</span></div></div>
                  </div>
                  <div className="st-bid"><span className="rs">₹</span>{moneyStr(st.bid).replace('₹', '')}</div>
                  <div className="st-lead">
                    {st.sold ? <><TeamMark k={L.a} />Sold to {TEAMS[L.a].name}</>
                      : lead ? <><TeamMark k={st.lead} />{lead.name} lead</> : 'Opening at base price'}
                  </div>
                  <div className="st-timer"><i key={`${st.li}-${st.step}-${st.sold}`} className={st.step && !st.sold ? 'is-run' : ''} /></div>
                  <div className="st-actions"><span className="ui-btn">Unsold</span><span className="ui-btn red">Sell</span></div>
                  <div className={`st-stamp ${st.sold ? 'is-on' : ''}`}>SOLD</div>
                </div>
                <div className="lp-room-col side">
                  <div className="lp-room-h">Bids</div>
                  {st.feed.map((f) => (
                    <div key={f.id} className="lp-feed-item"><span><TeamMark k={f.k} /><small>just now</small></span><b>{moneyStr(f.bid)}</b></div>
                  ))}
                </div>
              </div>
            </div>
          </div></div>
          <div className="lp-laptop-base" />
        </div>
      </div>
    </section>
  );
}
