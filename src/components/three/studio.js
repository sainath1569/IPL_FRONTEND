// A black photo studio for glossy objects: a few softboxes in the dark, baked into a PMREM env map.
// Gloss reads as real only when there is something specific to reflect; an empty or white room reads as CG.

export function createStudioEnv(THREE, renderer, { warm = '#ffe2c4', rim = '#ff2a3d', intensity = 1 } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050404');
  const box = (w, h, color, strength, pos, look) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength * intensity), side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(...pos);
    m.lookAt(...look);
    scene.add(m);
  };
  // key: large warm softbox up-left-front
  box(6, 3.2, warm, 6, [-5, 5, 5], [0, 0, 0]);
  // strip light on the right for a long edge highlight
  box(0.7, 7, '#ffffff', 5, [6, 1.5, 1], [0, 0, 0]);
  // red rim from behind
  box(5, 2.2, rim, 4, [2, 2.5, -6], [0, 0, 0]);
  // faint floor bounce
  box(10, 10, '#2a1414', 0.6, [0, -6, 0], [0, 0, 0]);
  // small top kicker
  box(2, 2, '#ffffff', 3, [0, 8, 0], [0, 0, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.035).texture;
  pmrem.dispose();
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}

/** Shared renderer factory with sane defaults for our scenes. */
export function createRenderer(THREE, canvas, { alpha = true, antialias = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha, antialias, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  return renderer;
}

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function disposeScene(scene) {
  scene.traverse((o) => {
    o.geometry?.dispose?.();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const k of Object.keys(m)) if (m[k]?.isTexture) m[k].dispose();
      m.dispose();
    }
  });
}
