import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CalendarClock, Gavel, MapPin, Trophy } from 'lucide-react';
import { PlayerPhoto, TeamMark } from '../../components/ui.jsx';
import { mediaUrl } from '../../lib/api.js';
import { initials } from '../../lib/format.js';
import AmbientFlow from '../../components/AmbientFlow.jsx';
import { dateTime, money, moneyParts, stepFor } from '../../lib/format.js';
import { CALL_STAGES, useCall, useServerNow } from '../../lib/live.js';

const RING = 144.5; // 2πr for r = 23

/** Countdown ring beside the price, like the landing page's bid screen. */
function useClock(live, offset, rules) {
  const total = (rules?.bidTimerSec || 0) * 1000;
  const endsAt = live?.endsAt ? new Date(live.endsAt).getTime() : null;
  const now = useServerNow(offset, !!endsAt, 100);
  if (!total) return null;
  if (live?.expired) return { pct: 0, secs: 0, expired: true };
  let msLeft;
  if (endsAt) msLeft = Math.max(0, endsAt - now);
  else if (live?.pausedRemainingMs != null) msLeft = live.pausedRemainingMs;
  else return null;
  return { pct: Math.max(0, Math.min(1, msLeft / total)), secs: Math.ceil(msLeft / 1000), held: !endsAt, urgent: msLeft <= 5000 && !!endsAt };
}

function ClockRing({ clock }) {
  if (!clock) return null;
  return (
    <svg className={`lv-ring ${clock.urgent ? 'is-hot' : ''} ${clock.held ? 'is-held' : ''}`} viewBox="0 0 54 54" role="timer" aria-label={`${clock.secs} seconds left`}>
      <circle className="bg" cx="27" cy="27" r="23" />
      <circle className="fg" cx="27" cy="27" r="23" strokeDasharray={RING} strokeDashoffset={RING * (1 - clock.pct)} />
      <text x="27" y="27">{clock.secs}</text>
    </svg>
  );
}

const COUNTRY_FIX = { sa: 'South Africa', afganistan: 'Afghanistan', nz: 'New Zealand', wi: 'West Indies', aus: 'Australia', eng: 'England', sl: 'Sri Lanka' };
const niceCountry = (c) => {
  const k = String(c || '').trim();
  if (!k) return '';
  if (COUNTRY_FIX[k.toLowerCase()]) return COUNTRY_FIX[k.toLowerCase()];
  return k.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());
};

/** Big portrait card: the photo fills it, the name sits on a dark fade at the bottom. */
function PlayerCard({ lot, lead, index, total, sold }) {
  const src = mediaUrl(lot.imageUrl);
  // Remember which photo failed, not just "failed": the next player's photo gets its own chance.
  const [brokenSrc, setBrokenSrc] = useState(null);
  const broken = !!src && brokenSrc === src;
  const setBroken = () => setBrokenSrc(src);
  return (
    <figure className="lv-card" key={lot.id}>
      <span className="lv-card-stripe" style={{ background: lead?.color || 'rgba(243,236,226,.25)' }} />
      {src && !broken
        ? <img className="lv-card-photo" src={src} alt={lot.name} referrerPolicy="no-referrer" onError={() => setBroken(true)} onLoad={(e) => { if (e.currentTarget.naturalWidth < 8) setBroken(true); }} />
        : <div className="lv-card-ini" aria-hidden="true">{initials(lot.name)}</div>}
      <figcaption className="lv-card-meta">
        <span className="lv-card-name">{lot.name}</span>
        <span className="lv-card-tags">
          {lot.role && <span className="lv-card-tag is-role">{lot.role}</span>}
          <span className="lv-card-tag">{lot.capped ? 'Capped' : 'Uncapped'}</span>
        </span>
      </figcaption>
      {sold && <span className="lv-card-stamp">Sold</span>}
    </figure>
  );
}

