/**
 * Mount the 3D gavel + sound block on a canvas. three.js loads lazily on first call (its own chunk).
 *
 *   const g = await mountGavelHero(canvas, { framing: 'hero' });
 *   g.resize(w, h);           // CSS pixels; DPR is capped at 2 internally
 *   g.still(0.999);           // render the resting pose
 *   g.play({ once: true, period: 1700, impact: () => {...}, done: () => {...} });  // one strike
 *   g.play({ period: 1250 }); // loop (loader)
 *   g.stop(); g.dispose();
 *
 * opts: framing 'hero' | 'loader', reduced (defaults to prefers-reduced-motion).
 * Rejects when WebGL is unavailable: keep a fallback (e.g. <GavelSvg/> from Loader.jsx).
 */
export async function mountGavelHero(canvas, { framing = 'hero', reduced } = {}) {
  const [THREE, mod] = await Promise.all([import('three'), import('./gavelScene.js')]);
  const r = reduced ?? !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return mod.createGavelScene(THREE, canvas, { framing, reduced: r, mode: 'once' });
}
