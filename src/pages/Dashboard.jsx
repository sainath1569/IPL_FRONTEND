import { Link } from 'react-router';
import { Plus, Gavel, Users2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch } from '../lib/useFetch.js';
import AuctionCard, { AuctionCardSkeleton } from '../components/AuctionCard.jsx';
import CodeInput from '../components/CodeInput.jsx';
import { Alert, Button, EmptyState } from '../components/ui.jsx';

const ORDER = { live: 0, paused: 1, upcoming: 2, draft: 3, completed: 4 };
const sortAuctions = (list = []) => [...list].sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9) || new Date(a.scheduledAt || 0) - new Date(b.scheduledAt || 0));

function Section({ title, items, loading, context, empty }) {
  return (
    <section className="dash-section">
      <div className="row-between" style={{ marginBottom: 16 }}>
        <h2>{title}</h2>
        {!loading && items?.length > 0 && <span className="muted small">{items.length} auction{items.length > 1 ? 's' : ''}</span>}
      </div>
      {loading ? (
        <div className="grid-cards">{[0, 1, 2].map((i) => <AuctionCardSkeleton key={i} />)}</div>
      ) : items?.length ? (
        <div className="grid-cards">{sortAuctions(items).map((a) => <AuctionCard key={a.id} auction={a} context={context} />)}</div>
      ) : (
        <div className="card">{empty}</div>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useFetch((signal) => api.get('/auctions/mine', { signal }), []);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1 className="display" style={{ fontSize: 40, textTransform: 'none' }}>Hi, {user?.name?.split(' ')[0]}</h1>
          <p className="muted">Your auctions and the teams you play in.</p>
        </div>
        <Link to="/auctions/new" className="btn btn-primary btn-lg"><Plus />Create auction</Link>
      </div>

      <div className="card join-box" style={{ marginBottom: 32 }}>
        <div>
          <h3>Join an auction</h3>
          <p className="small muted">Enter the six-letter code your organiser shared.</p>
        </div>
        <CodeInput size="sm" />
      </div>

      {error && (
        <div style={{ marginBottom: 24 }}>
          <Alert>{error.message} <Button size="sm" variant="ghost" onClick={reload}>Try again</Button></Alert>
        </div>
      )}

      <Section title="Organising" items={data?.organising} loading={loading} context="organising"
        empty={<EmptyState icon={Gavel} title="You are not organising any auctions" action={<Link to="/auctions/new" className="btn btn-primary"><Plus />Create auction</Link>}>Set up players, purses and rules, then share the code with your teams.</EmptyState>} />
      <Section title="Joined" items={data?.joined} loading={loading} context="joined"
        empty={<EmptyState icon={Users2} title="You have not joined any auctions" action={<Link to="/discover" className="btn btn-outline">Find an auction</Link>}>Join with a code above, or browse public auctions and send a request.</EmptyState>} />
    </div>
  );
}
