import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { ChevronDown, LogOut, Menu, Plus, User, X, LayoutGrid, Compass, Users } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { initials } from '../lib/format.js';
import BrandMark from './BrandMark.jsx';
import AmbientFlow from './AmbientFlow.jsx';
import '../styles/app.css';

const LINKS = [
  { to: '/discover', label: 'Discover', icon: Compass },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  { to: '/players', label: 'Players', icon: Users },
];

export function TopNav({ transparent = false }) {
  const { user, signout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setMenuOpen(false); setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e) => { if (!menuRef.current?.contains(e.target)) setMenuOpen(false); };
    const esc = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [menuOpen]);
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const doSignout = () => { signout(); navigate('/'); };

  return (
    <>
      <header className={transparent ? 'hero-top' : 'nav'}>
        <div className="container nav-inner">
          <BrandMark to={user ? '/dashboard' : '/'} />
          <nav className="nav-links" aria-label="Main">
            {LINKS.filter((l) => user || l.to === '/discover').map((l) => (
              <NavLink key={l.to} to={l.to} className="nav-link">{l.label}</NavLink>
            ))}
          </nav>
          <div className="nav-right">
            {user ? (
              <>
                <Link to="/auctions/new" className="btn btn-outline btn-sm hide-sm"><Plus />Create auction</Link>
                <div className="menu-wrap hide-sm" ref={menuRef}>
                  <button className="user-btn" onClick={() => setMenuOpen((o) => !o)} aria-haspopup="menu" aria-expanded={menuOpen}>
                    <span className="avatar avatar-round">{initials(user.name)}</span>
                    <ChevronDown />
                  </button>
                  {menuOpen && (
                    <div className="menu" role="menu">
                      <div className="menu-head">
                        <div className="truncate" style={{ fontWeight: 600 }}>{user.name}</div>
                        <div className="tiny muted truncate">{user.email}</div>
                      </div>
                      <Link to="/profile" className="menu-item" role="menuitem"><User />Profile</Link>
                      <button className="menu-item" role="menuitem" onClick={doSignout}><LogOut />Sign out</button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/signin" className="btn btn-ghost btn-sm hide-sm">Sign in</Link>
                <Link to="/signup" className="btn btn-primary btn-sm hide-sm">Get started</Link>
              </>
            )}
            <button className="btn btn-ghost icon-btn nav-burger" onClick={() => setMobileOpen((o) => !o)} aria-label={mobileOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileOpen}>
              {mobileOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {mobileOpen && (
        <div className="mobile-menu">
          {user && (
            <div style={{ padding: '4px 4px 16px' }}>
              <div style={{ fontWeight: 600 }}>{user.name}</div>
              <div className="small muted">{user.email}</div>
            </div>
          )}
          {LINKS.filter((l) => user || l.to === '/discover').map((l) => (
            <Link key={l.to} to={l.to}><l.icon size={20} />{l.label}</Link>
          ))}
          {user ? (
            <>
              <Link to="/profile"><User size={20} />Profile</Link>
              <button className="menu-item" onClick={doSignout}><LogOut size={20} />Sign out</button>
              <Link to="/auctions/new" className="btn btn-primary btn-lg btn-block"><Plus />Create auction</Link>
            </>
          ) : (
            <>
              <Link to="/signin" className="btn btn-outline btn-lg btn-block">Sign in</Link>
              <Link to="/signup" className="btn btn-primary btn-lg btn-block" style={{ marginTop: 10 }}>Get started</Link>
            </>
          )}
        </div>
      )}
    </>
  );
}

export function Footer() {
  const { user } = useAuth();
  return (
    <footer className="footer">
      <div className="container row-between">
        <span>Auction Room · cricket player auctions for friends, clubs and leagues</span>
        <span className="row" style={{ gap: 16 }}>
          <Link to="/discover">Discover</Link>
          {user ? <Link to="/dashboard">Dashboard</Link> : <Link to="/signup">Create an account</Link>}
        </span>
      </div>
    </footer>
  );
}

export default function AppShell() {
  return (
    <div className="shell">
      <TopNav />
      <main><AmbientFlow variant="page" intensity={0.4} /><Outlet /></main>
      <Footer />
    </div>
  );
}
