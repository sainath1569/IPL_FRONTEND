// Auctioneer's gavel striking a sound block, modelled on a classic turned auction gavel:
// head with domed striking faces, stacked rings stepping in at each end and a brushed brass centre band;
// long tapered handle with collar rings and a knob; two-tier bevelled sound block with a flared base.
// Deep mahogany under a high-gloss lacquer. Head on the right, handle running down-left (3/4 view).
import { createRenderer, createStudioEnv, disposeScene } from './studio.js';
import { radialCanvas, toTexture, woodCanvases } from './textures.js';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInQuart = (t) => t * t * t * t;

/** Gavel angle (radians, negative = raised) and impact phase for loop time t∈[0,1). */
export function strikeCurve(t) {
  const RAISE = -0.62;
  if (t < 0.42) return { a: RAISE * easeInOut(t / 0.42), impact: -1 };
  if (t < 0.52) return { a: RAISE - 0.06 * Math.sin(((t - 0.42) / 0.1) * Math.PI * 0.5), impact: -1 };
  if (t < 0.62) return { a: lerp(RAISE - 0.06, 0, easeInQuart((t - 0.52) / 0.1)), impact: -1 };
  const s = (t - 0.62) / 0.38;
  return { a: -0.07 * Math.exp(-s * 9) * Math.abs(Math.sin(s * Math.PI * 3.2)), impact: s };
}

function lathe(THREE, pts, segs = 64) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}

function smoothProfile(THREE, pts, divisions = 120) {
  const curve = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y)));
  return curve.getPoints(divisions).map((v) => [Math.max(0, v.x), v.y]);
}

