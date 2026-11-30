// Interactive vessel: the optimized GLB lit by a procedural sunlit-sky environment, with a subtle flake
// clear coat and a translucent sea surface that mirrors the sun. Loaded lazily by homepage.js.

import * as THREE from 'three';
import { GLTFLoader } from 'three-addons/GLTFLoader.js';
import { DRACOLoader } from 'three-addons/DRACOLoader.js';
import { MEDIA } from './media.config.js';
import { VESSEL_MATERIAL as M } from './materials.config.js';
import { themeColors } from '../theme-config.js';

const GLITTER_NAMES = new Set(['Vessel_Silver', 'Vessel_Cobalt', 'Vessel_PearlSatin']);
const col = a => new THREE.Color(a[0], a[1], a[2]);

const GLITTER_CHUNK = /* glsl */`
  vec3 ddHash3(vec3 p){
    p = fract(p * vec3(.1031, .1030, .0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  // Seeded flake normal: fine microflakes everywhere, a few large facets.
  vec3 ddFlake(vec3 objPos, float cell, float chunkyShare, out float chunky){
    vec3 id = floor(objPos / cell);
    vec3 h = ddHash3(id);
    vec3 h2 = ddHash3(id + 17.0);
    chunky = step(1.0 - chunkyShare, h2.x);
    float tilt = mix(0.10, 0.55, chunky);
    return (h - 0.5) * 2.0 * tilt;
  }
`;

function patchGlitter(material, uniforms, kind) {
  material.userData.kind = kind;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDDPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDDPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vDDPos;\nuniform mat3 ddModelRot; uniform float ddFlakeScale; uniform float ddFlakeStrength; uniform float ddSparkle; uniform float ddChunky; uniform float ddTime;\n${GLITTER_CHUNK}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float ddChunkyFine, ddChunkyBig;
        vec3 ddFine = ddFlake(vDDPos, 1.0 / ddFlakeScale, 0.0, ddChunkyFine);
        vec3 ddBig = ddFlake(vDDPos + 3.1, 3.4 / ddFlakeScale, ddChunky, ddChunkyBig);
        vec3 ddPert = mat3(viewMatrix) * ddModelRot * (ddFine * ddFlakeStrength + ddBig * ddChunkyBig * 1.1);
        vec3 ddN = normalize(normal + ddPert);
        normal = ddN;`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          vec3 ddV = normalize(vViewPosition);
          vec3 ddL = directionalLights[0].direction;
          vec3 ddR = reflect(-ddV, ddN);
          float ddAlign = max(dot(ddR, ddL), 0.0);
          float ddTwinkle = 0.65 + 0.35 * sin(ddTime * 1.7 + dot(floor(vDDPos * ddFlakeScale), vec3(12.9, 78.2, 37.7)));
          float ddGlint = pow(ddAlign, 380.0) * ddSparkle * (0.45 + ddChunkyFine * 0.0 + ddChunkyBig * 2.2) * ddTwinkle;
          outgoingLight += vec3(1.0, 0.97, 0.92) * ddGlint;
        #endif
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'dd-glitter-' + kind;
}

function skyEnvironment(renderer, colors) {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { zenith: { value: col(colors.deep).lerp(col(colors.accent), 0.55) }, horizon: { value: col(colors.light).lerp(new THREE.Color(1, 1, 1), 0.85) }, sea: { value: col(colors.deep).multiplyScalar(0.7) }, sun: { value: new THREE.Vector3(0.55, 0.6, -0.55).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 zenith, horizon, sea, sun;
      void main(){
        float h = vD.y;
        vec3 sky = mix(horizon, zenith, pow(clamp(h, 0., 1.), 0.55));
        vec3 water = mix(horizon * 0.8 + sea * 0.2, sea, pow(clamp(-h, 0., 1.), 0.35));
        vec3 c = h > 0. ? sky : water;
        float s = max(dot(normalize(vD), sun), 0.);
        c += vec3(1.0, .96, .88) * (pow(s, 900.) * 60. + pow(s, 28.) * 1.6 + pow(s, 6.) * .25);
        // brighter window-like soft boxes keep the metal luminous
        c += vec3(.9, .95, 1.) * smoothstep(.55, .9, vD.x) * smoothstep(.0, .6, h) * .6;
        gl_FragColor = vec4(c, 1.);
      }`
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.015);
  pmrem.dispose();
  scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
  return target.texture;
}

