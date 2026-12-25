import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../lib/auth.jsx';
import BrandMark from '../components/BrandMark.jsx';
import FlowBackground, { flow } from '../components/landing/FlowBackground.jsx';
import TitleScreen from '../components/landing/TitleScreen.jsx';
import Hero from '../components/landing/Hero.jsx';
import OnTheBlock from '../components/landing/OnTheBlock.jsx';
import AuctionDay from '../components/landing/AuctionDay.jsx';
import Scoreboard from '../components/landing/Scoreboard.jsx';
import LiveRoomPreview from '../components/landing/LiveRoomPreview.jsx';
import FinalCta, { DiscoverStrip, LandingFooter } from '../components/landing/FinalCta.jsx';
import { clamp, useReveal } from '../components/landing/data.jsx';
import '../styles/app.css';
import '../styles/landing.css';

function LandingNav() {
  const { user } = useAuth();
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`lp-nav ${solid ? 'is-solid' : ''}`}>
      <BrandMark />
      <nav className="lp-nav-links" aria-label="Sections">
        <a href="#block">On the block</a>
        <a href="#how">How it works</a>
        <a href="#board">Scoreboard</a>
        <a href="#room">Live room</a>
      </nav>
      <div className="lp-nav-cta">
        {user
          ? <Link to="/dashboard" className="lp-btn lp-btn-glass lp-btn-sm">Dashboard</Link>
          : <Link to="/signin" className="lp-btn lp-btn-glass lp-btn-sm lp-nav-signin">Sign in</Link>}
        <Link to="/auctions/new" className="lp-btn lp-btn-red lp-btn-sm">Create auction</Link>
      </div>
    </header>
  );
}

export default function Landing() {
  const root = useRef(null);
  useReveal(root);

  // The red light is the stage light: full in the hero, fading smoothly to a low glow behind the content,
  // back up for the live room and the final call. Continuous, so there is no seam between sections.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const hero = root.current?.querySelector('.lp-hero');
      const room = root.current?.querySelector('#room');
      const hb = hero ? hero.getBoundingClientRect().bottom : 0;
      const h = clamp(hb / vh); // 1 at the top, 0 once the hero has scrolled away
      const rt = room ? room.getBoundingClientRect().top : Infinity;
      const endLight = clamp((vh * 1.1 - rt) / (vh * 0.8)) * 0.55;
      flow.target = Math.max(0.16, h * h * (3 - 2 * h), endLight);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      flow.target = 1;
    };
  }, []);

  return (
    <div ref={root} className="lp">
      <FlowBackground />
      <LandingNav />
      <main>
        <TitleScreen />
        <Hero />
        <OnTheBlock />
        <AuctionDay />
        <Scoreboard />
        <LiveRoomPreview />
        <DiscoverStrip />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