/** The facts the database holds about the player, big enough to read from the back of the room. */
function PlayerFacts({ lot }) {
  // Role and status sit on the photo card; the rest of the facts are here.
  const rest = [
    ['Country', niceCountry(lot.country)],
    lot.age ? ['Age', lot.age] : null,
    ['Player', lot.overseas ? 'Overseas' : 'Indian'],
    ['Base price', money(lot.basePrice)],
  ].filter(Boolean);
  return (
    <dl className={`lv-facts has-${rest.length}`}>
      {rest.map(([k, v]) => <div key={k} className={k === 'Player' && lot.overseas ? 'is-os' : ''}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
  );
}

function BigMoney({ lakhs, bump }) {
  const { value, unit } = moneyParts(lakhs);
  return (
    <span className={`lv-money ${bump ? 'is-bumped' : ''}`} key={bump ? lakhs : 'static'}>
      <span className="lv-money-rupee">₹</span>
      <span className="lv-money-value">{value}</span>
      <span className="lv-money-unit">{unit === 'Cr' ? 'Cr' : 'L'}</span>
    </span>
  );
}

/** SOLD / UNSOLD stamp that plays once when a result event arrives. */
export function ResultStamp({ events, lots, teamById, holdMs = 3200, logo = 28 }) {
  const [shown, setShown] = useState(null);
  const last = events[events.length - 1];
  useEffect(() => {
    if (!last || (last.type !== 'sold' && last.type !== 'unsold')) return undefined;
    if (Date.now() - last.at > holdMs + 800) return undefined;
    setShown(last);
    const id = setTimeout(() => setShown(null), holdMs);
    return () => clearTimeout(id);
  }, [last]);
  if (!shown) return null;
  const lot = lots.find((l) => l.id === (shown.lotId || shown.lot?.id));
  const team = teamById.get(shown.teamId || lot?.soldTo);
  const sold = shown.type === 'sold';
  return (
    <div className={`lv-stamp ${sold ? 'is-sold' : 'is-unsold'}`} aria-live="assertive">
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="lv-ink"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" /><feDisplacementMap in="SourceGraphic" scale="3" /></filter>
      </svg>
      <div className="lv-stamp-inner">
        <span className="lv-stamp-word">{sold ? 'Sold' : 'Unsold'}</span>
        {lot && <span className="lv-stamp-name">{lot.name}</span>}
        {sold && team && (
          <span className="lv-stamp-team">
            <TeamMark team={team} size={logo} /> <span>{team.name}</span> <b className="lv-stamp-price">{money(shown.amount ?? lot?.soldPrice)}</b>
          </span>
        )}
        {!sold && <span className="lv-stamp-team is-unsold">Goes to the unsold list</span>}
      </div>
    </div>
  );
}

export default function Stage({ room }) {
  const { auction, live, lots, teams, currentLot, leadingTeam, lotIndex, nextLot, lastResultLot, teamById, events, offset, recentResults, sold, unsold } = room;
  const rules = auction?.rules || {};
  const status = auction?.status;

  // Before start
  if (status === 'upcoming' || status === 'draft') {
    const approved = teams.filter((t) => t.status === 'approved');
    return (
      <section className="lv-stage lv-stage-wait">
        <Gavel className="lv-wait-icon" />
        <h2 className="lv-wait-title">The auction hasn’t started yet</h2>
        <div className="lv-wait-meta">
          {auction.scheduledAt && <span><CalendarClock /> {dateTime(auction.scheduledAt)}</span>}
          {auction.venue && <span><MapPin /> {auction.venue}</span>}
        </div>
        <p className="muted">{lots.length} players · {approved.length} teams · purse {money(rules.purse)} each</p>
        {approved.length > 0 && (
          <div className="lv-wait-teams">
            {approved.map((t) => <span key={t.id} className="lv-wait-team"><TeamMark team={t} size={34} /> {t.name}</span>)}
          </div>
        )}
      </section>
    );
  }

  // Finished
  if (status === 'completed') {
    const spent = sold.reduce((s, l) => s + (l.soldPrice || 0), 0);
    const top = [...sold].sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0))[0];
    return (
      <section className="lv-stage lv-stage-wait">
        <Trophy className="lv-wait-icon" />
        <h2 className="lv-wait-title">Auction complete</h2>
        <div className="lv-summary">
          <div><span className="num">{sold.length}</span><small>players sold</small></div>
          <div><span className="num">{money(spent)}</span><small>spent in total</small></div>
          <div><span className="num">{unsold.length}</span><small>unsold</small></div>
        </div>
        {top && <p className="muted">Most expensive: <strong className="lv-text">{top.name}</strong> to {teamById.get(top.soldTo)?.name} for {money(top.soldPrice)}</p>}
        <Link to={`/auctions/${auction.id}/results`} className="btn btn-primary btn-lg">See squads and results</Link>
      </section>
    );
  }

  // Live / paused, between lots
  if (!currentLot) {
    const lr = room.lastResult;
    const lrTeam = lr?.teamId ? teamById.get(lr.teamId) : null;
    return (
      <section className="lv-stage lv-stage-between">
        <ResultStamp events={events} lots={lots} teamById={teamById} {...(room.isRoom ? { holdMs: 4000, logo: 84 } : {})} />
        {lastResultLot ? (
          <div className="lv-last">
            <span className="muted small">Last player</span>
            <div className="lv-last-row">
              <PlayerPhoto src={lastResultLot.imageUrl} name={lastResultLot.name} size={56} />
              <div className="grow">
                <div className="lv-last-name">{lastResultLot.name}</div>
                {lr.outcome === 'sold'
                  ? <div className="lv-last-out is-sold">Sold to {lrTeam?.name || 'a team'} for <strong className="num">{money(lr.amount)}</strong></div>
                  : <div className="lv-last-out is-unsold">Unsold</div>}
              </div>
              {lrTeam && <TeamMark team={lrTeam} size={44} />}
            </div>
          </div>
        ) : (
          <p className="muted">No player has gone under the hammer yet.</p>
        )}
        {nextLot ? (
          <div className="lv-upnext">
            <span className="muted small">Up next</span>
            <div className="lv-upnext-row">
              <PlayerPhoto src={nextLot.imageUrl} name={nextLot.name} size={72} />
              <div className="grow">
                <div className="lv-upnext-name">{nextLot.name}</div>
                <div className="muted small">{nextLot.role} · {nextLot.country}{nextLot.overseas ? ' · Overseas' : ''} · base {money(nextLot.basePrice)}</div>
              </div>
            </div>
          </div>
        ) : (
          <p className="muted">{recentResults.length ? 'Every player has been through the auction.' : 'No players left in the queue.'}</p>
        )}
        {status === 'paused' && <div className="lv-paused-tag">Paused</div>}
      </section>
    );
  }

  // A player is on the block
  return <LotStage room={room} />;
}

