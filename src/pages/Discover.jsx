import { useState } from 'react';
import { Search, Radio } from 'lucide-react';
import { api } from '../lib/api.js';
import { useDebounced, useFetch } from '../lib/useFetch.js';
import AuctionCard, { AuctionCardSkeleton } from '../components/AuctionCard.jsx';
import CodeInput from '../components/CodeInput.jsx';
import { Alert, Button, EmptyState } from '../components/ui.jsx';

const FILTERS = [
  { key: 'live', label: 'Live now' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
];

export default function Discover() {
  const [status, setStatus] = useState('upcoming');
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 300);
  const { data, error, loading, reload } = useFetch(
    (signal) => api.get(`/auctions/discover?status=${status}${dq ? `&q=${encodeURIComponent(dq)}` : ''}`, { signal }),
    [status, dq],
  );
  const items = data?.items || [];

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1>Discover auctions</h1>
          <p className="muted">Watch a live auction, or ask to join one that has not started.</p>
        </div>
        <CodeInput size="sm" />
      </div>
      <div className="filters" style={{ marginBottom: 20 }}>
        <div className="chips" role="group" aria-label="Status">
          {FILTERS.map((f) => (
            <button key={f.key} className="chip" aria-pressed={status === f.key} onClick={() => setStatus(f.key)}>
              {f.key === 'live' && <span className="badge-live" style={{ display: 'inline-flex' }}><span className="dot" style={{ width: 6, height: 6, borderRadius: 6, background: 'var(--red)' }} /></span>}
              {f.label}
            </button>
          ))}
        </div>
        <div className="input-affix" style={{ marginLeft: 'auto', maxWidth: 320 }}>
          <span className="affix"><Search /></span>
          <input className="input" placeholder="Search by name or venue" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search auctions" />
        </div>
      </div>
      {error ? (
        <Alert>{error.message} <Button size="sm" variant="ghost" onClick={reload}>Try again</Button></Alert>
      ) : loading ? (
        <div className="grid-cards">{[0, 1, 2, 3, 4, 5].map((i) => <AuctionCardSkeleton key={i} />)}</div>
      ) : items.length ? (
        <div className="grid-cards">{items.map((a) => <AuctionCard key={a.id} auction={a} />)}</div>
      ) : (
        <div className="card">
          <EmptyState icon={Radio} title={dq ? 'No auctions match your search' : `No ${FILTERS.find((f) => f.key === status).label.toLowerCase()} auctions`}>
            {dq ? 'Try a different name or clear the search.' : 'Check another tab, or join a private auction with its code.'}
          </EmptyState>
        </div>
      )}
    </div>
  );
}
