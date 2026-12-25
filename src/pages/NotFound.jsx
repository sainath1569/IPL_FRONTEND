import { Link } from 'react-router';

export default function NotFound() {
  return (
    <div className="container notfound">
      <div className="stack" style={{ alignItems: 'center', gap: 16 }}>
        <div className="big">404</div>
        <h1 style={{ fontSize: 24 }}>Nothing at this address</h1>
        <p className="muted" style={{ maxWidth: 380 }}>The page may have moved, or the link was mistyped. Auction links look like /a/ABC123.</p>
        <div className="row wrap" style={{ justifyContent: 'center' }}>
          <Link to="/" className="btn btn-primary">Go home</Link>
          <Link to="/discover" className="btn btn-outline">Browse auctions</Link>
        </div>
      </div>
    </div>
  );
}
