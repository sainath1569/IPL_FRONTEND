import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { GavelSvg } from '../Loader.jsx';

const STRIKE_MS = 1700;
const IMPACT_AT = 0.62;

/**
 * Hero-sized gavel + sound block. Rests on the block until `ref.current.strike()` is called;
 * `onImpact` fires the instant the head meets the block. Lazy three.js; SVG gavel until ready or without WebGL.
 */
export default function GavelHero({ ref, onImpact, className = '' }) {
  const host = useRef(null);
  const sceneRef = useRef(null);
  const impactRef = useRef(onImpact);
  impactRef.current = onImpact;
  const [gl, setGl] = useState(false);
  const [svgStrike, setSvgStrike] = useState(0);

  useImperativeHandle(ref, () => ({
    strike() {
      const s = sceneRef.current;
      if (s) s.play({ once: true, period: STRIKE_MS, impact: () => impactRef.current?.() });
      else {
        setSvgStrike((k) => k + 1);
        setTimeout(() => impactRef.current?.(), STRIKE_MS * IMPACT_AT);
      }
    },
  }), []);

  useEffect(() => {
    const el = host.current;
    let alive = true;
    let scene = null;
    let ro = null;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    Promise.all([import('three'), import('./gavelScene.js')]).then(([THREE, mod]) => {
      if (!alive) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'gavel-hero-gl';
      try {
        scene = mod.createGavelScene(THREE, canvas, { framing: 'hero', reduced, mode: 'once' });
      } catch {
        return;
      }
      el.appendChild(canvas);
      const size = () => { scene.resize(el.clientWidth, el.clientHeight); scene.still(0.999); };
      size();
      ro = new ResizeObserver(size);
      ro.observe(el);
      sceneRef.current = scene;
      setGl(true);
    });
    return () => {
      alive = false;
      ro?.disconnect();
      sceneRef.current = null;
      scene?.dispose();
      el.querySelector('canvas')?.remove();
    };
  }, []);

  return (
    <div ref={host} className={`gavel-hero ${gl ? 'is-gl' : ''} ${className}`} aria-hidden="true">
      {!gl && <GavelSvg key={svgStrike} size={220} animate={svgStrike ? 'once' : 'none'} className="gavel-hero-svg" />}
    </div>
  );
}
