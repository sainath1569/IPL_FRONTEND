// A match ball: lacquered red leather with quarter seams and a foil stamp, a raised main seam
// with six rows of cream stitching, spinning slowly on a tilted axis in the same black studio as the gavel.
import { createRenderer, createStudioEnv, disposeScene } from './studio.js';
import { leatherCanvases, toTexture } from './textures.js';

export function createBallScene(THREE, canvas, { reduced = false } = {}) {
  const renderer = createRenderer(THREE, canvas);
  const scene = new THREE.Scene();
  scene.environment = createStudioEnv(THREE, renderer, { intensity: 0.85 });

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0, 6.2);
  camera.lookAt(0, 0, 0);

  const leather = leatherCanvases({ seed: 5 });
  const ballMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: toTexture(THREE, leather.color, { srgb: true }),
    roughnessMap: toTexture(THREE, leather.rough),
    metalnessMap: toTexture(THREE, leather.metal),
    normalMap: toTexture(THREE, leather.normal),
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.55,
    metalness: 1,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  });

  const R = 1;
  const ball = new THREE.Group();
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), ballMat));

  // raised main seam on the equator
  const seamMat = new THREE.MeshPhysicalMaterial({ color: '#7a0d18', roughness: 0.6, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const seam = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 16, 200), seamMat);
  seam.rotation.x = Math.PI / 2;
  ball.add(seam);

  // stitching: three rows each side of the seam, short angled stitches
  const stitchMat = new THREE.MeshStandardMaterial({ color: '#efe3cf', roughness: 0.7 });
  const stitchGeo = new THREE.CapsuleGeometry(0.0065, 0.026, 3, 6);
  const PER_ROW = 120;
  const rows = [-0.085, -0.062, -0.04, 0.04, 0.062, 0.085];
  const stitches = new THREE.InstancedMesh(stitchGeo, stitchMat, PER_ROW * rows.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);
  let n = 0;
  rows.forEach((y, ri) => {
    const r = Math.sqrt(R * R - y * y) + 0.004;
    for (let i = 0; i < PER_ROW; i++) {
      const a = ((i + (ri % 2) * 0.5) / PER_ROW) * Math.PI * 2;
      p.set(Math.cos(a) * r, y, Math.sin(a) * r);
      e.set(0, -a, Math.sign(y) * 0.5, 'YXZ');
      q.setFromEuler(e);
      m.compose(p, q, s);
      stitches.setMatrixAt(n++, m);
    }
  });
  ball.add(stitches);

  const tilt = new THREE.Group();
  tilt.rotation.set(0.35, 0, -0.42); // seam leaning like a seamer's wrist
  tilt.add(ball);
  scene.add(tilt);

  const key = new THREE.DirectionalLight('#ffe7d1', 1.5);
  key.position.set(-3, 4, 5);
  const rimLight = new THREE.DirectionalLight('#ff2a3d', 2.2);
  rimLight.position.set(3, 1, -4);
  scene.add(key, rimLight, new THREE.AmbientLight('#ffffff', 0.08));

  let w = 0, h = 0;
  function resize(width, height) {
    if (!width || !height || (width === w && height === h)) return;
    w = width; h = height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  let raf = 0, running = false, last = 0;
  function frame(now) {
    if (!running) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    ball.rotation.y += dt * 0.9;
    tilt.rotation.x = 0.35 + Math.sin(now / 2600) * 0.05;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  return {
    resize,
    start() {
      if (reduced) { renderer.render(scene, camera); return; }
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() { running = false; cancelAnimationFrame(raf); },
    render() { renderer.render(scene, camera); },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      disposeScene(scene);
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
