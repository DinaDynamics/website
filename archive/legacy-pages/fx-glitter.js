// Real-time glitter and caustic overlay. One small WebGL program per canvas.
// Flakes are placed on seeded jittered grids (stable, never frame-to-frame noise). Each flake has its own
// orientation that slowly drifts, so it flares only when it faces the cursor "sun" or its idle phase peaks.
// An optional source (video, image or canvas) modulates flake brightness so glints sit on sunlit water.

import { GLITTER_PRESETS } from './materials.config.js';

const VERT = `attribute vec2 aPos; varying vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `precision highp float;
varying vec2 vUv;
uniform vec2 uRes; uniform float uDpr; uniform float uTime; uniform vec2 uPointer; uniform float uPointerOn;
uniform sampler2D uSrc; uniform float uHasSrc; uniform vec2 uSrcScale;
uniform float uDensity; uniform float uChunky; uniform float uSize; uniform float uIntensity; uniform float uSpeed;
uniform float uPointerAmt; uniform float uTint; uniform float uSparkle;
uniform float uCaustic; uniform float uCausticTop; uniform float uRays; uniform float uHorizon;
uniform vec3 uSilver; uniform vec3 uLight; uniform vec3 uAccent;

float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
vec4 h42(vec2 p){
  vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  vec4 r = fract((q.xxyz + q.yzzx) * q.zyxx);
  return r;
}
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c) * p; }
vec2 coverUV(vec2 uv){ return (uv - 0.5) * uSrcScale + 0.5; }