function LotStage({ room }) {
  const { auction, live, lots, currentLot, leadingTeam, lotIndex, teamById, events, offset } = room;
  const status = auction?.status;
  const clock = useClock(live, offset, auction?.rules);
  const bidAmount = live?.bid?.amount;
  const lastEv = events[events.length - 1];
  const justSold = lastEv?.type === 'sold' && (lastEv.lotId || lastEv.lot?.id) === currentLot.id;
  const isRoom = room.isRoom;
  const call = useCall(live);
  const callTeam = call && live?.call?.teamId ? teamById.get(live.call.teamId) : null;
  const label = clock?.expired ? 'Time up · waiting for the hammer' : status === 'paused' ? 'Paused' : clock?.held ? 'Clock held' : isRoom ? (bidAmount ? 'Bid at' : 'Opening at base price') : bidAmount ? 'Current bid' : 'Opening bid';
  return (
    <section className={`lv-stage lv-stage-lot ${leadingTeam ? 'has-leader' : ''}`}>
      <AmbientFlow variant="stage" pulse={live?.bid?.at || live?.bid?.amount || currentLot.id} />
      <ResultStamp events={events} lots={lots} teamById={teamById} {...(room.isRoom ? { holdMs: 4000, logo: 84 } : {})} />
      <div className="lv-block">
        <PlayerCard lot={currentLot} lead={leadingTeam} index={lotIndex} total={lots.length} sold={justSold} />
        <div className="lv-side" aria-live="polite">
          {call ? (
            <div className={`lv-call stage-${call.stage} ${call.done ? 'is-done' : ''}`} key={call.stage} role="status" style={{ '--team': callTeam?.color || 'var(--accent)' }}>
              <span className="lv-call-word">{call.label}…</span>
              {callTeam && <span className="lv-call-team"><TeamMark team={callTeam} size={56} /><span>to <b>{callTeam.name}</b></span></span>}
              <span className="lv-call-steps">{CALL_STAGES.map((st, i) => <i key={st} className={i < call.stage ? 'is-done' : i === call.stage ? 'is-now' : ''} />)}</span>
            </div>
          ) : (
            <div className="lv-side-top">
              <ClockRing clock={clock} />
              <span className={`lv-eyebrow ${status === 'paused' || clock?.expired ? 'is-warn' : ''}`}>{label}</span>
            </div>
          )}
          <BigMoney lakhs={isRoom ? room.price : bidAmount ?? live?.nextBid ?? currentLot.basePrice} bump={!!bidAmount} />
          {isRoom ? (
            <div className="lv-lower is-room">
              <Gavel className="lv-lower-icon" />
              <div className="lt">
                <small>Bidding in the room</small>
                <b>Next call {money(room.price + stepFor(room.price, auction?.rules?.increments))}</b>
              </div>
            </div>
          ) : (
            <div className="lv-lower">
              <span className="sw" style={{ background: leadingTeam?.color || 'rgba(243,236,226,.2)' }} />
              <div className="lt">
                <small>{leadingTeam ? 'Leading' : 'Opening at base price'}</small>
                <b>{leadingTeam ? leadingTeam.name : 'Waiting for the first bid'}</b>
              </div>
              {leadingTeam && <TeamMark team={leadingTeam} size={44} className="lv-lower-mark" />}
            </div>
          )}
        </div>
        <PlayerFacts lot={currentLot} />
      </div>
    </section>
  );
}

