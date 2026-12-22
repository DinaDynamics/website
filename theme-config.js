// Shared by the homepage and the internal material playground.
// Change data-theme on the homepage's <html> element to select a palette.
export const THEMES = {
  // The site default: sampled from the daylight sea footage that opens the homepage (navy troughs, azure water, clear sky).
  'mediterranean': { id: 'mediterranean', name: 'Mediterranean Daylight', silver: '#C0C0C0', darkBg: '#06213D', deepBlue: '#045483', accentPrimary: '#0A78C2', accentLight: '#9CCBEF' },
  'chanukah-royal': { id: 'chanukah-royal', name: 'Chanukah Royal', silver: '#C0C0C0', darkBg: '#050F20', deepBlue: '#0038B8', accentPrimary: '#0066FF', accentLight: '#70B9FF' },
  'electric-cobalt': { id: 'electric-cobalt', name: 'Electric Cobalt', silver: '#C0C0C0', darkBg: '#050F20', deepBlue: '#0047AB', accentPrimary: '#007BFF', accentLight: '#70B9FF' },
  'imperial-sapphire': { id: 'imperial-sapphire', name: 'Imperial Sapphire', silver: '#C0C0C0', darkBg: '#081426', deepBlue: '#123B78', accentPrimary: '#2463EB', accentLight: '#A7C7E7' },
  'arctic-steel': { id: 'arctic-steel', name: 'Arctic Steel', silver: '#C0C0C0', darkBg: '#101C2C', deepBlue: '#345675', accentPrimary: '#7099BB', accentLight: '#D3E9F5' },
  'deep-atlantic': { id: 'deep-atlantic', name: 'Deep Atlantic', silver: '#C0C0C0', darkBg: '#031E30', deepBlue: '#00506E', accentPrimary: '#0087A3', accentLight: '#8CC9DA' },
  'midnight-titanium': { id: 'midnight-titanium', name: 'Midnight Titanium', silver: '#C0C0C0', darkBg: '#080D17', deepBlue: '#192B49', accentPrimary: '#4568A0', accentLight: '#B0C4DE' }
};

export function applyTheme(name = 'mediterranean') {
  const theme = THEMES[name] || THEMES.mediterranean;
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  Object.entries({
    '--brand-silver': theme.silver,
    '--bg-primary': theme.darkBg,
    '--accent-deep': theme.deepBlue,
    '--accent-primary': theme.accentPrimary,
    '--accent-light': theme.accentLight,
    // Semantic tokens derived from the five core values. Components and shaders read these, never raw hex.
    // Neutral daylight and silver remain independent of the selected ocean palette.
    '--text-primary': `color-mix(in srgb, ${theme.silver} 16%, #ffffff)`,
    '--text-secondary': `color-mix(in srgb, ${theme.silver} 45%, #ffffff)`,
    '--text-on-light': theme.darkBg,
    '--text-on-accent': '#FFFFFF',
    '--glow-primary': theme.accentLight,
    '--metal-dark': `color-mix(in srgb, ${theme.silver} 38%, ${theme.deepBlue})`,
    '--metal-mid': theme.silver,
    '--metal-light': `color-mix(in srgb, ${theme.silver} 40%, #FFFFFF)`
  }).forEach(([key, value]) => root.style.setProperty(key, value));
  return theme;
}

// Palette values for WebGL uniforms, as [r, g, b] in 0..1. Re-read after applyTheme().
export function themeColors(name = document.documentElement.dataset.theme) {
  const theme = THEMES[name] || THEMES.mediterranean;
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return { silver: rgb(theme.silver), navy: rgb(theme.darkBg), deep: rgb(theme.deepBlue), accent: rgb(theme.accentPrimary), light: rgb(theme.accentLight) };
}
