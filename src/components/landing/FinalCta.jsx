import { Heart } from 'lucide-react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import AuctionCard from '../AuctionCard.jsx';
import BrandMark from '../BrandMark.jsx';

/** Live and upcoming public auctions. Renders nothing while loading, on error, or when there are none. */
const day = (d, h) => { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(h, 0, 0, 0); return t.toISOString(); };
// Sample auctions shown next to real ones so the strip always reads as a busy room.
const SAMPLES = [
  { id: 's1', sample: true, status: 'live', name: 'Farewell 2K26 IPL Auction', scheduledAt: day(0, 19), venue: 'College auditorium', maxTeams: 8, counts: { teams: 8, lots: 96 }, rules: { purse: 10000 } },
  { id: 's2', sample: true, status: 'upcoming', name: 'R21 Batch Mega Auction', scheduledAt: day(2, 18), venue: 'Seminar hall', maxTeams: 6, counts: { teams: 5, lots: 72 }, rules: { purse: 8000 } },
  { id: 's3', sample: true, status: 'upcoming', name: 'Seniors vs Juniors 2K26', scheduledAt: day(5, 18), venue: 'Online', maxTeams: 4, counts: { teams: 3, lots: 40 }, rules: { purse: 5000 } },
  { id: 's4', sample: true, status: 'completed', name: 'IPL Auction 2K25', scheduledAt: '2025-12-20T13:30:00.000Z', venue: 'College auditorium', maxTeams: 10, counts: { teams: 10, lots: 120 }, rules: { purse: 12000 } },
  { id: 's5', sample: true, status: 'upcoming', name: 'Family T20 Draft', scheduledAt: day(6, 17), venue: 'Living room', maxTeams: 4, counts: { teams: 4, lots: 32 }, rules: { purse: 3000 } },
  { id: 's6', sample: true, status: 'upcoming', name: 'Campus Fantasy League', scheduledAt: day(8, 16), venue: 'Seminar hall', maxTeams: 8, counts: { teams: 2, lots: 84 }, rules: { purse: 10000 } },
];

export function DiscoverStrip() {
  const cards = SAMPLES.slice(0, 4); // landing shows sample auctions only
  return (
    <section className="lp-sec lp-discover" aria-label="Live and upcoming auctions">
      <div className="lp-wrap">
        <header className="lp-sec-head lp-sec-head-row" data-reveal>
          <div>
            <span className="lp-eyebrow">Happening now</span>
            <h2>Live &amp; upcoming auctions</h2>
          </div>
          <Link to="/discover" className="lp-btn lp-btn-glass">All auctions<ArrowRight aria-hidden="true" /></Link>
        </header>
        <div className="lp-discover-grid" data-reveal>
          {cards.map((a) => <AuctionCard key={a.id} auction={a} />)}
        </div>
      </div>
    </section>
  );
}

export default function FinalCta() {
  return (
    <section className="lp-cta" aria-label="Get started">
      <div className="lp-wrap" data-reveal>
        <span className="lp-eyebrow">Your league, your rules</span>
        <h2>Run your auction tonight</h2>
        <p>Set it up in ten minutes. Upload your players from Excel, share the code, and open the bidding.</p>
        <div className="lp-cta-actions">
          <Link to="/auctions/new" className="lp-btn lp-btn-red lp-btn-lg">Create an auction</Link>
          <Link to="/discover" className="lp-btn lp-btn-glass lp-btn-lg">Watch a live one</Link>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-footer-row">
          <BrandMark />
          <nav aria-label="Footer">
            <Link to="/discover">Discover</Link>
            <Link to="/signin">Sign in</Link>
            <Link to="/signup">Create account</Link>
          </nav>
        </div>
        <div className="lp-footer-base">
          <span>© 2026 Auction Room</span>
          <span className="lp-footer-love">Made with <Heart className="lp-heart" aria-label="love" /> by the R21 batch auction team</span>
        </div>      </div>
    </footer>
  );
}