vec3 flakeLayer(vec2 css, vec2 uvPx, float cell, float dens, float sizePx, float seed, float ang, float chunkyShare){
  vec2 p = rot(css, ang) / cell;
  vec2 id = floor(p); vec2 f = fract(p);
  vec4 h = h42(id + seed);
  if (h.x > dens) return vec3(0.0);
  float chunky = step(1.0 - chunkyShare, h.w);
  vec2 c = 0.5 + (h.yz - 0.5) * 0.26;
  vec2 d = (f - c) * cell;
  float s = (mix(0.55 + h.w * 0.9, 1.9 + h.w * 1.9, chunky)) * sizePx * uSize;
  float win = (1.0 - smoothstep(0.34, 0.5, abs(f.x - 0.5))) * (1.0 - smoothstep(0.34, 0.5, abs(f.y - 0.5)));

  // flake position back in screen uv, to sample the source and the pointer
  vec2 centerCss = rot((id + c) * cell, -ang);
  vec2 cuv = centerCss * uDpr / uRes;
  float mask = 1.0;
  if (uHasSrc > 0.5) {
    vec3 src = texture2D(uSrc, coverUV(cuv)).rgb;
    float luma = dot(src, vec3(0.299, 0.587, 0.114));
    mask = 0.18 + 0.82 * smoothstep(0.22, 0.72, luma);
  }
  mask *= 1.0 - smoothstep(uHorizon - 0.015, uHorizon + 0.015, cuv.y);

  float orient = h.z * 6.2831 + uTime * uSpeed * (0.25 + h.x * 0.6) * (h.y > 0.5 ? 1.0 : -1.0);
  float idle = pow(0.5 + 0.5 * sin(uTime * uSpeed * (0.9 + 2.6 * h.y) + h.w * 60.0 + h.x * 20.0), 22.0);
  vec2 toP = (uPointer - cuv) * vec2(uRes.x / uRes.y, 1.0);
  float pa = atan(toP.y, toP.x);
  float aligned = pow(max(cos(orient - pa), 0.0), 10.0 + 40.0 * h.x);
  float near = exp(-length(toP) * 1.7);
  float glint = max(idle * 0.9, aligned * near * uPointerOn * uPointerAmt * 1.6);

  float r2 = dot(d, d);
  float core = exp(-r2 / (s * s * 0.5));
  float ray = exp(-abs(d.y) / (s * 0.28)) * exp(-abs(d.x) / (s * 2.6)) + exp(-abs(d.x) / (s * 0.28)) * exp(-abs(d.y) / (s * 2.6));
  float star = (core * 1.3 + ray * 0.9 * (0.4 + 0.6 * chunky)) * win;

  vec3 col = mix(uSilver, vec3(1.0), 0.65);
  float cobalt = step(0.84, h.x) * 0.9 + uTint;
  col = mix(col, mix(uLight, uAccent, 0.35), clamp(cobalt, 0.0, 1.0) * 0.8);
  return col * star * glint * mask * (0.55 + chunky * 0.7);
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
  vec2 css = gl_FragCoord.xy / uDpr;
  vec3 acc = vec3(0.0);

  if (uSparkle > 0.001) {
    acc += flakeLayer(css, vUv, 13.0, uDensity * 0.55, 1.0, 1.0, 0.31, uChunky * 0.5);
    acc += flakeLayer(css, vUv, 21.0, uDensity * 0.5, 1.15, 7.0, 1.07, uChunky * 0.8);
    acc += flakeLayer(css, vUv, 38.0, uDensity * 0.4, 1.6, 13.0, 2.19, uChunky);
    acc += flakeLayer(css, vUv, 64.0, uDensity * 0.45, 2.2, 21.0, 0.77, min(1.0, uChunky * 1.6));
    acc *= uSparkle * uIntensity;
  }

  if (uCaustic > 0.001) {
    float aspect = uRes.x / uRes.y;
    vec2 p = vec2(vUv.x * aspect, vUv.y) * 4.2;
    float c = caustic(p, uTime * 0.7);
    float depthFade = smoothstep(uCausticTop, uCausticTop - 0.1, vUv.y);
    vec3 cc = mix(uLight, vec3(1.0), 0.45);
    acc += cc * c * c * 0.95 * uCaustic * depthFade;
    float ray = 0.5 + 0.5 * sin(dot(vUv, vec2(16.0, -5.0)) + sin(vUv.x * 7.0 + uTime * 0.25) * 1.6);
    acc += uLight * pow(ray, 3.0) * smoothstep(0.1, 0.9, vUv.y) * uRays * 0.16 * depthFade;
  }

  float a = clamp(max(max(acc.r, acc.g), acc.b), 0.0, 1.0);
  gl_FragColor = vec4(min(acc, vec3(a)), a);
}`;

const instances = new Set();
let rafId = 0;
let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => { reduced = e.matches; instances.forEach(i => i.render(true)); });
const pointer = { x: -1, y: -1, on: false };
window.addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.on = e.pointerType !== 'touch'; }, { passive: true });
document.addEventListener('pointerleave', () => { pointer.on = false; });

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
    console.warn('Glitter overlay disabled:', err.message);
    return null;
  }
  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = name => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(['uRes', 'uDpr', 'uTime', 'uPointer', 'uPointerOn', 'uSrc', 'uHasSrc', 'uSrcScale', 'uDensity', 'uChunky', 'uSize', 'uIntensity', 'uSpeed', 'uPointerAmt', 'uTint', 'uSparkle', 'uCaustic', 'uCausticTop', 'uRays', 'uHorizon', 'uSilver', 'uLight', 'uAccent'].map(n => [n, U(n)]));

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(u.uSrc, 0);

  const state = {
    ...GLITTER_PRESETS[options.preset || 'silver-mixed'],
    sparkle: 1, caustic: 0, causticTop: 0.6, rays: 0, horizon: 1.0,
    colors: { silver: [0.75, 0.75, 0.75], light: [0.44, 0.73, 1], accent: [0, 0.48, 1] },
    ...options
  };
  const inst = {
    active: false,
    source: null,
    lastSrcTime: -1,
    srcReady: false,
    px: 0.5, py: 0.5, w: 0, h: 0, dpr: 1,
    setParams(p) { Object.assign(state, p); if (!inst.active || reduced) inst.render(true); },
    setSource(el) { inst.source = el; inst.srcReady = false; inst.lastSrcTime = -1; },
    setActive(v) { inst.active = v; if (v) kick(); },
    resize() {
      const r = canvas.getBoundingClientRect();
      inst.dpr = Math.min(window.devicePixelRatio || 1, options.maxDpr || 1.5);
      inst.w = Math.max(2, Math.round(r.width * inst.dpr));
      inst.h = Math.max(2, Math.round(r.height * inst.dpr));
      if (canvas.width !== inst.w || canvas.height !== inst.h) { canvas.width = inst.w; canvas.height = inst.h; }
      gl.viewport(0, 0, inst.w, inst.h);
      inst.render(true);
    },
    render(force, now = performance.now()) {
      if (!inst.w) return;
      const r = canvas.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const t = reduced ? 3.7 : now / 1000;
      // upload the source when it changes
      const el = inst.source;
      let hasSrc = 0, scale = [1, 1];
      if (el) {
        const sw = el.videoWidth || el.naturalWidth || el.width, sh = el.videoHeight || el.naturalHeight || el.height;
        const ready = el.readyState === undefined ? sw > 0 : el.readyState >= 2;
        if (ready && sw) {
          const isVideo = el.tagName === 'VIDEO', isCanvas = el.tagName === 'CANVAS';
          const ver = isCanvas ? el._ddVersion : el.currentTime;
          if (!inst.srcReady || (isCanvas || isVideo) && ver !== inst.lastSrcTime || force) {
            try { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el); inst.srcReady = true; inst.lastSrcTime = ver; } catch (e) { inst.srcReady = false; }
          }
          if (inst.srcReady) {
            hasSrc = 1;
            const cA = inst.w / inst.h, sA = sw / sh;
            scale = options.stretchSource ? [1, 1] : [Math.min(1, cA / sA), Math.min(1, sA / cA)];
          }
        }
      }
      const tx = pointer.on ? (pointer.x - r.left) / r.width : 0.5;
      const ty = pointer.on ? 1 - (pointer.y - r.top) / r.height : 0.5;
      inst.px += (tx - inst.px) * 0.12; inst.py += (ty - inst.py) * 0.12;
      gl.uniform2f(u.uRes, inst.w, inst.h);
      gl.uniform1f(u.uDpr, inst.dpr);
      gl.uniform1f(u.uTime, t);
      gl.uniform2f(u.uPointer, inst.px, inst.py);
      gl.uniform1f(u.uPointerOn, pointer.on ? 1 : 0);
      gl.uniform1f(u.uHasSrc, hasSrc);
      gl.uniform2f(u.uSrcScale, scale[0], scale[1]);
      gl.uniform1f(u.uDensity, state.density);
      gl.uniform1f(u.uChunky, state.chunky);
      gl.uniform1f(u.uSize, state.size);
      gl.uniform1f(u.uIntensity, state.intensity);
      gl.uniform1f(u.uSpeed, state.speed);
      gl.uniform1f(u.uPointerAmt, state.pointer);
      gl.uniform1f(u.uTint, state.tint);
      gl.uniform1f(u.uSparkle, state.sparkle);
      gl.uniform1f(u.uCaustic, state.caustic);
      gl.uniform1f(u.uCausticTop, state.causticTop);
      gl.uniform1f(u.uRays, state.rays);
      gl.uniform1f(u.uHorizon, state.horizon);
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
