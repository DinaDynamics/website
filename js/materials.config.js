// Surface and light controls, kept separate from the colour palettes in theme-config.js.

// Optional synthetic sun glints (js/fx.js). OFF: the hero footage now carries real sun glitter. Add a <canvas data-fx="wave"> over a video and raise `glint` to experiment.
// glint: overall strength · tightness: higher = smaller, sharper highlights · streak: horizontal stretch in source pixels
// slope: how strongly brightness edges tilt the surface · foamMask: 0-1, how much glints fade over white foam
// sun: [x, y] of the sun in screen uv (y above 1 = above the frame)
export const WATER_LIGHT = {
  glint: { glint: 0.0, tightness: 160, streak: 3.5, slope: 5.5, foamMask: 0.9, sun: [0.7, 1.15], horizon: 1.0 },
  caustic: { caustic: 1, rays: 1, glint: 0 },
  // Capabilities page: sun sparkle added to the still Blender ocean renders. horizon = where the sea ends in uv (y up);
  // twinkle: 0 = steady, 1 = each facet flashes at its own seeded phase.
  sparkle: { glint: 6, tightness: 45, streak: 4, slope: 8, foamMask: 0.35, sun: [0.64, 1.2], horizon: 0.84, twinkle: 1 }
};

// Parameters for the real-time vessel material (js/viewer.js).
export const VESSEL_MATERIAL = {
  envIntensity: 1.35,
  sunIntensity: 3.0,
  flakeScale: 38,
  flakeStrength: 0.22,
  sparkleStrength: 0.5,
  chunkyRatio: 0,
  clearcoat: 1
};
