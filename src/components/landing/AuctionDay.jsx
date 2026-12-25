import { useEffect, useRef, useState } from 'react';
import { TeamMark } from './data.jsx';

const Field = ({ k, v }) => <div className="ui-field"><small>{k}</small><b>{v}</b></div>;
const Xl = ({ children, small }) => <div className={`ui-xl ${small ? 'is-small' : ''}`}><i>XLS</i>{children}</div>;

const SCREENS = [
  {
    n: '01', h: 'Create', p: 'Name the auction, set the purse and squad rules, and upload your player list from Excel. Prices in lakhs or crores both work.',
    ui: (
      <>
        <div className="ui-top"><b>New auction</b><span>Step 2 of 4 · Rules</span></div>
        <p className="ui-h">Friends League 2026</p>
        <div className="ui-row"><Field k="Purse per team" v="₹120 Cr" /><Field k="Squad size" v="18 – 25" /><Field k="Overseas" v="Max 8" /></div>
        <div className="ui-row"><Field k="Bid timer" v="15 sec" /><Field k="Increment" v="+₹20 L to ₹5 Cr" /></div>
        <Xl><div className="ui-grow"><b>players-2026.xlsx</b><small>240 players · 6 sets · base prices read</small></div><span className="ui-btn">Preview</span></Xl>
        <div className="ui-end"><span className="ui-btn">Save draft</span><span className="ui-btn red">Next</span></div>
      </>
    ),
  },
  {
    n: '02', h: 'Invite & approve', p: 'Share a six-letter code. Teams ask to join with their name, colours and a payment screenshot. You approve each one.',
    ui: (
      <>
        <div className="ui-top"><b>Friends League 2026</b><span>Share code</span></div>
        <div className="ui-tiles">{'K7Q2MX'.split('').map((c) => <span key={c}>{c}</span>)}</div>
        <div className="ui-top"><span>Join requests · 3 waiting</span></div>
        <div className="ui-list">
          <div className="ui-li"><TeamMark k="SRH" /><div className="ui-grow"><b>Sunrisers Hyderabad</b><small>Payment screenshot attached</small></div><span className="ui-btn">Reject</span><span className="ui-btn red">Approve</span></div>
          <div className="ui-li"><TeamMark k="CSK" /><div className="ui-grow"><b>Chennai Super Kings</b><small>Payment screenshot attached</small></div><span className="ui-btn">Reject</span><span className="ui-btn red">Approve</span></div>
          <div className="ui-li"><TeamMark k="KKR" /><div className="ui-grow"><b>Kolkata Knight Riders</b><small>Approved · 2 min ago</small></div><span className="ui-ok">✓ In</span></div>
        </div>
      </>
    ),
  },
  {
    n: '03', h: 'Go live', p: 'Open the room when the teams are in. Everyone sees the same player, the same price and the same clock, on any screen.',
    ui: (
      <>
        <div className="ui-top"><b>Live room</b><span>8 of 8 teams online</span></div>
        <div className="ui-center">
          <p className="ui-h big">Ready when you are</p>
          <span className="ui-muted">240 players · 6 sets · first up: Marquee</span>
          <span className="ui-btn red lg">Start auction</span>
        </div>
        <div className="ui-row wrap">{['RCB', 'SRH', 'MI', 'CSK', 'KKR', 'LSG', 'DC', 'GT', 'RR', 'PBKS'].map((k) => <TeamMark key={k} k={k} />)}</div>
      </>
    ),
  },
  {
    n: '04', h: 'Bid', p: 'Teams bid from their phones. The app blocks any bid a team can’t afford, past the squad limit or over the overseas cap, and tells them why.',
    ui: (
      <>
        <div className="ui-top"><b>Mumbai Indians</b><span>Purse ₹46.2 Cr · Squad 14/25 · Overseas 5/8</span></div>
        <div className="ui-center">
          <span className="ui-muted">Rohit Sharma · Batter · India</span>
          <span className="ui-big-bid">₹14.50 Cr</span>
          <span className="ui-soft">Chennai Super Kings lead · 9s left</span>
          <span className="ui-btn red xl">Bid ₹15 Cr</span>
        </div>
      </>
    ),
  },
  {
    n: '05', h: 'Hammer', p: 'Sell to the highest bidder or mark the player unsold. Made a mistake? Undo the last bid or the last sale and the purse is refunded.',
    ui: (
      <>
        <div className="ui-top"><b>Organiser</b><span>Lot 02 · Marquee</span></div>
        <div className="ui-center">
          <span className="ui-stamp">SOLD</span>
          <span className="ui-h">Rohit Sharma → Chennai Super Kings</span>
          <span className="ui-big-bid sm">₹16.30 Cr</span>
        </div>
        <div className="ui-end center"><span className="ui-btn">Undo sale</span><span className="ui-btn">Open next player</span></div>
      </>
    ),
  },
  {
    n: '06', h: 'Results', p: 'Every squad, every price, the unsold list and the full bid log, ready the moment the last player goes. Download it all as one Excel file.',
    ui: (
      <>
        <div className="ui-top"><b>Results</b><span className="ui-btn sm">Download Excel</span></div>
        <table className="ui-tbl">
          <thead><tr><th>Team</th><th className="r">Spent</th><th className="r">Players</th><th className="r">Left</th></tr></thead>
          <tbody>
            <tr><td>Royal Challengers Bengaluru</td><td className="r">₹118.4 Cr</td><td className="r">24</td><td className="r">₹1.6 Cr</td></tr>
            <tr><td>Mumbai Indians</td><td className="r">₹119.2 Cr</td><td className="r">25</td><td className="r">₹0.8 Cr</td></tr>
            <tr><td>Lucknow Super Giants</td><td className="r">₹116.0 Cr</td><td className="r">22</td><td className="r">₹4.0 Cr</td></tr>
            <tr><td>Chennai Super Kings</td><td className="r">₹117.5 Cr</td><td className="r">23</td><td className="r">₹2.5 Cr</td></tr>
          </tbody>
        </table>
        <Xl small>Summary · 8 team sheets · Unsold · Bid log</Xl>
      </>
    ),
  },
];

export default function AuctionDay() {
  const list = useRef(null);
  const [on, setOn] = useState(0);

  useEffect(() => {
    const steps = [...list.current.querySelectorAll('[data-step]')];
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setOn(Number(e.target.dataset.step)); }), { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  return (
    <section id="how" className="lp-sec" aria-label="Auction day, step by step">
      <div className="lp-wrap">
        <header className="lp-sec-head" data-reveal>
          <span className="lp-eyebrow">How it works</span>
          <h2>Auction day, step by step</h2>
          <p>Everything you used to run on a whiteboard and a group chat, in one room that everyone can see.</p>
        </header>
        <div className="lp-steps">
          <div ref={list}>
            {SCREENS.map((S, i) => (
              <article key={S.n} data-step={i} className={`lp-step ${on === i ? 'is-on' : ''}`}>
                <span className="lp-step-n">{S.n}</span>
                <h3>{S.h}</h3>
                <p>{S.p}</p>
                <div className="lp-step-screen" aria-hidden="true"><div className="lp-laptop"><div className="lp-glass"><div className="ui-screen is-on">{S.ui}</div></div></div></div>
              </article>
            ))}
          </div>
          <div className="lp-device-col" aria-hidden="true">
            <div className="lp-device">
              <div className="lp-laptop"><div className="lp-glass">
                {SCREENS.map((S, i) => <div key={S.n} className={`ui-screen ${on === i ? 'is-on' : ''}`}>{S.ui}</div>)}
              </div></div>
              <div className="lp-laptop-base" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
