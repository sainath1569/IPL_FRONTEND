import { useEffect, useRef, useState } from 'react';
import { TEAMS, TeamMark, moneyStr, reducedMotion, useActive } from './data.jsx';

const PURSE = 12000;
const START = [
  { k: 'RCB', spent: 3240, sq: 9, os: 3 },
  { k: 'MI', spent: 4180, sq: 11, os: 4 },
  { k: 'CSK', spent: 2890, sq: 8, os: 2 },
  { k: 'LSG', spent: 3660, sq: 10, os: 5 },
];
const NAMES = ['Shubman Gill', 'Rashid Khan', 'Suryakumar Yadav', 'Hardik Pandya', 'Travis Head', 'KL Rahul', 'Mohammed Siraj', 'Pat Cummins', 'Yashasvi Jaiswal', 'Kuldeep Yadav', 'Heinrich Klaasen', 'Arshdeep Singh', 'Ravindra Jadeja', 'Mitchell Starc', 'Sanju Samson', 'Axar Patel'];
const OVERSEAS = new Set(['Rashid Khan', 'Travis Head', 'Pat Cummins', 'Heinrich Klaasen', 'Mitchell Starc']);

export default function Scoreboard() {
  const root = useRef(null);
  const active = useActive(root, { threshold: 0.25 });
  const [rows, setRows] = useState(START);
  const [last, setLast] = useState(null);
  const [flash, setFlash] = useState(null);
  const ni = useRef(0);
  const rowsRef = useRef(START);

  useEffect(() => {
    if (!active || reducedMotion()) return undefined;
    const tick = () => {
      const rs = rowsRef.current;
      const idx = Math.floor(Math.random() * rs.length);
      const r = rs[idx];
      let next;
      if (r.spent > PURSE - 1600 || r.sq >= 24) {
        setLast(null);
        next = rs.map((x) => ({ ...x, spent: 2600 + ((Math.random() * 1600) | 0), sq: 7 + ((Math.random() * 4) | 0), os: 2 + ((Math.random() * 3) | 0) }));
      } else {
        const name = NAMES[ni.current++ % NAMES.length];
        const isOs = OVERSEAS.has(name) && r.os < 8;
        const price = Math.round((40 + Math.random() * 1500) / 5) * 5;
        setLast({ name, k: r.k, price });
        setFlash({ k: r.k, n: ni.current });
        next = rs.map((x, j) => (j === idx ? { ...x, spent: x.spent + price, sq: x.sq + 1, os: x.os + (isOs ? 1 : 0) } : x));
      }
      rowsRef.current = next;
      setRows(next);
    };
    const id = setInterval(tick, 1800);
    return () => clearInterval(id);
  }, [active]);

  return (
    <section ref={root} id="board" className="lp-sec" aria-label="The numbers that matter">
      <div className="lp-wrap">
        <header className="lp-sec-head" data-reveal>
          <span className="lp-eyebrow">Purses &amp; squads</span>
          <h2>The numbers that matter</h2>
          <p>Every purse, squad and overseas slot updates the moment the hammer falls. Nobody overspends, nobody sneaks a ninth overseas player in.</p>
        </header>
        <div className="lp-board" data-reveal>
          <div className="lp-board-head">
            <span className="ttl"><i />Friends League 2026 · Live</span>
            <span className="last">{last ? <>Last sold: <b>{last.name}</b> → {TEAMS[last.k].name} · <b>{moneyStr(last.price)}</b></> : 'Waiting for the next sale…'}</span>
          </div>
          {rows.map((r) => {
            const rem = PURSE - r.spent;
            return (
              <div key={r.k} className="lp-brow">
                {flash?.k === r.k && <span key={flash.n} className="lp-brow-flash" aria-hidden="true" />}
                <div className="team"><TeamMark k={r.k} size={44} /><b>{TEAMS[r.k].name}</b></div>
                <div className="purse">
                  <div className="vals"><span>{moneyStr(rem)} left</span><small>{moneyStr(r.spent)} spent</small></div>
                  <div className="bar"><i style={{ width: `${(rem / PURSE) * 100}%` }} /></div>
                </div>
                <div className="stat"><b>{r.sq}</b><small>Squad / 25</small></div>
                <div className="stat"><b>{r.os}/8</b><small>Overseas</small>
                  <div className="slots">{Array.from({ length: 8 }, (_, i) => <span key={i} className={i < r.os ? 'f' : ''} />)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
