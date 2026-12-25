import BrandMark from './BrandMark.jsx';
import lords from '../assets/lords.jpg';
import '../styles/app.css';
import '../styles/auth.css';

/** Full-screen Lord's photo with the sign-in card floating on top of it. */
export default function AuthLayout({ children, quote = 'Every squad starts with a bid.', sub = 'Run player auctions for your league with live bidding, purses and squad rules.' }) {
  return (
    <div className="auth-full ax">
      <img className="auth-bg" src={lords} alt="" />
      <div className="auth-shade" aria-hidden="true" />
      <header className="auth-top"><BrandMark /></header>
      <div className="auth-stage">
        <div className="auth-form">{children}</div>
        <div className="auth-copy">
          <blockquote>{quote}</blockquote>
          <p>{sub}</p>
        </div>
      </div>
    </div>
  );
}