// Rasterises where the hull meets sea level (y = 0) so the water can draw an accurate foam ring.
const MASK_EXTENT = 6.5;
function waterlineMask(root) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  const toPx = (x, z) => [(x / MASK_EXTENT * 0.5 + 0.5) * size, (z / MASK_EXTENT * 0.5 + 0.5) * size];
  const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const segments = [];
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, count = idx ? idx.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(o.matrixWorld);
      if ((P[0].y > 0 && P[1].y > 0 && P[2].y > 0) || (P[0].y < 0 && P[1].y < 0 && P[2].y < 0)) continue;
      const pts = [];
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
        if ((P[a].y > 0) !== (P[b].y > 0)) { const t = P[a].y / (P[a].y - P[b].y); pts.push(toPx(P[a].x + (P[b].x - P[a].x) * t, P[a].z + (P[b].z - P[a].z) * t)); }
      }
      if (pts.length === 2) segments.push(pts);
    }
  });
  const trace = () => { ctx.beginPath(); segments.forEach(([a, b]) => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }); ctx.stroke(); };
  ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 30; ctx.filter = 'blur(12px)'; trace();
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 12; ctx.filter = 'blur(4px)'; trace();
  ctx.filter = 'none'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; trace();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

function seaSurface(colors, uniforms) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...uniforms, ddMask: { value: null }, ddYaw: { value: 0 }, ddExtent: { value: MASK_EXTENT }, deep: { value: col(colors.deep) }, accent: { value: col(colors.accent) }, light: { value: col(colors.light) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float ddTime; uniform vec3 ddSun; uniform vec3 deep, accent, light; uniform float ddRadius; uniform sampler2D ddMask; uniform float ddYaw; uniform float ddExtent;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){
        vec2 p = vW.xz;
        float t = ddTime * 0.5;
        vec2 g = vec2(0.);
        g += vec2(cos(p.x * 1.1 + t) * 1.1, sin(p.y * 0.9 - t * 0.8) * 0.9) * 0.05;
        g += vec2(cos(p.x * 3.1 + p.y * 1.7 - t * 1.3), cos(p.y * 2.7 - p.x * 1.9 + t)) * 0.035;
        g += vec2(cos(p.x * 7.3 + t * 2.0), sin(p.y * 6.1 - t * 1.7)) * 0.018;
        vec3 n = normalize(vec3(-g.x, 1., -g.y));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1. - max(dot(n, V), 0.), 3.0);
        vec3 base = mix(deep, accent, 0.12 + 0.38 * fres);
        base = mix(base, light, fres * 0.55);
        vec3 R = reflect(-V, n);
        float sun = pow(max(dot(R, ddSun), 0.), 140.) * 1.8 + pow(max(dot(R, ddSun), 0.), 14.) * 0.25;
        // sun glints: seeded facets with a random tilt that only light when they mirror the sun; slow, soft variation
        float spark = 0.;
        for (int i = 0; i < 2; i++) {
          float cell = i == 0 ? 0.11 : 0.26;
          vec2 id = floor(p / cell); vec2 f = fract(p / cell) - 0.5;
          float r = h21(id + float(i) * 9.1);
          vec3 fn = normalize(vec3((h21(id + 3.7) - .5) * 1.1, 1., (h21(id + 8.3) - .5) * 1.1));
          float al = pow(max(dot(reflect(-V, fn), ddSun), 0.), 220.);
          float tw = 0.7 + 0.3 * sin(ddTime * (0.35 + r * 0.7) + r * 40.);
          spark += al * tw * smoothstep(.5, .0, length(f)) * (i == 0 ? 0.8 : 1.2);
        }
        float d = length(p);
        float edge = 1. - smoothstep(ddRadius * 0.45, ddRadius, d);
        float cy = cos(ddYaw), sy = sin(ddYaw);
        vec2 local = vec2(p.x * cy - p.y * sy, p.x * sy + p.y * cy);
        vec2 muv = vec2(local.x / ddExtent * 0.5 + 0.5, 1.0 - (local.y / ddExtent * 0.5 + 0.5));
        float m = texture2D(ddMask, muv).r;
        float ripple = 0.65 + 0.35 * sin(local.x * 9.0 + local.y * 7.0 - ddTime * 2.2) * sin(local.y * 5.0 + ddTime * 1.3);
        float foam = smoothstep(0.45, 0.98, m) * ripple + smoothstep(0.05, 0.6, m) * 0.35;
        float contact = exp(-pow(d / 2.7, 2.0)) * 0.18 + smoothstep(0.0, 0.5, m) * 0.18;
        vec3 c = base * (1. - contact) + vec3(1., .97, .9) * (sun + spark);
        c = mix(c, vec3(.96, 1., 1.), clamp(foam, 0., 1.) * 0.9);
        float a = (0.74 + 0.22 * fres + clamp(sun + spark, 0., 0.5) + foam * 0.5) * edge;
        gl_FragColor = vec4(c, clamp(a, 0., 1.));
      }`
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(15, 96).rotateX(-Math.PI / 2), material);
  mesh.renderOrder = 2;
  return mesh;
}

export async function createViewer(canvas, { onReady, onInteract } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const colors = themeColors();

  const scene = new THREE.Scene();
  scene.environment = skyEnvironment(renderer, colors);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
  const sunDir = new THREE.Vector3(0.55, 0.6, -0.5).normalize();
  const sun = new THREE.DirectionalLight(0xfff7eb, M.sunIntensity);
  scene.add(sun);

  const shared = {
    ddModelRot: { value: new THREE.Matrix3() }, ddFlakeScale: { value: M.flakeScale }, ddFlakeStrength: { value: M.flakeStrength },
    ddSparkle: { value: M.sparkleStrength }, ddChunky: { value: M.chunkyRatio }, ddTime: { value: 0 }
  };
  const sea = seaSurface(colors, { ddTime: shared.ddTime, ddSun: { value: sunDir.clone() }, ddRadius: { value: 15 } });
  scene.add(sea);

  const vessel = new THREE.Group();
  scene.add(vessel);

  const draco = new DRACOLoader().setDecoderPath('vendor/draco/');
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const gltf = await loader.loadAsync(MEDIA.glb);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    m.envMapIntensity = M.envIntensity;
    if (m.clearcoat !== undefined && GLITTER_NAMES.has(o.name)) { m.clearcoat = M.clearcoat; m.clearcoatRoughness = 0.04; }
    if (GLITTER_NAMES.has(o.name)) patchGlitter(m, shared, o.name);
  });
  vessel.add(gltf.scene);
  draco.dispose();
  const box = new THREE.Box3().setFromObject(vessel);
  const centre = box.getCenter(new THREE.Vector3());
  gltf.scene.position.x -= centre.x;
  gltf.scene.position.z -= centre.z;
  sea.material.uniforms.ddMask.value = waterlineMask(vessel);

  let width = 0, height = 0;
  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(2, r.width); height = Math.max(2, r.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 700 ? 1.5 : 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // keep the whole vessel in frame on tall (mobile) viewports
    camera.fov = camera.aspect < 1 ? 46 : 28;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = { goal: null, yaw: -0.55, vel: 0, dragging: false, px: 0, py: 0, tpx: 0, tpy: 0, last: 0, active: false, idle: 0 };
  canvas.addEventListener('pointerdown', e => { state.goal = null; onInteract?.(); state.dragging = true; state.last = e.clientX; state.vel = 0; state.idle = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-dragging'); });
  const end = e => { state.dragging = false; canvas.classList.remove('is-dragging'); if (e.pointerId !== undefined && canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    state.tpx = (e.clientX - r.left) / r.width - 0.5;
    state.tpy = (e.clientY - r.top) / r.height - 0.5;
    if (state.dragging) { const dx = e.clientX - state.last; state.last = e.clientX; state.yaw += dx * 0.008; state.vel = dx * 0.008; }
  });
  canvas.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { state.goal = null; onInteract?.(); state.yaw -= 0.15; state.idle = 0; e.preventDefault(); }
    if (e.key === 'ArrowRight') { state.goal = null; onInteract?.(); state.yaw += 0.15; state.idle = 0; e.preventDefault(); }
  });

  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    shared.ddTime.value += dt;
    if (state.goal !== null) {
      // ease toward the chosen view along the shortest way round
      const d = Math.atan2(Math.sin(state.goal - state.yaw), Math.cos(state.goal - state.yaw));
      state.yaw += d * (reduced.matches ? 1 : 0.09); state.idle = 0; state.vel = 0;
      if (Math.abs(d) < 0.002) state.goal = null;
    } else if (!state.dragging) {
      state.yaw += state.vel; state.vel *= 0.94;
      state.idle += dt;
      if (!reduced.matches && state.idle > 1.2) state.yaw += dt * 0.16;
    }
    state.px += (state.tpx - state.px) * 0.06; state.py += (state.tpy - state.py) * 0.06;
    vessel.rotation.y = state.yaw;
    sea.material.uniforms.ddYaw.value = state.yaw;
    vessel.updateMatrixWorld(true);
    shared.ddModelRot.value.setFromMatrix4(vessel.matrixWorld);
    const lx = sunDir.x + state.px * 2.4, ly = sunDir.y - state.py * 1.2;
    sun.position.set(lx, ly, sunDir.z).normalize().multiplyScalar(10);
    sea.material.uniforms.ddSun.value.copy(sun.position).normalize();
    const dist = camera.aspect < 1 ? 30 : 24;
    camera.position.set(state.px * 2.2, 4.4 - state.py * 1.0, dist);
    camera.lookAt(camera.aspect < 1 ? 0 : -2.4, 0.9, 0);
    renderer.render(scene, camera);
  }

  let raf = 0;
  const loop = () => { raf = 0; if (!state.active || document.hidden) return; frame(); raf = requestAnimationFrame(loop); };
  const api = {
    setActive(v) { state.active = v; if (v && !raf) raf = requestAnimationFrame(loop); if (!v && raf) { cancelAnimationFrame(raf); raf = 0; } },
    renderOnce: frame,
    turnTo(yaw) { state.goal = yaw; if (reduced.matches) frame(); },
    resize
  };
  document.addEventListener('visibilitychange', () => api.setActive(state.active));
  frame();
  onReady?.();
  return api;
}
