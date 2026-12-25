import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ChevronDown } from 'lucide-react';
import { CodeJoin } from './Hero.jsx';

/** Opening screen: the platform name over a slowly spinning match ball. */
export default function TitleScreen() {
  const root = useRef(null);
  const host = useRef(null);

  useEffect(() => {
    const el = host.current;
    let alive = true;
    let scene = null;
    let ro = null;
    let io = null;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    Promise.all([import('three'), import('../three/ballScene.js')]).then(([THREE, mod]) => {
      if (!alive) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'lp-title-gl';
      try {
        scene = mod.createBallScene(THREE, canvas, { reduced });
      } catch {
        return;
      }
      el.appendChild(canvas);
      const size = () => { scene.resize(el.clientWidth, el.clientHeight); scene.render(); };
      size();
      ro = new ResizeObserver(size);
      ro.observe(el);
      // only spin while the screen is on view
      io = new IntersectionObserver(([en]) => (en.isIntersecting ? scene.start() : scene.stop()));
      io.observe(root.current);
      requestAnimationFrame(() => canvas.classList.add('is-in'));
    });
    return () => {
      alive = false;
      ro?.disconnect();
      io?.disconnect();
      scene?.dispose();
      el.querySelector('canvas')?.remove();
    };
  }, []);

  return (
    <section ref={root} className="lp-title" aria-label="Auction Room">
      <div ref={host} className="lp-title-ball" aria-hidden="true" />
      <div className="lp-title-copy">
        <p className="lp-title-kicker">Live cricket player auctions</p>
        <h1 className="lp-title-name">Auction<br />Room</h1>
        <p className="lp-title-sub">Build your squad. Outbid your friends. Hear the hammer fall.</p>
        <div className="lp-hero-actions lp-title-actions">
          <Link to="/auctions/new" className="lp-btn lp-btn-red lp-btn-lg">Create an auction</Link>
          <CodeJoin />
        </div>
      </div>
      <a href="#hero" className="lp-scroll-cue" aria-label="Scroll to the next section"><span><ChevronDown /></span></a>
    </section>
  );
}
