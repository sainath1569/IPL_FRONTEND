import { Gavel } from 'lucide-react';
import { Spinner, TeamMark } from '../../components/ui.jsx';
import { money } from '../../lib/format.js';
import { remainingOf } from '../../lib/live.js';

/** Panel for a team owner: the big bid button and their own purse/squad numbers. */
export default function BidPanel({ room, pending, onBid }) {
  const { myTeam, myEligibility, auction, live } = room;
  if (!myTeam) return null;
  const rules = auction?.rules || {};
  const remaining = remainingOf(myTeam, rules);
  const leading = live?.bid?.teamId === myTeam.id;
  const el = myEligibility;
  const amount = el?.amount;
  const canBid = !!el?.ok && !pending;
  const showButton = auction.status === 'live' || auction.status === 'paused';

  return (
    <section className="lv-panel lv-bidpanel" style={{ '--team': myTeam.color || '#4a4441' }}>
      <div className="lv-bidpanel-team">
        <TeamMark team={myTeam} size={40} />
        <div className="grow">
          <div className="lv-bidpanel-name truncate">{myTeam.name}</div>
          <div className="muted small">Your team</div>
        </div>
      </div>
      <dl className="lv-mystats">
        <div><dt>Purse left</dt><dd className="num">{money(remaining)}</dd></div>
        <div><dt>Squad</dt><dd className="num">{myTeam.count || 0}<small>/{rules.squadMax}</small></dd></div>
        <div><dt>Overseas</dt><dd className="num">{myTeam.overseasCount || 0}<small>/{rules.overseasMax}</small></dd></div>
      </dl>
      {showButton && (
        <div className="lv-bidbar">
          <button
            type="button"
            className={`lv-bidbtn ${leading ? 'is-leading' : ''}`}
            onClick={onBid}
            disabled={!canBid}
            aria-describedby="lv-bid-reason"
          >
            {pending ? <Spinner size={22} /> : <Gavel />}
            {leading ? 'You’re the highest bidder' : amount != null ? `Bid ${money(amount)}` : 'Bid'}
          </button>
          <div id="lv-bid-reason" className="lv-bid-reason">
            {pending ? 'Placing your bid…' : !el?.ok && !leading ? el?.reason : el?.ok ? <span className="lv-hide-sm">Press Space or B to bid</span> : ''}
          </div>
        </div>
      )}
    </section>
  );
}
