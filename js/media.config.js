// Single place to swap homepage media. Paths are relative to the site root.
// All videos are silent, 1280×720, web-optimized MP4 (H.264, fast-start) in assets/dd/video/.
// `mode`: 'loop' = plays continuously while on screen · 'play' = plays once when the scene arrives · 'scrub' = scroll-seeked.

export const MEDIA = {
  // Opening ocean. Real wave footage (the sea of the current production site), graded and lit in CSS/WebGL.
  hero: {
    mp4: 'assets/dd/video/dd_ocean_loop_1280x720.mp4',
    poster: 'assets/dd/video/dd_ocean_loop_1280x720_poster.webp'
  },
  // Corrected vessel reveal: low sweep from stern quarter to bow quarter (6 s, no baked-in star flares).
  reveal: { video: {
    mp4: 'assets/dd/video/dd_vessel_reveal_1280x720.mp4',
    poster: 'assets/dd/video/dd_vessel_reveal_1280x720_poster.webp',
    mode: 'play'
  } },
  // Corrected macro push-in on the sensor dome (4 s).
  macro: { video: {
    mp4: 'assets/dd/video/dd_macro_pushin_1280x720.mp4',
    poster: 'assets/dd/video/dd_macro_pushin_1280x720_poster.webp',
    mode: 'scrub'
  } },
  orbit: {
    frames: 96,
    path: index => `assets/dd/orbit/s3_product_orbit_${String(index).padStart(4, '0')}.webp`,
    degreesPerFrame: 3.75
  },
  glb: 'assets/dd/glb/dina_trimaran_exterior.glb'
};
