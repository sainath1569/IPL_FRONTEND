import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CalendarClock, Gavel, MapPin, Trophy } from 'lucide-react';
import { PlayerPhoto, TeamMark } from '../../components/ui.jsx';
import AmbientFlow from '../../components/AmbientFlow.jsx';
import { dateTime, money, moneyParts } from '../../lib/format.js';
import { useServerNow } from '../../lib/live.js';

function Countdown({ live, offset, rules }) {
  const total = (rules?.bidTimerSec || 0) * 1000;
  const endsAt = live?.endsAt ? new Date(live.endsAt).getTime() : null;
  const now = useServerNow(offset, !!endsAt, 100);
  if (!total) return null;
  if (live?.expired) {
    return (
      <div className="lv-clock is-expired" role="timer">
        <div className="lv-clock-bar"><span style={{ width: '0%' }} /></div>
        <span className="lv-clock-text">Time up — waiting for the hammer</span>
      </div>
    );
  }
  let msLeft;
  if (endsAt) msLeft = Math.max(0, endsAt - now);
  else if (live?.pausedRemainingMs != null) msLeft = live.pausedRemainingMs;
  else return null;
  const pct = Math.max(0, Math.min(100, (msLeft / total) * 100));
  const secs = Math.ceil(msLeft / 1000);
  const urgent = msLeft <= 5000 && !!endsAt;
  return (
    <div className={`lv-clock ${urgent ? 'is-urgent' : ''} ${!endsAt ? 'is-held' : ''}`} role="timer" aria-label={`${secs} seconds left`}>
      <div className="lv-clock-bar"><span style={{ width: `${pct}%` }} /></div>
      <span className="lv-clock-text num">{endsAt ? `${secs}s` : `Held at ${secs}s`}</span>
    </div>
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
function ResultStamp({ events, lots, teamById }) {
  const [shown, setShown] = useState(null);
  const last = events[events.length - 1];
  useEffect(() => {
    if (!last || (last.type !== 'sold' && last.type !== 'unsold')) return undefined;
    if (Date.now() - last.at > 4000) return undefined;
    setShown(last);
    const id = setTimeout(() => setShown(null), 3200);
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
            <TeamMark team={team} size={28} /> {team.name} · {money(shown.amount ?? lot?.soldPrice)}
          </span>
        )}
      </div>
    </div>
  );
}

function LotFacts({ lot, index, total }) {
  return (
    <div className="lv-facts">
      <span className="lv-chip">{lot.role}</span>
      {lot.country && <span className="lv-chip">{lot.country}</span>}
      {lot.overseas && <span className="lv-chip is-blue">Overseas</span>}
      <span className="lv-chip">{lot.capped ? 'Capped' : 'Uncapped'}</span>
      <span className="lv-chip is-quiet">{lot.set || 'Main'} · Lot {index} of {total}{lot.round > 1 ? ` · Round ${lot.round}` : ''}</span>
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
        <ResultStamp events={events} lots={lots} teamById={teamById} />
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
  const tint = leadingTeam?.color || null;
  const bidAmount = live?.bid?.amount;
  return (
    <section className={`lv-stage lv-stage-lot ${leadingTeam ? 'has-leader' : ''}`} style={tint ? { '--team': tint } : undefined}>
      <AmbientFlow variant="stage" pulse={live?.bid?.at || live?.bid?.amount || currentLot.id} />
      <Countdown live={live} offset={offset} rules={rules} />
      <ResultStamp events={events} lots={lots} teamById={teamById} />
      <div className="lv-lot">
        <div className="lv-lot-photo">
          <PlayerPhoto src={currentLot.imageUrl} name={currentLot.name} size={168} className="lv-photo" />
        </div>
        <div className="lv-lot-info">
          <h2 className="lv-player-name">{currentLot.name}</h2>
          <LotFacts lot={currentLot} index={lotIndex} total={lots.length} />
          <div className="lv-base">Base price <strong className="num">{money(currentLot.basePrice)}</strong></div>
        </div>
      </div>

      <div className="lv-bid" aria-live="polite">
        <div className="lv-bid-label">{bidAmount ? 'Current bid' : 'Opening bid'}</div>
        <BigMoney lakhs={bidAmount ?? live?.nextBid ?? currentLot.basePrice} bump={!!bidAmount} />
        <div className="lv-bid-leader">
          {leadingTeam ? (
            <><TeamMark team={leadingTeam} size={36} /><span className="lv-leader-name">{leadingTeam.name}</span></>
          ) : (
            <span className="muted">No bids yet</span>
          )}
        </div>
      </div>
      {status === 'paused' && <div className="lv-paused-tag">Paused</div>}
    </section>
  );
}
