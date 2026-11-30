// Surface and light controls, kept separate from the colour palettes in theme-config.js.

// Optional synthetic sun glints (js/fx.js). OFF: the hero footage now carries real sun glitter. Add a <canvas data-fx="wave"> over a video and raise `glint` to experiment.
// glint: overall strength · tightness: higher = smaller, sharper highlights · streak: horizontal stretch in source pixels
// slope: how strongly brightness edges tilt the surface · foamMask: 0-1, how much glints fade over white foam
// sun: [x, y] of the sun in screen uv (y above 1 = above the frame)
export const WATER_LIGHT = {
  glint: { glint: 0.0, tightness: 160, streak: 3.5, slope: 5.5, foamMask: 0.9, sun: [0.7, 1.15], horizon: 1.0 },
  caustic: { caustic: 1, rays: 1, glint: 0 }
};

// Parameters for the real-time vessel material (js/viewer.js).
export const VESSEL_MATERIAL = {
  envIntensity: 1.35,
  sunIntensity: 3.0,
  flakeScale: 38,
  flakeStrength: 0.22,
  sparkleStrength: 0.7,
  chunkyRatio: 0.02,
  clearcoat: 1
};