/**
 * In-room organiser: a compact read of who is on the block, so the controls get the space.
 * Between players it shows the last result and who is up next.
 */
export function PlayerBrief({ room }) {
  const { currentLot, lots, lotIndex, nextLot, lastResultLot, teamById, events } = room;
  const lot = currentLot || nextLot;
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [lot?.id]);
  const lr = room.lastResult;
  const lrTeam = lr?.teamId ? teamById.get(lr.teamId) : null;
  const src = lot ? mediaUrl(lot.imageUrl) : null;
  return (
    <section className="lv-stage lv-brief">
      {lot ? (
        <>
          <span className="lv-brief-tag">{currentLot ? 'On the block' : 'Up next'}</span>
          <figure className="lv-brief-photo">
            {src && !broken
              ? <img src={src} alt={lot.name} referrerPolicy="no-referrer" onError={() => setBroken(true)} onLoad={(e) => { if (e.currentTarget.naturalWidth < 8) setBroken(true); }} />
              : <div className="lv-card-ini" aria-hidden="true">{initials(lot.name)}</div>}
          </figure>
          <div className="lv-brief-body">
            <span className="lv-card-set">{lot.set || 'Main'} set{currentLot ? ` · ${lotIndex} of ${lots.length}` : ''}{lot.round > 1 ? ` · Round ${lot.round}` : ''}</span>
            <h2 className="lv-brief-name">{lot.name}</h2>
            <dl className="lv-brief-facts">
              <div><dt>Role</dt><dd>{lot.role}</dd></div>
              <div><dt>Country</dt><dd>{niceCountry(lot.country)}{lot.overseas ? ' · OS' : ''}</dd></div>
              {lot.age ? <div><dt>Age</dt><dd>{lot.age}</dd></div> : null}
              <div><dt>Base</dt><dd>{money(lot.basePrice)}</dd></div>
            </dl>
          </div>
        </>
      ) : (
        <p className="muted" style={{ padding: 20 }}>No players left in the queue.</p>
      )}
      {!currentLot && lastResultLot && (
        <div className="lv-brief-last">
          <small>Last player</small>
          <span className="truncate"><b>{lastResultLot.name}</b> {lr?.outcome === 'sold' ? <>→ {lrTeam?.shortName || lrTeam?.name} · {money(lr.amount)}</> : '· Unsold'}</span>
        </div>
      )}
    </section>
  );
}
