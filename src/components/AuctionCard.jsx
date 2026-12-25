import { Link } from 'react-router';
import { CalendarDays, MapPin, Radio, Pencil, Trophy, Settings2, Eye } from 'lucide-react';
import { fileUrl } from '../lib/api.js';
import { dateTime, money } from '../lib/format.js';
import { StatusBadge } from './ui.jsx';
import lords from '../assets/lords.jpg';

/** Primary action for a card depending on my role and the auction state. */
function primaryAction(a, context) {
  const organiser = a.myRole === 'organiser' || context === 'organising';
  if (a.status === 'live' || a.status === 'paused') return { to: `/live/${a.id}`, label: organiser ? 'Run live room' : 'Enter live room', icon: Radio, variant: 'primary' };
  if (a.status === 'completed') return { to: `/auctions/${a.id}/results`, label: 'Results', icon: Trophy };
  if (organiser && a.status === 'draft') return { to: `/auctions/${a.id}/edit`, label: 'Edit draft', icon: Pencil };
  if (organiser) return { to: `/auctions/${a.id}`, label: 'Manage', icon: Settings2 };
  return { to: `/auctions/${a.id}`, label: 'View', icon: Eye };
}

export default function AuctionCard({ auction: a, context }) {
  // sample cards on the landing page have no auction behind them: every link goes to Discover
  const act = a.sample ? { ...primaryAction(a, context), to: '/discover' } : primaryAction(a, context);
  const href = a.sample ? '/discover' : `/auctions/${a.id}`;
  const counts = a.counts || {};
  const banner = fileUrl(a.bannerFileId) || lords;
  return (
    <article className="card a-card card-link">
      <Link to={href} className="a-card-banner" tabIndex={-1} aria-hidden="true">
        <img src={banner} alt="" loading="lazy" />
        <StatusBadge status={a.status} />
      </Link>
      <div className="a-card-body">
        <div>
          <Link to={href} className="a-card-title">{a.name}</Link>
          <div className="a-card-meta" style={{ marginTop: 6 }}>
            {a.scheduledAt && <span><CalendarDays />{dateTime(a.scheduledAt)}</span>}
            {a.venue && <span><MapPin />{a.venue}</span>}
          </div>
        </div>
        <div className="a-card-stats">
          <div><span className="num">{counts.teams ?? 0}<span className="faint" style={{ fontSize: 15 }}>/{a.maxTeams}</span></span><span className="tiny">Teams</span></div>
          <div><span className="num">{counts.lots ?? 0}</span><span className="tiny">Players</span></div>
          <div><span className="num">{money(a.rules?.purse)}</span><span className="tiny">Purse</span></div>
        </div>
        {context === 'organising' && counts.pending > 0 && a.status === 'upcoming' && (
          <span className="badge badge-wait" style={{ alignSelf: 'flex-start' }}><span className="dot" />{counts.pending} join request{counts.pending > 1 ? 's' : ''} waiting</span>
        )}
        {context === 'joined' && a.myRole === 'pending' && (
          <span className="badge badge-wait" style={{ alignSelf: 'flex-start' }}><span className="dot" />Waiting for approval</span>
        )}
        <div className="a-card-foot">
          <Link to={act.to} className={`btn ${act.variant ? `btn-${act.variant}` : ''}`}><act.icon />{act.label}</Link>
        </div>
      </div>
    </article>
  );
}

export function AuctionCardSkeleton() {
  return (
    <div className="card a-card" aria-hidden="true">
      <div className="skeleton" style={{ height: 104, borderRadius: 0 }} />
      <div className="a-card-body">
        <div className="skeleton" style={{ height: 24, width: '70%' }} />
        <div className="skeleton" style={{ height: 14, width: '50%' }} />
        <div className="skeleton" style={{ height: 52 }} />
        <div className="skeleton" style={{ height: 40 }} />
      </div>
    </div>
  );
}
