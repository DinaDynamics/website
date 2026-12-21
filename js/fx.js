// Water light overlays. One small WebGL program per canvas, two physically motivated effects:
//
//  • sun glints: the footage itself is treated as a height field. Its local brightness gradient gives a
//    surface slope; a pixel glints only when that slope mirrors the sun toward the camera
//    (Blinn-Phong half vector). Highlights therefore travel with the real waves, stay on sun-facing
//    slopes, stretch horizontally like glitter on open water and fade over foam. No particles are
//    scattered. For still renders, `twinkle` lets each seeded facet catch the sun briefly at its own phase.
//  • caustics + light shafts for the underwater scene.
//
// Tune in the `WATER_LIGHT` table in js/materials.config.js, not here.

import { WATER_LIGHT } from './materials.config.js';

const VERT = `attribute vec2 aPos; varying vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `precision highp float;
varying vec2 vUv;
uniform vec2 uRes; uniform float uTime; uniform vec2 uSun;
uniform sampler2D uSrc; uniform float uHasSrc; uniform vec2 uSrcScale; uniform vec2 uTexel;
uniform float uTwinkle; uniform float uGlint; uniform float uTight; uniform float uStreak; uniform float uSlope; uniform float uFoamMask; uniform float uHorizon;
uniform float uCaustic; uniform float uCausticTop; uniform float uRays;
uniform vec3 uSilver; uniform vec3 uLight; uniform vec3 uAccent;

vec2 coverUV(vec2 uv){ return (uv - 0.5) * uSrcScale + 0.5; }
float luma(vec2 uv){ return dot(texture2D(uSrc, uv).rgb, vec3(0.299, 0.587, 0.114)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Round, slightly horizontal glints on a jittered ~4px grid. Each facet catches the sun briefly at its own seeded phase,
// so sparkle comes and goes like light on moving water instead of flashing together.
float twinkle(vec2 uv){
  vec2 px = uv * uRes / 5.0;
  vec2 cell = floor(px);
  vec2 f = fract(px) - (vec2(hash(cell + 1.7), hash(cell + 5.3)) * 0.5 + 0.25);
  float dotShape = smoothstep(0.4, 0.0, length(f * vec2(0.65, 1.0)));
  float ph = fract(uTime * 0.23 + hash(cell) * 7.0);
  float flash = smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.08, 0.46, ph));
  float steady = step(0.7, hash(cell + 9.1)) * 0.35;
  return dotShape * clamp(flash + steady, 0.0, 1.0);
}

vec3 sunGlints(vec2 uv){
  vec2 suv = coverUV(uv);
  // slope of the surface from the brightness gradient, averaged along the horizontal so glints streak
  vec2 g = vec2(0.0); float foam = 0.0;
  for (int i = -2; i <= 2; i++) {
    vec2 c = suv + vec2(float(i) * uStreak, 0.0) * uTexel;
    g.x += luma(c + vec2(uTexel.x * 2.0, 0.0)) - luma(c - vec2(uTexel.x * 2.0, 0.0));
    g.y += luma(c + vec2(0.0, uTexel.y * 2.0)) - luma(c - vec2(0.0, uTexel.y * 2.0));
    foam += luma(c);
  }
  g *= 0.2 * uSlope; foam *= 0.2;
  vec3 n = normalize(vec3(-g.x, -g.y, 1.0));
  // sun low in the sky above the frame: the mirror half vector tilts toward it
  vec2 toSun = uSun - uv;
  vec3 L = normalize(vec3(toSun.x * 0.9, toSun.y * 0.9 + 0.35, 0.55));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float nh = max(dot(n, H), 0.0);
  float spec = pow(nh, uTight) + mix(0.18 * pow(nh, uTight * 0.18), 0.0, uTwinkle);
  // brighter where the sun's reflection path crosses the frame, with slow cloud-like dapple
  float path = exp(-pow((uv.x - uSun.x) * 1.35, 2.0)) * (0.35 + 0.65 * smoothstep(1.0, 0.0, uv.y));
  float dapple = 0.62 + 0.38 * vnoise(uv * vec2(3.0, 5.0) + vec2(uTime * 0.025, -uTime * 0.018));
  float notFoam = 1.0 - smoothstep(0.5, 0.82, foam) * uFoamMask;
  float horizon = 1.0 - smoothstep(uHorizon - 0.02, uHorizon + 0.02, uv.y);
  vec3 col = mix(vec3(1.0, 0.97, 0.9), uLight, 0.28);
  return col * spec * path * dapple * notFoam * horizon * uGlint * (uTwinkle > 0.0 ? mix(1.0, twinkle(uv), uTwinkle) : 1.0);
}

