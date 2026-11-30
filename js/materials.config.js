// Glitter and surface controls, kept separate from the colour palettes in theme-config.js.
// density: stars per cell (0-1) · chunky: share of large flakes · size: flake size multiplier
// intensity: peak brightness · speed: idle twinkle rate · pointer: cursor-light influence · tint: 0 silver → 1 cobalt
export const GLITTER_PRESETS = {
  'silver-fine':   { density: 0.55, chunky: 0.02, size: 0.8, intensity: 0.9, speed: 0.6, pointer: 0.8, tint: 0.0 },
  'silver-chunky': { density: 0.3,  chunky: 0.5,  size: 1.5, intensity: 1.0, speed: 0.5, pointer: 1.0, tint: 0.0 },
  'silver-mixed':  { density: 0.45, chunky: 0.16, size: 1.0, intensity: 1.0, speed: 0.6, pointer: 0.9, tint: 0.0 },
  'cobalt-glitter': { density: 0.45, chunky: 0.2, size: 1.0, intensity: 1.0, speed: 0.6, pointer: 0.9, tint: 0.7 },
  'polished-metal': { density: 0.08, chunky: 0.0, size: 1.0, intensity: 0.6, speed: 0.3, pointer: 1.0, tint: 0.0 }
};

// Parameters for the real-time vessel material (js/viewer.js).
export const VESSEL_MATERIAL = {
  envIntensity: 1.5,
  sunIntensity: 3.2,
  flakeScale: 38,
  flakeStrength: 0.35,
  sparkleStrength: 2.2,
  chunkyRatio: 0.06,
  clearcoat: 1
};
