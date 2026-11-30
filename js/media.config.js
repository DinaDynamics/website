// Single place to swap homepage media. Paths are relative to the site root.
//
// TO INTEGRATE THE CORRECTED VIDEOS: copy the approved files into assets/dd/video/ and fill in
// `video` below (leave `null` to keep the still placeholder). Nothing else needs to change.
//   reveal.video = { webm: 'assets/dd/video/dd_vessel_reveal_1280x720.webm',
//                    mp4:  'assets/dd/video/dd_vessel_reveal_1280x720.mp4',
//                    poster: 'assets/dd/img/s2_reveal_1280.webp',
//                    mode: 'play' }   // 'play' = plays once when the scene arrives, 'scrub' = scroll-seeked
// The macro slot works the same way.

export const MEDIA = {
  reveal: { video: null },
  macro: { video: null },
  orbit: {
    frames: 96,
    path: index => `assets/dd/orbit/s3_product_orbit_${String(index).padStart(4, '0')}.webp`,
    degreesPerFrame: 3.75
  },
  glb: 'assets/dd/glb/dina_trimaran_exterior.glb'
};
