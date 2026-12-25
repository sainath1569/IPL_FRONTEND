import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { SearchX } from 'lucide-react';
import { api } from '../lib/api.js';
import CodeInput from '../components/CodeInput.jsx';
import { EmptyState, Spinner } from '../components/ui.jsx';

export default function JoinByCode() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  useEffect(() => {
    setError(null);
    const ctrl = new AbortController();
    api.get(`/auctions/by-code/${encodeURIComponent(code.toUpperCase())}`, { signal: ctrl.signal })
      .then(({ auction }) => navigate(`/auctions/${auction.id}`, { replace: true }))
      .catch((e) => { if (e.name !== 'AbortError') setError(e); });
    return () => ctrl.abort();
  }, [code, navigate]);

  if (!error) return <div className="page-center"><div className="stack" style={{ alignItems: 'center' }}><Spinner /><span className="muted">Finding auction {code.toUpperCase()}…</span></div></div>;
  return (
    <div className="container page">
      <div className="card" style={{ maxWidth: 560, margin: '40px auto' }}>
        <EmptyState icon={SearchX} title={error.status === 404 ? `No auction uses the code ${code.toUpperCase()}` : 'Could not open this auction'}
          action={<div className="stack" style={{ alignItems: 'center' }}><CodeInput size="sm" label="Try again" /><Link to="/discover" className="link small" style={{ marginTop: 8 }}>Browse public auctions</Link></div>}>
          {error.status === 404 ? 'Check the code with your organiser. Codes are six letters and numbers.' : error.message}
        </EmptyState>
      </div>
    </div>
  );
}
