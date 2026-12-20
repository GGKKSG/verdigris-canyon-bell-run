// Verdigris Canyon — Sunken Bell Run: sorties, palettes and tuning constants.

export const GAME_TITLE = 'VERDIGRIS CANYON';
export const GAME_SUBTITLE = 'The Sunken Bell Run';

export const TUNING = {
  stallSpeed: 27,        // m/s, below this the nose drops and the horn sounds
  maxSpeed: 96,
  cruiseSpeed: 58,
  ringRadius: 58,
  beaconRadius: 95,
  startFuel: 100,
  fuelBurnPerSecond: 0.32,
  viewDistance: 2100,
};

export const PALETTES = {
  golden: {
    skyTop: '#2e6f8e', skyMid: '#7fb6c4', horizon: '#f6d9a8', sun: '#fff3cf',
    fog: [246, 217, 168], river: '#1f8a8c', riverLight: '#7fd4c9',
    strata: ['#c98a5a', '#b4653f', '#9c5138', '#c47b4a', '#8a9a5b', '#d9c08a'],
    hud: '#ffe9b8', accent: '#ffb454', teal: '#35d0c0',
  },
  morning: {
    skyTop: '#3a7ca5', skyMid: '#9fd0dd', horizon: '#fdf0d0', sun: '#fffbe8',
    fog: [226, 238, 220], river: '#178f96', riverLight: '#9fe8dc',
    strata: ['#d09a68', '#bc7147', '#a35a3c', '#cd8752', '#7f9c5f', '#e2cc96'],
    hud: '#eafff4', accent: '#ffb454', teal: '#2fd4c4',
  },
  dusk: {
    skyTop: '#2c2a55', skyMid: '#7a4a72', horizon: '#ff9e64', sun: '#ffd9a0',
    fog: [214, 138, 110], river: '#2a7f8f', riverLight: '#8fd8d2',
    strata: ['#a96a4e', '#8d4f3d', '#77402f', '#a05f42', '#5f7050', '#c8a878'],
    hud: '#ffe3c2', accent: '#ffc46b', teal: '#4fe0cf',
  },
};

export const SORTIES = [
  {
    id: 'bell',
    name: 'Sortie I — The Bell Gates',
    brief: 'Thread five bronze bell gates down the river canyon, then land on the mesa strip.',
    palette: 'golden',
    rings: 5,
    beacons: 0,
    fuel: 100,
    parTime: 210,
    wind: 0,
  },
  {
    id: 'beacons',
    name: 'Sortie II — Canyon Beacons',
    brief: 'Wake four survey beacons with low passes, thread three gates, and bring her home.',
    palette: 'morning',
    rings: 3,
    beacons: 4,
    fuel: 88,
    parTime: 240,
    wind: 3.5,
  },
  {
    id: 'dusk',
    name: 'Sortie III — Dusk at the Atoll Strip',
    brief: 'A short tank, a crosswind, six gates between the balloons, and a lit strip at dusk.',
    palette: 'dusk',
    rings: 6,
    beacons: 0,
    fuel: 64,
    parTime: 200,
    wind: -5,
  },
];

export const CONTROLS = [
  ['W / S', 'Throttle up / down'],
  ['← → or A / D', 'Bank left / right'],
  ['↑ ↓', 'Pitch down / up (stick)'],
  ['Mouse', 'Steer toward the pointer'],
  ['F', 'Flaps'],
  ['G', 'Landing gear'],
  ['Space', 'Air brake'],
  ['C', 'Chase / cockpit camera'],
  ['P', 'Pause'],
  ['R', 'Restart sortie'],
];
