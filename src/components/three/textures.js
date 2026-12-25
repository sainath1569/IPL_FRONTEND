// Procedural textures drawn on canvas: no image downloads, crisp at any size.

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Height map (grey canvas) → tangent-space normal map canvas. */
function heightToNormal(src, strength = 2) {
  const w = src.width, h = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h);
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const H = (x, y) => sd[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const nz = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      d[i] = (-dx * nz * 0.5 + 0.5) * 255;
      d[i + 1] = (dy * nz * 0.5 + 0.5) * 255;
      d[i + 2] = (nz * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

/**
 * Turned wood running along U (the lathe's axis): long fibres, slow colour drift, a few darker rings.
 * Returns { color, rough, normal } canvases.
 */
export function woodCanvases({ base = [92, 14, 24], w = 512, h = 256, seed = 7 } = {}) {
  const r = rng(seed);
  const color = canvas(w, h);
  const height = canvas(w, h);
  const c = color.getContext('2d');
  const g = height.getContext('2d');
  c.fillStyle = `rgb(${base.join(',')})`;
  c.fillRect(0, 0, w, h);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, w, h);
  // fibres: thin streaks along x with slight waviness
  for (let i = 0; i < 900; i++) {
    const y0 = r() * h;
    const len = w * (0.3 + r() * 0.9);
    const x0 = r() * w - len * 0.2;
    const amp = 1 + r() * 3;
    const dark = r() < 0.6;
    const a = 0.04 + r() * 0.09;
    c.strokeStyle = dark ? `rgba(20,0,4,${a})` : `rgba(255,120,110,${a * 0.55})`;
    g.strokeStyle = dark ? `rgba(0,0,0,${a * 1.4})` : `rgba(255,255,255,${a})`;
    const lw = 0.5 + r() * 1.6;
    c.lineWidth = lw;
    g.lineWidth = lw;
    const ph = r() * 6.28;
    c.beginPath();
    g.beginPath();
    for (let x = 0; x <= len; x += 8) {
      const yy = y0 + Math.sin(ph + x * 0.012) * amp;
      if (x === 0) { c.moveTo(x0 + x, yy); g.moveTo(x0 + x, yy); } else { c.lineTo(x0 + x, yy); g.lineTo(x0 + x, yy); }
    }
    c.stroke();
    g.stroke();
  }
  // growth rings: broad soft darker bands
  for (let i = 0; i < 7; i++) {
    const y = r() * h;
    const grd = c.createLinearGradient(0, y - 10, 0, y + 10);
    grd.addColorStop(0, 'rgba(30,0,6,0)');
    grd.addColorStop(0.5, `rgba(30,0,6,${0.12 + r() * 0.12})`);
    grd.addColorStop(1, 'rgba(30,0,6,0)');
    c.fillStyle = grd;
    c.fillRect(0, y - 10, w, 20);
  }
  const rough = canvas(w, h);
  const rc = rough.getContext('2d');
  rc.drawImage(height, 0, 0);
  rc.globalCompositeOperation = 'multiply';
  rc.fillStyle = 'rgb(120,120,120)';
  rc.fillRect(0, 0, w, h);
  return { color, rough, normal: heightToNormal(height, 1.6) };
}

/** Pebbled leather + quarter-seam grooves for an equirectangular sphere map. */
export function leatherCanvases({ w = 1024, h = 512, seed = 3, stamp = 'AUCTION ROOM' } = {}) {
  const r = rng(seed);
  const color = canvas(w, h);
  const height = canvas(w, h);
  const metal = canvas(w, h);
  const c = color.getContext('2d');
  const g = height.getContext('2d');
  const m = metal.getContext('2d');

  // base: deep lacquered red with slow tonal drift (dye takes unevenly on real leather)
  c.fillStyle = '#9b0a1b';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    const x = r() * w, y = r() * h, rad = 40 + r() * 160;
    const grd = c.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.55;
    grd.addColorStop(0, dark ? 'rgba(60,0,8,0.18)' : 'rgba(200,30,45,0.14)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = grd;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // pebble grain in height
  g.fillStyle = '#7a7a7a';
  g.fillRect(0, 0, w, h);
  const grains = Math.round((w * h) / 22);
  for (let i = 0; i < grains; i++) {
    const x = r() * w, y = r() * h;
    const s = (0.4 + r() * 0.9) * (w / 2048) * 1.6;
    const v = 112 + r() * 40;
    g.fillStyle = `rgba(${v},${v},${v},0.45)`;
    g.beginPath();
    g.arc(x, y, s, 0, 6.283);
    g.fill();
  }

  // quarter seams: on a real ball each half is two leather quarters stitched along a line perpendicular
  // to the main seam. In equirect space (main seam = equator) that line is a meridian on each hemisphere,
  // offset by 90° between halves.
  const groove = (u, y0, y1) => {
    const x = u * w;
    for (const [lw, col] of [[7, 'rgba(40,40,40,1)'], [3, 'rgba(10,10,10,1)']]) {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(x, y0);
      g.lineTo(x, y1);
      g.stroke();
    }
    c.strokeStyle = 'rgba(40,0,6,0.55)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x, y1);
    c.stroke();
    // tiny stitch dimples along the quarter seam
    for (let y = y0 + 4; y < y1 - 4; y += 9) {
      g.fillStyle = 'rgba(30,30,30,1)';
      g.fillRect(x - 6, y, 3, 2);
      g.fillRect(x + 3, y + 4, 3, 2);
    }
  };
  const top0 = h * 0.04, top1 = h * 0.46, bot0 = h * 0.54, bot1 = h * 0.96;
  groove(0.375, top0, top1); groove(0.875, top0, top1);
  groove(0.125, bot0, bot1); groove(0.625, bot0, bot1);

  // gold-foil maker's stamp on the upper half, facing camera (u≈0.75 is +Z in three's sphere UVs)
  m.fillStyle = '#000';
  m.fillRect(0, 0, w, h);
  const cx = w * 0.75, cy = h * 0.3;
  const stretch = 1 / Math.cos(((0.5 - cy / h) * Math.PI));
  const drawStamp = (ctx, fill) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(stretch, 1);
    ctx.strokeStyle = fill;
    ctx.fillStyle = fill;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 32, 0, 0, 6.283);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 52, 27, 0, 0, 6.283);
    ctx.stroke();
    ctx.font = '700 15px "Barlow Condensed", Arial Narrow, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stamp, 0, -5);
    ctx.font = '600 9px "Barlow Condensed", Arial Narrow, sans-serif';
    ctx.fillText('156 g · MATCH', 0, 11);
    ctx.restore();
  };
  drawStamp(c, '#c9a24a');
  drawStamp(m, '#fff');
  // the stamp is pressed in
  drawStamp(g, 'rgba(60,60,60,1)');

  const rough = canvas(w, h);
  const rc = rough.getContext('2d');
  rc.fillStyle = 'rgb(105,105,105)';
  rc.fillRect(0, 0, w, h);
  rc.globalAlpha = 0.5;
  rc.drawImage(height, 0, 0);
  rc.globalAlpha = 1;
  rc.globalCompositeOperation = 'source-over';
  // foil is smoother
  rc.save();
  rc.globalCompositeOperation = 'darken';
  const fm = canvas(w, h);
  const fctx = fm.getContext('2d');
  fctx.fillStyle = '#fff';
  fctx.fillRect(0, 0, w, h);
  fctx.globalCompositeOperation = 'difference';
  fctx.drawImage(metal, 0, 0);
  rc.globalAlpha = 0.6;
  rc.drawImage(fm, 0, 0);
  rc.restore();

  return { color, rough, metal, normal: heightToNormal(height, 2.4) };
}

/** Soft radial falloff used for contact shadows and impact rings. */
export function radialCanvas(size = 256, stops = [[0, 'rgba(0,0,0,0.85)'], [0.5, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']]) {
  const c = canvas(size, size);
  const ctx = c.getContext('2d');
  const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function toTexture(THREE, cnv, { srgb = false, repeat } = {}) {
  const t = new THREE.CanvasTexture(cnv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.needsUpdate = true;
  return t;
}