float caustic(vec2 p, float t){
  vec2 q = p; float v = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    q += vec2(sin(q.y * 1.7 + t * 0.5 + fi * 1.7), cos(q.x * 1.5 - t * 0.6 + fi * 2.3)) * 0.5 / (1.0 + fi * 0.6);
    float g = sin(q.x * 3.0) * sin(q.y * 3.0 + fi);
    v += pow(1.0 - abs(g), 5.0) / (1.0 + fi * 0.5);
  }
  return v * 0.5;
}

void main(){
  vec3 acc = vec3(0.0);
  if (uGlint > 0.001 && uHasSrc > 0.5) acc += sunGlints(vUv);

  if (uCaustic > 0.001) {
    float aspect = uRes.x / uRes.y;
    vec2 p = vec2(vUv.x * aspect, vUv.y) * 4.2;
    float c = caustic(p, uTime * 0.7);
    float depthFade = smoothstep(uCausticTop, uCausticTop - 0.1, vUv.y);
    vec3 cc = mix(uLight, vec3(1.0), 0.45);
    acc += cc * c * c * 0.38 * uCaustic * depthFade;
    float ray = 0.5 + 0.5 * sin(dot(vUv, vec2(16.0, -5.0)) + sin(vUv.x * 7.0 + uTime * 0.25) * 1.6);
    acc += uLight * pow(ray, 3.0) * smoothstep(0.1, 0.9, vUv.y) * uRays * 0.1 * depthFade;
  }

  float a = clamp(max(max(acc.r, acc.g), acc.b), 0.0, 1.0);
  gl_FragColor = vec4(min(acc, vec3(a)), a);
}`;

const instances = new Set();
let rafId = 0;
let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { reduced = e.matches; instances.forEach(i => i.render(true)); });
const pointer = { x: 0.5, on: false };
window.addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth; pointer.on = e.pointerType !== 'touch'; }, { passive: true });

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

function loop(now) {
  rafId = 0;
  let any = false;
  instances.forEach(i => { if (i.active) { any = true; i.render(false, now); } });
  if (any && !reduced && !document.hidden) rafId = requestAnimationFrame(loop);
}
function kick() { if (!rafId && !reduced && !document.hidden) rafId = requestAnimationFrame(loop); }
document.addEventListener('visibilitychange', kick);

export function createFx(canvas, options = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (err) {
    console.warn('Water light overlay disabled:', err.message);
    return null;
  }
  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['uRes', 'uTime', 'uTwinkle', 'uSun', 'uSrc', 'uHasSrc', 'uSrcScale', 'uTexel', 'uGlint', 'uTight', 'uStreak', 'uSlope', 'uFoamMask', 'uHorizon', 'uCaustic', 'uCausticTop', 'uRays', 'uSilver', 'uLight', 'uAccent'].map(n => [n, gl.getUniformLocation(program, n)]));

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(u.uSrc, 0);

  const state = {
    ...WATER_LIGHT.glint, glint: 0, caustic: 0, causticTop: 0.6, rays: 0,
    colors: { silver: [0.75, 0.75, 0.75], light: [0.44, 0.73, 1], accent: [0, 0.48, 1] },
    ...options
  };
  const inst = {
    active: false, source: null, lastSrcTime: -1, srcReady: false, w: 0, h: 0, sunX: state.sun?.[0] ?? 0.7,
    setParams(p) { Object.assign(state, p); if (!inst.active || reduced) inst.render(true); },
    setSource(el) { inst.source = el; inst.srcReady = false; inst.lastSrcTime = -1; },
    setActive(v) { inst.active = v; if (v) kick(); },
    resize() {
      const r = canvas.getBoundingClientRect();
      const scale = Math.min(window.devicePixelRatio || 1, options.maxDpr || 1) * (options.scale || 1);
      inst.w = Math.max(2, Math.round(r.width * scale));
      inst.h = Math.max(2, Math.round(r.height * scale));
      if (canvas.width !== inst.w || canvas.height !== inst.h) { canvas.width = inst.w; canvas.height = inst.h; }
      gl.viewport(0, 0, inst.w, inst.h);
      inst.render(true);
    },
    render(force, now = performance.now()) {
      if (!inst.w) return;
      const r = canvas.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const t = reduced ? 3.7 : now / 1000;
      const el = inst.source;
      let hasSrc = 0, scale = [1, 1], texel = [1 / 1280, 1 / 720];
      if (el) {
        const sw = el.videoWidth || el.naturalWidth || el.width, sh = el.videoHeight || el.naturalHeight || el.height;
        const ready = el.readyState === undefined ? sw > 0 : el.readyState >= 2;
        if (ready && sw) {
          const isVideo = el.tagName === 'VIDEO';
          const ver = isVideo ? el.currentTime : 0;
          if (!inst.srcReady || (isVideo && ver !== inst.lastSrcTime) || force) {
            try { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); inst.srcReady = true; inst.lastSrcTime = ver; } catch (e) { inst.srcReady = false; }
          }
          if (inst.srcReady) {
            hasSrc = 1;
            const cA = inst.w / inst.h, sA = sw / sh;
            scale = [Math.min(1, cA / sA), Math.min(1, sA / cA)];
            texel = [1 / sw, 1 / sh];
          }
        }
      }
      // the sun drifts a little with the pointer, so reflections respond to the viewer
      const targetX = (state.sun?.[0] ?? 0.7) + (pointer.on && !reduced ? (pointer.x - 0.5) * 0.12 : 0);
      inst.sunX += (targetX - inst.sunX) * 0.05;
      gl.uniform2f(u.uRes, inst.w, inst.h);
      gl.uniform1f(u.uTime, t);
      gl.uniform2f(u.uSun, inst.sunX, state.sun?.[1] ?? 1.15);
      gl.uniform1f(u.uHasSrc, hasSrc);
      gl.uniform2f(u.uSrcScale, scale[0], scale[1]);
      gl.uniform2f(u.uTexel, texel[0], texel[1]);
      gl.uniform1f(u.uTwinkle, state.twinkle ?? 0);
      gl.uniform1f(u.uGlint, state.glint);
      gl.uniform1f(u.uTight, state.tightness);
      gl.uniform1f(u.uStreak, state.streak);
      gl.uniform1f(u.uSlope, state.slope);
      gl.uniform1f(u.uFoamMask, state.foamMask);
      gl.uniform1f(u.uHorizon, state.horizon ?? 1);
      gl.uniform1f(u.uCaustic, state.caustic);
      gl.uniform1f(u.uCausticTop, state.causticTop);
      gl.uniform1f(u.uRays, state.rays);
      gl.uniform3fv(u.uSilver, state.colors.silver);
      gl.uniform3fv(u.uLight, state.colors.light);
      gl.uniform3fv(u.uAccent, state.colors.accent);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
  instances.add(inst);
  new ResizeObserver(() => inst.resize()).observe(canvas);
  new IntersectionObserver(entries => inst.setActive(entries[0].isIntersecting), { rootMargin: '10% 0px' }).observe(canvas);
  inst.resize();
  return inst;
}
