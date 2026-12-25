import { useEffect, useRef, useState } from 'react';
import '../styles/loader.css';

/* ------------------------------------------------------------------
   One shared WebGL gavel, lazily loaded. Only one loader shows the 3D
   gavel at a time; any other shows the SVG gavel (same pose, same timing).
   The renderer is kept for 20s after the last loader goes, so quick
   successive loads reuse it, then it is disposed.
------------------------------------------------------------------- */
let sharedPromise = null;
let shared = null;
let busy = false;
let disposeTimer = 0;

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

async function acquireGavel() {
  if (busy) return null;
  busy = true;
  clearTimeout(disposeTimer);
  try {
    if (!shared) {
      if (!webglAvailable()) throw new Error('no webgl');
      sharedPromise ||= Promise.all([import('three'), import('./three/gavelScene.js')]).then(([THREE, mod]) => {
        const canvas = document.createElement('canvas');
        canvas.className = 'gavel-gl';
        return mod.createGavelScene(THREE, canvas, { reduced: reducedMotion() });
      });
      shared = await sharedPromise;
    }
  } catch {
    busy = false;
    sharedPromise = null;
    return null;
  }
  return {
    scene: shared,
    release() {
      shared?.stop();
      shared?.canvas.remove();
      busy = false;
      clearTimeout(disposeTimer);
      disposeTimer = setTimeout(() => {
        if (busy || !shared) return;
        shared.dispose();
        shared = null;
        sharedPromise = null;
      }, 20000);
    },
  };
}

/** Flat-shaded SVG gavel used before WebGL is ready, inline in buttons, and as the no-WebGL fallback. */
export function GavelSvg({ size = 64, animate = 'loop', className = '' }) {
  const id = useRef(`g${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <svg className={`gavel-svg gv-${animate} ${className}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3d050c" />
          <stop offset=".32" stopColor="#8e1424" />
          <stop offset=".46" stopColor="#c53a4a" />
          <stop offset=".62" stopColor="#7a0e1c" />
          <stop offset="1" stopColor="#33040a" />
        </linearGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b0303f" />
          <stop offset=".45" stopColor="#7a0e1c" />
          <stop offset="1" stopColor="#3d050c" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6b4a22" />
          <stop offset=".45" stopColor="#e7c27e" />
          <stop offset="1" stopColor="#6b4a22" />
        </linearGradient>
        <linearGradient id={`${id}k`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a3a2a" />
          <stop offset="1" stopColor="#24150f" />
        </linearGradient>
      </defs>
      {/* mirrored so the head sits on the right and the handle runs left, as in the 3D model */}
      <g transform="translate(64 0) scale(-1 1)">
      {/* sound block */}
      <ellipse cx="24" cy="58.5" rx="17" ry="2.6" fill="#000" opacity=".45" />
      <path d="M8 50.5h32v4.2c0 1.9-7.2 3.3-16 3.3s-16-1.4-16-3.3z" fill={`url(#${id}k)`} />
      <ellipse className="gv-block" cx="24" cy="50.5" rx="16" ry="3.2" fill="#6e4733" />
      <ellipse className="gv-ring" cx="24" cy="50.5" rx="7" ry="1.4" fill="none" stroke="#ffd3c4" strokeWidth=".8" />
      {/* gavel, rotating about the grip */}
      <g className="gv-arm">
        <path d="M30 27.6 L57 29.2 Q59.6 30.6 57 32 L30 33.6 Z" fill={`url(#${id}h)`} />
        <rect x="29.5" y="27.4" width="3.2" height="6.4" rx="1.2" fill={`url(#${id}b)`} />
        <path d="M14.5 18.4 Q14.5 16.6 16.4 16.6 H31.6 Q33.5 16.6 33.5 18.4 V48.6 Q33.5 50.4 31.6 50.4 H16.4 Q14.5 50.4 14.5 48.6 Z" fill={`url(#${id}w)`} transform="translate(0,-2)" />
        {/* stacked rings at each end, broad brushed-brass band in the centre */}
        <path d="M15 18.6h18M15 20.4h18M15 42.6h18M15 44.4h18" stroke="#2a0307" strokeWidth=".55" opacity=".7" />
        <rect x="13.8" y="25.8" width="20.4" height="11.4" rx="1" fill={`url(#${id}b)`} />
      </g>
      </g>
    </svg>
  );
}

/** The 3D gavel striking the block, looping. Falls back to the SVG gavel until (or unless) WebGL is ready. */
export function GavelLoader({ size = 132, label = 'Loading' }) {
  const host = useRef(null);
  const [gl, setGl] = useState(false);
  useEffect(() => {
    let alive = true;
    let lease = null;
    acquireGavel().then((l) => {
      if (!alive || !l) { l?.release(); return; }
      lease = l;
      host.current?.appendChild(l.scene.canvas);
      l.scene.resize(size, size);
      l.scene.play();
      setGl(true);
    });
    return () => { alive = false; lease?.release(); };
  }, [size]);
  return (
    <div className="gavel-loader" style={{ width: size, height: size }} role="status" aria-label={label}>
      {!gl && <GavelSvg size={size * 0.62} />}
      <div ref={host} className="gavel-host" />
    </div>
  );
}

/** Whole-page or whole-panel wait. Appears after 150ms so fast loads don't flash. */
export function PageLoader({ label = 'Loading', size = 132, delay = 150 }) {
  const [show, setShow] = useState(delay === 0);
  useEffect(() => {
    if (delay === 0) return;
    const t = setTimeout(() => setShow(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  if (!show) return <div style={{ width: size, height: size }} aria-busy="true" />;
  return (
    <div className="page-loader">
      <GavelLoader size={size} label={label} />
      {label && label !== 'Loading' && <p className="page-loader-label">{label}</p>}
    </div>
  );
}

/** Small inline loader for buttons and tight spots. */
export function InlineGavel({ size = 16 }) {
  return <span className="inline-gavel" role="status" aria-label="Loading"><GavelSvg size={size + 4} animate="tap" /></span>;
}

/**
 * One strike, for moments like SOLD. Uses the 3D gavel if it is free, otherwise the SVG gavel.
 * `play` changes (e.g. a counter) trigger a new strike.
 */
export function GavelStrike({ size = 120, play = 0, onDone }) {
  const host = useRef(null);
  const [gl, setGl] = useState(false);
  const [svgKey, setSvgKey] = useState(0);
  useEffect(() => {
    let alive = true;
    let lease = null;
    acquireGavel().then((l) => {
      if (!alive) { l?.release(); return; }
      if (!l) { setGl(false); setSvgKey((k) => k + 1); setTimeout(() => onDone?.(), 1250); return; }
      lease = l;
      host.current?.appendChild(l.scene.canvas);
      l.scene.resize(size, size);
      setGl(true);
      l.scene.play({ once: true, done: () => onDone?.() });
    });
    return () => { alive = false; lease?.release(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, play]);
  return (
    <div className="gavel-loader" style={{ width: size, height: size }} aria-hidden="true">
      {!gl && <GavelSvg key={svgKey} size={size * 0.62} animate="once" />}
      <div ref={host} className="gavel-host" />
    </div>
  );
}
