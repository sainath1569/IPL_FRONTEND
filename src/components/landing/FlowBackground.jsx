import { useEffect, useRef, useState } from 'react';

/**
 * Satin ribbons of red light behind the landing page. Raw WebGL (no three.js), rendered at half resolution.
 * Drive it through `flow`: `flow.target` (0–1, brightness the page wants) and `flow.pulse = 1` (a hammer flash).
 */
export const flow = { target: 1, pulse: 0 };

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 r;uniform float t;uniform vec2 m;uniform float pulse;uniform float amp;uniform float narrow;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return v;}
// One satin ribbon: a soft gaussian band along dir, bent by slow low-frequency warp, folded across its width.
vec3 ribbon(vec2 p,vec2 dir,float off,float wid,float tt,float seed,out float crest){
  vec2 nr=vec2(-dir.y,dir.x);
  float al=dot(p,dir),ac=dot(p,nr);
  float w=fbm(vec2(al*.45+tt*.6+seed,ac*.3-tt*.25));
  float c=off+.16*sin(al*1.35+tt*1.4+w*2.4+seed)+(w-.5)*.42;
  float d=ac-c;
  float wd=wid*(.85+.35*sin(al*1.7-tt*.9+seed*2.));
  float body=exp(-d*d/(wd*wd));
  float fold=.5+.5*sin(d/wd*2.2+al*2.3+w*3.6-tt*1.1);
  crest=pow(fold,10.)*body*smoothstep(.15,.9,body);
  return vec3(body,fold,0.);
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*r)/r.y; p+=(m-.5)*vec2(.08,-.06);
  float tt=t*.07;
  float c1,c2;
  vec2 d1=normalize(vec2(1.,mix(.5,.95,narrow)));
  vec2 d2=normalize(vec2(1.,-.32));
  vec3 a=ribbon(p,d1,-.02,.2,tt,0.,c1);
  vec3 b=ribbon(p,d2,.38,.13,tt*.8,4.3,c2);
  vec3 deep=vec3(.16,0.,.014),red=vec3(.72,.05,.15),hot=vec3(1.,.42,.36);
  float g1=a.x*(.35+.65*a.y), g2=b.x*(.35+.65*b.y)*.45;
  float g=clamp(g1+g2,0.,1.2);
  vec3 col=deep*smoothstep(0.,.35,g)*1.6;
  col=mix(col,red,smoothstep(.22,1.,g));
  col+=hot*(c1+c2*.5)*.55;
  // Keep the area behind the headline and copy darker (left-centre).
  vec2 q=(p-vec2(mix(-.35,0.,narrow),.06))*vec2(.85,1.25);
  col*=mix(.32,1.,smoothstep(.12,.78,length(q)));
  col*=amp*(1.+pulse*1.1);
  col+=red*pulse*.16*smoothstep(1.2,0.,length(p-vec2(.45,-.2)));
  col*=smoothstep(1.45,.35,length(p*vec2(.7,1.)));
  col+=(h(gl_FragCoord.xy+fract(t))-.5)/255.;
  gl_FragColor=vec4(col,1.);
}`;

export default function FlowBackground() {
  const ref = useRef(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const c = ref.current;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let gl = null;
    try { gl = c.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'low-power' }); } catch { gl = null; }
    if (!gl) { setFallback(true); return undefined; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { setFallback(true); return undefined; }
    gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (k) => gl.getUniformLocation(pr, k);
    const uR = U('r'), uT = U('t'), uM = U('m'), uP = U('pulse'), uA = U('amp'), uN = U('narrow');

    // Half resolution (40% on phones), whatever the device pixel ratio: the light is soft, so this is the dpr cap.
    const size = () => {
      const s = window.innerWidth < 700 ? 0.4 : 0.5;
      c.width = Math.max(2, (window.innerWidth * s) | 0);
      c.height = Math.max(2, (window.innerHeight * s) | 0);
      gl.viewport(0, 0, c.width, c.height);
      dirty = true;
    };
    let dirty = true;
    size();
    window.addEventListener('resize', size);
    const mouse = [0.5, 0.5], sm = [0.5, 0.5];
    const onMove = (e) => { mouse[0] = e.clientX / window.innerWidth; mouse[1] = e.clientY / window.innerHeight; };
    window.addEventListener('pointermove', onMove, { passive: true });

    let raf = 0, last = performance.now(), time = 9, amp = flow.target;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const still = reduce?.matches;
      const pa = amp, pp = flow.pulse;
      flow.pulse *= Math.exp(-dt * 2.6);
      if (flow.pulse < 0.002) flow.pulse = 0;
      amp += (flow.target - amp) * Math.min(1, dt * 2.5);
      if (Math.abs(amp - flow.target) < 0.002) amp = flow.target;
      c.style.opacity = amp < 0.015 ? '0' : '1';
      if (amp < 0.015) return; // nothing to light: skip the draw
      if (still) {
        if (!dirty && pa === amp && pp === flow.pulse) return; // reduced motion: draw only when something changed
      } else {
        time += dt;
        sm[0] += (mouse[0] - sm[0]) * 0.04;
        sm[1] += (mouse[1] - sm[1]) * 0.04;
      }
      dirty = false;
      gl.uniform2f(uR, c.width, c.height);
      gl.uniform1f(uT, time);
      gl.uniform2f(uM, sm[0], sm[1]);
      gl.uniform1f(uP, flow.pulse);
      gl.uniform1f(uA, amp);
      gl.uniform1f(uN, window.innerWidth / window.innerHeight < 0.9 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // rAF already stops in hidden tabs; restart the clock so time doesn't jump on return.
    const onVis = () => { last = performance.now(); };
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      // Free our objects but keep the context: React dev mode mounts twice, and a lost context paints the canvas white.
      gl.deleteBuffer(buf);
      gl.deleteProgram(pr);
    };
  }, []);

  return <canvas ref={ref} className={`lp-flow ${fallback ? 'is-fallback' : ''}`} aria-hidden="true" />;
}
