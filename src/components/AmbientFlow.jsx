import { useEffect, useRef, useState } from 'react';
import '../styles/ambient.css';

/*
  AmbientFlow: the brand's light. Slow, silky ribbons of red on black, soft-focus.

  <AmbientFlow variant="hero" />                  full-bleed WebGL flow (landing)
  <AmbientFlow variant="stage" pulse={seq} />     WebGL flow, calmer; brightens briefly whenever `pulse` changes (new bid)
  <AmbientFlow variant="page" />                  CSS-only glow along the top edge (app pages, behind headers)
  <AmbientFlow variant="auth" />                  CSS-only, medium (auth form side)

  Props: variant, intensity 0–1 (default per variant), pulse (any changing value), className, style.
  It fills its nearest positioned ancestor (position:absolute; inset:0), ignores pointer events and sits
  at z-index 0: give siblings position:relative + z-index:1.
  Reduced motion: renders one still frame (WebGL) or no drift (CSS). No WebGL: falls back to the CSS layers.
*/

const DEFAULT_INTENSITY = { hero: 1, stage: 0.7, page: 0.55, auth: 0.75 };

export default function AmbientFlow({ variant = 'page', intensity, pulse, className = '', style }) {
  const level = intensity ?? DEFAULT_INTENSITY[variant] ?? 0.6;
  const wantsGL = variant === 'hero' || variant === 'stage';
  const [glFailed, setGlFailed] = useState(false);
  const useGL = wantsGL && !glFailed;
  return (
    <div className={`ambient ambient-${variant} ${className}`} style={{ '--amb': level, ...style }} aria-hidden="true">
      {useGL ? <FlowCanvas variant={variant} intensity={level} pulse={pulse} onFail={() => setGlFailed(true)} /> : <CssFlow />}
    </div>
  );
}

function CssFlow() {
  return (
    <div className="amb-css">
      <span className="amb-b amb-b1" />
      <span className="amb-b amb-b2" />
      <span className="amb-b amb-b3" />
    </div>
  );
}

const VERT = `
attribute vec2 a;
varying vec2 vUv;
void main(){ vUv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }`;

// Satin: a few long ribbons of red light on black. A smooth, slowly warped stream coordinate;
// each ribbon is a soft gaussian band with a sharper bright core (the sheen), fading in and out along its length.
const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uIntensity;
uniform float uPulse;
uniform float uCalm;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
float band(float s, float c, float w){ float d = (s - c) / w; return exp(-d * d); }

void main(){
  float aspect = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  p += uMouse * 0.05;
  float t = uTime * mix(0.11, 0.06, uCalm);

  // smooth large-scale warp (silk folds)
  vec2 w = p;
  w += 0.32 * vec2(sin(w.y * 1.4 + t * 1.1), sin(w.x * 1.2 - t * 0.9));
  w += 0.16 * vec2(sin(w.y * 2.3 - t * 0.7 + 1.3), sin(w.x * 1.9 + t * 0.8 + 2.1));
  float n = fbm(w * 0.9 + vec2(t * 0.25, -t * 0.2));
  float s = w.x * 0.55 - w.y * 0.95 + (n - 0.5) * 0.9;

  float body = 0.0, core = 0.0;
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float c = -0.62 + fi * 0.58 + 0.12 * sin(t * 0.8 + fi * 2.4);
    float width = 0.16 + 0.06 * sin(t * 0.6 + fi * 1.7);
    float along = 0.5 + 0.5 * sin(w.x * 1.1 + w.y * 0.5 + t * 0.9 + fi * 2.1);
    along = smoothstep(0.05, 1.0, along);
    float amp = fi == 1.0 ? 1.0 : 0.7;
    body += band(s, c, width) * along * amp;
    core += band(s, c + 0.02, width * 0.28) * along * amp;
  }
  float vign = smoothstep(1.35, 0.25, length(p * vec2(0.8, 1.1)));
  float k = uIntensity * vign * (1.0 + uPulse * 0.9);
  body *= k; core *= k;

  vec3 deep = vec3(0.24, 0.006, 0.025);
  vec3 red = vec3(0.74, 0.035, 0.11);
  vec3 hot = vec3(1.0, 0.36, 0.2);
  vec3 col = deep * smoothstep(0.0, 0.5, body);
  col = mix(col, red, smoothstep(0.25, 0.95, body));
  col = mix(col, hot, smoothstep(0.35, 1.0, core) * 0.7);
  col += vec3(1.0, 0.8, 0.7) * pow(core, 3.0) * 0.18 * uIntensity;
  col += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

function FlowCanvas({ variant, intensity, pulse, onFail }) {
  const ref = useRef(null);
  const state = useRef({ pulse: 0, intensity, mouse: [0, 0], target: [0, 0] });
  state.current.intensity = intensity;
  const failRef = useRef(onFail);
  failRef.current = onFail;

  // pulse: bump on every change after mount
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    state.current.pulse = 1;
  }, [pulse]);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' });
    if (!gl || gl.isContextLost()) { failRef.current(); return; }
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) {
      console.warn('AmbientFlow: falling back to CSS', e);
      failRef.current();
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(prog, n);
    const uRes = u('uRes'), uTime = u('uTime'), uMouse = u('uMouse'), uInt = u('uIntensity'), uPulse = u('uPulse'), uCalm = u('uCalm');
    gl.uniform1f(uCalm, variant === 'stage' ? 1 : 0);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // The flow is soft-focus: render at a fraction of the CSS size and let the browser upscale it.
    const SCALE = variant === 'hero' ? 0.5 : 0.4;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(2, Math.round(canvas.clientWidth * dpr * SCALE));
      const h = Math.max(2, Math.round(canvas.clientHeight * dpr * SCALE));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uRes, w, h);
    };
    const ro = new ResizeObserver(() => { resize(); if (!running) draw(performance.now()); });

    const s = state.current;
    const t0 = performance.now() - 40000; // start mid-flow, not from a flat first frame
    let raf = 0, running = false, visible = true, last = performance.now();
    const draw = (now) => {
      const dt = Math.min(64, now - last) / 1000;
      last = now;
      s.mouse[0] += (s.target[0] - s.mouse[0]) * Math.min(1, dt * 2.5);
      s.mouse[1] += (s.target[1] - s.mouse[1]) * Math.min(1, dt * 2.5);
      s.pulse = Math.max(0, s.pulse - dt * 1.4);
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.uniform2f(uMouse, s.mouse[0], s.mouse[1]);
      gl.uniform1f(uInt, s.intensity);
      gl.uniform1f(uPulse, s.pulse);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now) => {
      if (!running) return;
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    const update = () => {
      const should = visible && !document.hidden && !reduced;
      if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
      if (!should && running) { running = false; cancelAnimationFrame(raf); }
    };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }, { rootMargin: '100px' });
    const onVis = () => update();
    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      s.target[0] = ((e.clientX - r.left) / r.width - 0.5) * 2;
      s.target[1] = -((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    resize();
    draw(performance.now());
    ro.observe(canvas);
    io.observe(canvas);
    document.addEventListener('visibilitychange', onVis);
    if (variant === 'hero') window.addEventListener('pointermove', onMove, { passive: true });
    update();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onMove);
      // Free our objects but keep the context: React may mount this effect again on the same canvas.
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [variant]);

  return <canvas ref={ref} className="amb-gl" />;
}
