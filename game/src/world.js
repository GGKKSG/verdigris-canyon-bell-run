// The canyon itself: a river that carves the plateau, mesas, the mesa strip,
// bell gates, survey beacons, balloons and clouds. Everything is a pure
// function of position so the world is identical on every load.

export const RUNWAY = { x: 640, z: 3750, y: 168, length: 920, width: 78, heading: 0 };

export function riverX(z) {
  return 260 * Math.sin(z * 0.0011) + 140 * Math.sin(z * 0.0027 + 1.7);
}

const MESAS = [
  { x: -900, z: 500, r: 620, h: 120 },
  { x: 1050, z: 1250, r: 700, h: 140 },
  { x: -1150, z: 2100, r: 760, h: 150 },
  { x: 1250, z: 2900, r: 640, h: 110 },
  { x: -800, z: 3600, r: 700, h: 130 },
  { x: -500, z: 5000, r: 900, h: 150 },
  { x: -1500, z: -500, r: 800, h: 140 },
  { x: 1600, z: -200, r: 850, h: 150 },
];

function smoothstep(a, b, t) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export function terrainHeight(x, z) {
  // Rolling sage plateau.
  let h = 168
    + 26 * Math.sin(x * 0.0016 + 2.1) * Math.cos(z * 0.0013)
    + 14 * Math.sin(x * 0.004 + z * 0.0022)
    + 6 * Math.sin(x * 0.011) * Math.sin(z * 0.009);
  // Flat-topped mesas.
  for (const m of MESAS) {
    const d = Math.hypot(x - m.x, z - m.z);
    h += m.h * (1 - smoothstep(m.r * 0.55, m.r, d));
  }
  // The river carves its canyon through everything.
  const dRiver = Math.abs(x - riverX(z));
  const carve = 1 / (1 + Math.exp((dRiver - 310) / 68));
  h = h * (1 - carve) + (-6 + 4 * Math.sin(z * 0.01)) * carve;
  // A bench for the mesa strip: flatten a generous apron around the runway.
  const dx = Math.abs(x - RUNWAY.x);
  const dz = Math.abs(z - RUNWAY.z);
  const bench = (1 - smoothstep(RUNWAY.width * 3.4, RUNWAY.width * 8.5, dx))
    * (1 - smoothstep(RUNWAY.length * 0.66, RUNWAY.length * 1.25, dz));
  h = h * (1 - bench) + RUNWAY.y * bench;
  return h;
}

export function buildCourse(sortie) {
  const gates = [];
  const gateZ = [150, 850, 1550, 2250, 2950, 3400];
  const gateAlt = [255, 300, 235, 320, 270, 300];
  const gateOff = [0, -120, 130, -90, 110, 40];
  for (let i = 0; i < sortie.rings; i++) {
    const z = gateZ[i];
    gates.push({
      kind: 'gate', index: i,
      x: riverX(z) + gateOff[i], y: gateAlt[i], z,
      done: false,
    });
  }
  const beacons = [];
  const beaconZ = [450, 1250, 2050, 2750];
  for (let i = 0; i < sortie.beacons; i++) {
    const z = beaconZ[i];
    const side = i % 2 === 0 ? 1 : -1;
    const x = riverX(z) + side * 330;
    beacons.push({
      kind: 'beacon', index: i, x, z,
      y: terrainHeight(x, z) + 46,
      done: false,
    });
  }
  // Objectives interleave so the pilot zig-zags between river and rim.
  const objectives = [];
  const total = Math.max(gates.length, beacons.length);
  for (let i = 0; i < total; i++) {
    if (beacons[i]) objectives.push(beacons[i]);
    if (gates[i]) objectives.push(gates[i]);
  }
  objectives.push({ kind: 'land', x: RUNWAY.x, y: RUNWAY.y + 30, z: RUNWAY.z - 120, done: false });
  return { gates, beacons, objectives };
}

export const BALLOONS = [
  { x: -780, y: 470, z: 1250, hue: '#e4572e', drift: 0.6 },
  { x: 520, y: 480, z: 1750, hue: '#2a9d8f', drift: -0.4 },
  { x: -300, y: 460, z: 2550, hue: '#e9c46a', drift: 0.5 },
  { x: 760, y: 440, z: 3250, hue: '#9b5de5', drift: -0.6 },
  { x: -650, y: 500, z: 3900, hue: '#f15bb5', drift: 0.35 },
];

export const CLOUDS = Array.from({ length: 26 }, (_, i) => ({
  x: Math.sin(i * 12.9898) * 2200,
  y: 560 + (i % 5) * 55,
  z: i * 330 - 600,
  s: 130 + (i % 4) * 70,
}));

// Deterministic scatter: a pine wherever the hash says so and the ground allows.
export function pineAt(gx, gz) {
  const n = Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453;
  if (n - Math.floor(n) > 0.42) return null;
  const x = gx * 90 + ((n * 7) % 1) * 50;
  const z = gz * 90 + ((n * 13) % 1) * 50;
  const y = terrainHeight(x, z);
  if (y < 150) return null;
  if (Math.abs(x - RUNWAY.x) < 210 && Math.abs(z - RUNWAY.z) < 620) return null;
  return { x, y, z, s: 0.8 + ((n * 3) % 1) * 0.7 };
}