export function createGavelScene(THREE, canvas, { mode = 'loop', reduced = false, framing = 'loader' } = {}) {
  const renderer = createRenderer(THREE, canvas);
  const scene = new THREE.Scene();
  scene.environment = createStudioEnv(THREE, renderer, { intensity: 0.9 });

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  // three-quarter view: head on the right, handle running down-left toward the viewer
  if (framing === 'hero') {
    // wider than the loader so the block and the raised head sit well inside the canvas edges
    camera.fov = 30;
    camera.position.set(0.55, 1.8, 6.6);
    camera.lookAt(-0.3, 0.9, 0.3);
  } else {
    camera.position.set(0.6, 2.5, 7.2);
    camera.lookAt(-0.55, 1.05, 0.3);
  }
  camera.updateProjectionMatrix();

  // deep mahogany, high-gloss lacquer
  const wood = woodCanvases({ base: [92, 17, 22], seed: 11 });
  const mahogany = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: toTexture(THREE, wood.color, { srgb: true }),
    roughnessMap: toTexture(THREE, wood.rough),
    normalMap: toTexture(THREE, wood.normal),
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const blockWood = mahogany.clone();
  blockWood.map = toTexture(THREE, wood.color, { srgb: true, repeat: [3, 1] });
  // brushed brass: anisotropic streaks run around the band
  const brass = new THREE.MeshPhysicalMaterial({
    color: '#caa15a', metalness: 1, roughness: 0.3, anisotropy: 0.85, anisotropyRotation: Math.PI / 2,
  });

  // sound block: two stepped, bevelled tiers with a slight flare at the base
  const blockH = 0.25;
  const block = new THREE.Group();
  const blockProfile = [
    [0, 0], [0.86, 0], [0.875, 0.01], [0.868, 0.028], [0.83, 0.05], [0.81, 0.075], [0.805, 0.11], [0.815, 0.12], [0.81, 0.132],
    [0.785, 0.138], [0.73, 0.14], [0.715, 0.15], [0.71, 0.215], [0.7, 0.235], [0.68, 0.246], [0.65, blockH], [0, blockH],
  ];
  block.add(new THREE.Mesh(lathe(THREE, blockProfile, 128), blockWood));
  scene.add(block);

  // head (axis vertical at impact): domed faces, three stacked rings stepping inward at each end, brass centre band
  const headH = 1.1;
  const half = [
    [0, 0.55], [0.09, 0.548], [0.16, 0.541], [0.205, 0.53], [0.228, 0.518],
    [0.232, 0.505], [0.25, 0.5], [0.262, 0.49], [0.262, 0.47], [0.25, 0.46],
    [0.258, 0.455], [0.276, 0.448], [0.288, 0.437], [0.288, 0.412], [0.276, 0.401],
    [0.284, 0.395], [0.302, 0.388], [0.314, 0.376], [0.314, 0.345], [0.302, 0.334],
    [0.296, 0.325], [0.3, 0.3], [0.3, 0.19], [0.294, 0.186],
  ];
  const headProfile = [...half.map(([r, y]) => [r, -y]), ...[...half].reverse()];
  const head = new THREE.Group();
  head.add(new THREE.Mesh(lathe(THREE, headProfile, 128), mahogany));
  const band = new THREE.Mesh(lathe(THREE, [[0.294, -0.186], [0.31, -0.184], [0.318, -0.176], [0.318, 0.176], [0.31, 0.184], [0.294, 0.186]], 128), brass);
  head.add(band);

  // handle along +X: collar + turned rings at the head, long taper, rounded knob
  const handleProfile = [
    [0, 0.26], [0.118, 0.26], [0.132, 0.285], [0.132, 0.33], [0.114, 0.35], [0.106, 0.358],
    [0.112, 0.366], [0.124, 0.38], [0.124, 0.405], [0.11, 0.42], [0.102, 0.428],
    [0.108, 0.436], [0.116, 0.448], [0.116, 0.47], [0.104, 0.484],
    ...smoothProfile(THREE, [[0.1, 0.5], [0.096, 0.7], [0.088, 1.0], [0.08, 1.35], [0.073, 1.7], [0.069, 1.98], [0.072, 2.06]], 60),
    ...smoothProfile(THREE, [[0.078, 2.1], [0.098, 2.16], [0.11, 2.24], [0.112, 2.3], [0.102, 2.37], [0.078, 2.43], [0.045, 2.462], [0, 2.47]], 40),
  ];
  const handle = new THREE.Mesh(lathe(THREE, handleProfile, 64), mahogany);
  handle.rotation.z = -Math.PI / 2;

  const gavel = new THREE.Group();
  gavel.add(head, handle);

  const PIVOT_X = 2.15;
  const restY = blockH + headH / 2 + 0.002;
  const pivot = new THREE.Group();
  pivot.position.set(PIVOT_X, restY, 0);
  gavel.position.set(-PIVOT_X, 0, 0);
  pivot.add(gavel);
  const rig = new THREE.Group();
  rig.rotation.y = Math.PI + 0.6; // handle comes toward the viewer on the left
  rig.add(pivot);
  scene.add(rig);

  // table that fades out, contact shadows, impact ring
  const table = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 64),
    new THREE.MeshPhysicalMaterial({
      color: '#0b0908', roughness: 0.75, clearcoat: 0.15, clearcoatRoughness: 0.5, transparent: true,
      alphaMap: toTexture(THREE, radialCanvas(256, [[0, '#fff'], [0.28, '#fff'], [0.62, '#000'], [1, '#000']])),
    }),
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.001;
  scene.add(table);

  const shadowTex = toTexture(THREE, radialCanvas(256));
  const blockShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9 }));
  blockShadow.rotation.x = -Math.PI / 2;
  blockShadow.position.y = 0.002;
  const headShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  headShadow.rotation.x = -Math.PI / 2;
  const ringTex = toTexture(THREE, radialCanvas(256, [[0, 'rgba(255,200,180,0)'], [0.62, 'rgba(255,200,180,0)'], [0.72, 'rgba(255,190,170,0.6)'], [0.82, 'rgba(255,190,170,0)'], [1, 'rgba(0,0,0,0)']]));
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2;
  scene.add(blockShadow, headShadow, ring);

  const key = new THREE.DirectionalLight('#ffe7d1', 1.6);
  key.position.set(-3, 5, 4);
  const rimLight = new THREE.DirectionalLight('#ff2a3d', 1.7);
  rimLight.position.set(2, 2, -4);
  scene.add(key, rimLight, new THREE.AmbientLight('#ffffff', 0.12));

  const headWorld = new THREE.Vector3();
  function pose(t) {
    const { a, impact } = strikeCurve(t);
    pivot.rotation.z = a;
    const squash = impact >= 0 ? 1 - 0.035 * Math.exp(-impact * 14) * Math.cos(impact * 30) : 1;
    block.scale.set(1 + (1 - squash) * 0.4, squash, 1 + (1 - squash) * 0.4);
    head.getWorldPosition(headWorld);
    const lift = Math.max(0, headWorld.y - restY);
    headShadow.position.set(headWorld.x, blockH * squash + 0.003, headWorld.z);
    const s = 0.75 + lift * 0.9;
    headShadow.scale.set(s, s, s);
    headShadow.material.opacity = clamp01(0.95 - lift * 0.9);
    if (impact >= 0 && impact < 0.5) {
      const k = impact / 0.5;
      ring.visible = true;
      ring.position.set(headWorld.x, blockH * squash + 0.004, headWorld.z);
      const rs = 0.6 + k * 1.1;
      ring.scale.set(rs, rs, rs);
      ring.material.opacity = (1 - k) * 0.9;
    } else ring.visible = false;
  }

  let w = 0, h = 0;
  function resize(width, height) {
    if (width === w && height === h) return;
    w = width; h = height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  let PERIOD = 1250;
  let raf = 0, t0 = 0, running = false, onDone = null, onImpact = null, loopMode = mode, lastT = 0;
  function frame(now) {
    if (!running) return;
    if (!t0) t0 = now;
    let t = (now - t0) / PERIOD;
    const lt = t % 1;
    if (onImpact && lastT < 0.62 && lt >= 0.62) onImpact();
    lastT = lt;
    if (loopMode === 'once' && t >= 1) {
      pose(0.999);
      renderer.render(scene, camera);
      running = false;
      onDone?.();
      return;
    }
    pose(t % 1);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  return {
    canvas,
    resize,
    /** once: one strike then rest. period: ms per strike. impact: called the instant the head meets the block. */
    play({ once = false, done, impact, period = 1250 } = {}) {
      loopMode = once ? 'once' : 'loop';
      onDone = done || null;
      onImpact = impact || null;
      PERIOD = period;
      lastT = 0;
      if (reduced) { pose(once ? 0.999 : 0.3); renderer.render(scene, camera); done?.(); return; }
      running = true;
      t0 = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
    stop() { running = false; cancelAnimationFrame(raf); },
    still(t = 0.3) { pose(t); renderer.render(scene, camera); },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      disposeScene(scene);
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
