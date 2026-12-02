// Design-Varianten: Szene (Raum, Tisch, Brett, Figuren, Licht) + UI-Farben
export const THEMES = [
  {
    id: 'studio', name: 'Abendstudio', desc: 'Nussbaum, Pendelleuchte, Bücherregal – gemütlich und warm.',
    scene: {
      bg: 0x100c0a, fog: [30, 70], floor: 0x1b1411, exposure: 1.05,
      table: { type: 'wood', base: '#5a361f', dark: '#2a160b' },
      frame: { type: 'wood', base: '#3b2212', dark: '#1c0e05', coord: 'rgba(240,215,170,0.85)', side: 0x2a170b },
      board: { type: 'wood', light: ['#e9cf9f', '#b88d55'], dark: ['#7b4a28', '#3e200c'] },
      pieces: { w: 0xf3e6cc, b: 0x2b1e17, rough: [0.38, 0.3], metal: 0, felt: 0x1f4d2b },
      light: { spot: 0xffd9a8, spotI: 3.2, hemiSky: 0xffe7c4, hemiGround: 0x1a1210, hemiI: 0.55, rim: 0x9db8ff },
      shade: 0x1f3a2a, decor: { shelf: true, window: true, fireflies: false, lanterns: false, columns: false, dust: true, beam: 0.13, candle: true, tea: true, rain: true, mist: false }, bloom: 0.45, ambience: 'fire',
    },
    css: {},
  },
  {
    id: 'tournament', name: 'Turnierhalle', desc: 'Hell, klar, sachlich – wie ein Vereinsturnier. Klassisches Grün-Weiß-Brett.',
    scene: {
      bg: 0xdfe3e8, fog: [40, 90], floor: 0xb9c0c8, exposure: 1.0,
      table: { type: 'wood', base: '#d8c3a0', dark: '#b39a72' },
      frame: { type: 'flat', base: '#2f4f3a', coord: 'rgba(235,240,225,0.9)', side: 0x24402f },
      board: { type: 'flat', light: ['#eeeed2', '#e2e2c4'], dark: ['#769656', '#6a8a4c'] },
      pieces: { w: 0xfafaf5, b: 0x26262a, rough: [0.45, 0.4], metal: 0, felt: 0x2c2c2c },
      light: { spot: 0xffffff, spotI: 2.0, hemiSky: 0xffffff, hemiGround: 0x9aa3ad, hemiI: 1.25, rim: 0xffffff },
      shade: 0xe8ebef, decor: { shelf: false, window: true, fireflies: false, lanterns: false, columns: false, dust: false, beam: 0, candle: false, tea: true, rain: false, mist: false }, bloom: 0.08, ambience: 'hall',
    },
    css: { '--bg': '#eef0f3', '--panel': 'rgba(255,255,255,.94)', '--line': 'rgba(20,30,40,.12)', '--line2': 'rgba(20,30,40,.3)', '--ink': '#1b1f24', '--muted': '#5f6b78', '--green': '#2f7d3a', '--green2': '#2f7d3a', '--gold': '#b7791f', '--red': '#d33a2c', '--blue': '#2f6fd6',
      '--card': '#f3f5f7', '--card2': '#ffffff', '--card3': '#e8ecf0', '--btn': '#ffffff', '--chip': '#e3e8ed', '--edge': '#c5ccd4', '--hdr': 'rgba(238,240,243,.92)', '--tb': 'rgba(255,255,255,.9)', '--hud': 'rgba(255,255,255,.92)', '--soft': '#3d4752',
      '--okbg': '#e2f3e4', '--okfg': '#1f6b2c', '--nobg': '#fbe4e1', '--nofg': '#a3261b', '--greenbg': '#e2f3e4', '--vig': 'rgba(0,0,0,.08)', 'color-scheme': 'light' },
  },
  {
    id: 'pond', name: 'Froschteich', desc: 'Dämmerung am Seerosenteich: Moos, Jade-Brett, Laternen und Glühwürmchen.',
    scene: {
      bg: 0x0b2620, fog: [24, 60], floor: 0x0f3a2c, exposure: 1.1,
      table: { type: 'stone', base: '#4d5a43', dark: '#2b3527' },
      frame: { type: 'wood', base: '#b99a62', dark: '#7d6438', coord: 'rgba(40,40,20,0.8)', side: 0x8a6d3d },
      board: { type: 'marble', light: ['#d9ead0', '#a9c79d'], dark: ['#3f6b52', '#21402f'] },
      pieces: { w: 0xf2ecd2, b: 0x1f3b2e, rough: [0.35, 0.25], metal: 0, felt: 0x5a3e1b },
      light: { spot: 0xffe28a, spotI: 2.8, hemiSky: 0xb8f0c8, hemiGround: 0x0a1f18, hemiI: 0.6, rim: 0x7fffd4 },
      shade: 0x8a6d3d, decor: { shelf: false, window: false, fireflies: true, lanterns: true, columns: false, dust: false, beam: 0.1, candle: true, tea: true, rain: false, mist: true }, bloom: 0.7, ambience: 'pond',
    },
    css: { '--bg': '#0b1f1a', '--panel': 'rgba(12,38,31,.92)', '--line': 'rgba(190,240,200,.12)', '--line2': 'rgba(190,240,200,.35)', '--ink': '#eaf6e6', '--muted': '#8fb3a1', '--green': '#b5e48c', '--green2': '#3c9a5f', '--gold': '#ffd166',
      '--card': '#123329', '--card2': '#0e2a22', '--card3': '#184034', '--btn': '#163a2f', '--chip': '#1f4a3c', '--edge': '#2f6553', '--hdr': 'rgba(6,22,18,.85)', '--tb': 'rgba(16,46,38,.8)', '--hud': 'rgba(10,34,28,.88)', '--soft': '#cfe8d6', '--greenbg': '#1d4a32', '--vig': 'rgba(0,10,8,.55)' },
  },
  {
    id: 'marble', name: 'Marmorpalast', desc: 'Schwarzer Granit, Marmorbrett, glänzende Figuren und Gold – edel und ruhig.',
    scene: {
      bg: 0x16161a, fog: [30, 75], floor: 0x1e1e24, exposure: 1.05,
      table: { type: 'stone', base: '#232328', dark: '#0f0f12' },
      frame: { type: 'flat', base: '#1a1a1f', coord: 'rgba(212,175,55,0.9)', side: 0x121216 },
      board: { type: 'marble', light: ['#f2f0ea', '#c9c4b8'], dark: ['#3a3a42', '#16161a'] },
      pieces: { w: 0xf6f1e4, b: 0x111114, rough: [0.18, 0.12], metal: 0.05, felt: 0x5c1a1a },
      light: { spot: 0xfff4e0, spotI: 3.0, hemiSky: 0xfff6e8, hemiGround: 0x141418, hemiI: 0.5, rim: 0xd4af37 },
      shade: 0xb8942e, decor: { shelf: false, window: false, fireflies: false, lanterns: false, columns: true, dust: true, beam: 0.16, candle: true, tea: false, rain: false, mist: false }, bloom: 0.5, ambience: 'hall',
    },
    css: { '--bg': '#121215', '--panel': 'rgba(24,24,28,.93)', '--line': 'rgba(212,175,55,.16)', '--line2': 'rgba(212,175,55,.45)', '--ink': '#f2efe8', '--muted': '#9c978c', '--green': '#7ed36f', '--green2': '#a3832a', '--gold': '#d4af37',
      '--card': '#1e1e23', '--card2': '#18181c', '--card3': '#26262c', '--btn': '#222228', '--chip': '#2e2e35', '--edge': '#4a4537', '--hdr': 'rgba(10,10,12,.88)', '--tb': 'rgba(30,30,36,.8)', '--hud': 'rgba(20,20,24,.9)', '--soft': '#d9d3c4', '--greenbg': '#2a2617' },
  },
  {
    id: 'night', name: 'Mondnacht', desc: 'Tiefblaue Nacht, Mondlicht durchs Fenster, silbrige Figuren.',
    scene: {
      bg: 0x0a0f24, fog: [28, 70], floor: 0x0d1430, exposure: 1.1,
      table: { type: 'wood', base: '#24304f', dark: '#121a33' },
      frame: { type: 'wood', base: '#1a2342', dark: '#0d1328', coord: 'rgba(190,210,255,0.85)', side: 0x141b35 },
      board: { type: 'wood', light: ['#cfd9ea', '#a9b7d0'], dark: ['#4a5d86', '#2b3a5e'] },
      pieces: { w: 0xe6ecf5, b: 0x1b2340, rough: [0.25, 0.22], metal: 0.25, felt: 0x2a2f55 },
      light: { spot: 0xc9dcff, spotI: 2.6, hemiSky: 0x9fb6ff, hemiGround: 0x070a18, hemiI: 0.7, rim: 0xffd27a },
      shade: 0x26305a, decor: { shelf: true, window: true, fireflies: false, lanterns: false, columns: false, dust: true, beam: 0.11, candle: true, tea: true, rain: true, mist: false }, bloom: 0.55, ambience: 'rain',
    },
    css: { '--bg': '#0a0f22', '--panel': 'rgba(16,22,48,.92)', '--line': 'rgba(170,195,255,.14)', '--line2': 'rgba(170,195,255,.4)', '--ink': '#e8eeff', '--muted': '#8e9cc4', '--green': '#7ed3a8', '--green2': '#3b5fd6', '--gold': '#ffd27a',
      '--card': '#141c3c', '--card2': '#10173a', '--card3': '#1b2550', '--btn': '#172046', '--chip': '#212c5a', '--edge': '#33407a', '--hdr': 'rgba(6,9,24,.86)', '--tb': 'rgba(20,28,62,.8)', '--hud': 'rgba(14,20,46,.9)', '--soft': '#cdd8f5', '--greenbg': '#1c2a5a' },
  },
];
export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
