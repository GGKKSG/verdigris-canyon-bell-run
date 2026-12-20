// Verdigris Canyon — The Sunken Bell Run.
// A complete flight game: three sorties down a river canyon, bronze bell
// gates, survey beacons, fuel and hull management, and a mesa-strip landing.
// Keyboard and mouse, chase and cockpit cameras, synthesised sound.

import { GAME_TITLE, GAME_SUBTITLE, SORTIES, PALETTES, CONTROLS, TUNING } from './config.js';
import { buildCourse, riverX, RUNWAY } from './world.js';
import { newFlight, stepFlight } from './flight.js';
import { Renderer } from './render.js';
import { drawAircraft, drawCockpit } from './aircraft.js';
import { drawHud, objectiveText } from './hud.js';
import { SoundDeck } from './audio.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const sound = new SoundDeck();
window.addEventListener('resize', () => renderer.resize());

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  mode: 'menu',           // menu | flying | paused | complete | crashed
  sortieIndex: 0,
  sortie: SORTIES[0],
  palette: PALETTES[SORTIES[0].palette],
  course: buildCourse(SORTIES[0]),
  objectiveIndex: 0,
  flight: newFlight(SORTIES[0]),
  cameraMode: 'chase',
  score: 0,
  elapsed: 0,
  time: 0,
  toast: '',
  toastUntil: 0,
  grade: '',
  bellStep: 0,
  hornAt: 0,
  menuCards: [],
};

function bestScore(id) {
  try { return Number(localStorage.getItem('verdigris-best-' + id) || 0); } catch { return 0; }
}
function saveBest(id, score) {
  try {
    if (score > bestScore(id)) localStorage.setItem('verdigris-best-' + id, String(score));
  } catch { /* private mode: scores simply do not persist */ }
}

function startSortie(index) {
  state.sortieIndex = index;
  state.sortie = SORTIES[index];
  state.palette = PALETTES[state.sortie.palette];
  state.course = buildCourse(state.sortie);
  state.objectiveIndex = 0;
  state.flight = newFlight(state.sortie);
  state.cameraMode = 'chase';
  state.score = 0;
  state.elapsed = 0;
  state.bellStep = 0;
  state.mode = 'flying';
  toast(`${state.sortie.name} — ${objectiveText(state.course.objectives[0], state.flight)}`);
  sound.start();
}

function toast(text, seconds = 3.4) {
  state.toast = text;
  state.toastUntil = state.time + seconds;
}

function finishSortie() {
  const f = state.flight;
  const timeBonus = Math.max(0, Math.round((state.sortie.parTime - state.elapsed) * 12));
  const fuelBonus = Math.round(f.fuel * 18);
  const hullBonus = Math.round(f.hull * 14);
  let landingBonus = 0;
  if (f.touchdown) {
    landingBonus = 2500
      + Math.max(0, 900 - Math.round(f.touchdown.centerline * 22))
      + Math.max(0, 700 - Math.round(Math.abs(f.touchdown.sink) * 90))
      + (f.touchdown.belly ? -1200 : 0);
  }
  state.score += timeBonus + fuelBonus + hullBonus + Math.max(0, landingBonus);
  state.breakdown = { timeBonus, fuelBonus, hullBonus, landingBonus: Math.max(0, landingBonus) };
  const ratio = state.score / (state.course.objectives.length * 1900);
  state.grade = ratio > 1.05 ? 'S — Bellringer' : ratio > 0.82 ? 'A — Canyon Ace'
    : ratio > 0.58 ? 'B — Steady Hand' : 'C — Home in One Piece';
  saveBest(state.sortie.id, state.score);
  state.mode = 'complete';
  sound.bell(12);
}

function checkObjectives(prevZ) {
  const f = state.flight;
  const objective = state.course.objectives[state.objectiveIndex];
  if (!objective) return;
  if (objective.kind === 'gate') {
    const dist = Math.hypot(objective.x - f.x, objective.y - f.y, objective.z - f.z);
    const crossed = prevZ < objective.z && f.z >= objective.z;
    const radial = Math.hypot(objective.x - f.x, objective.y - f.y);
    if (dist < TUNING.ringRadius * 0.92 || (crossed && radial < TUNING.ringRadius)) {
      objective.done = true;
      const centreBonus = Math.max(0, Math.round(600 - radial * 9));
      state.score += 1500 + centreBonus;
      sound.bell(state.bellStep += 2);
      toast(`Bell gate ${objective.index + 1} rung! +${1500 + centreBonus}`);
      state.objectiveIndex++;
    } else if (crossed) {
      toast(`Gate ${objective.index + 1} missed — the bell stays silent.`);
      state.objectiveIndex++;
    }
  } else if (objective.kind === 'beacon') {
    const dist = Math.hypot(objective.x - f.x, objective.z - f.z);
    if (dist < TUNING.beaconRadius && Math.abs(objective.y - f.y) < 110) {
      objective.done = true;
      state.score += 1200;
      sound.bell(state.bellStep += 3);
      toast(`Beacon ${objective.index + 1} awake! +1200`);
      state.objectiveIndex++;
    } else if (f.z > objective.z + 420) {
      toast(`Beacon ${objective.index + 1} left dark behind you.`);
      state.objectiveIndex++;
    }
  } else if (objective.kind === 'land' && f.landed) {
    objective.done = true;
    state.objectiveIndex++;
    sound.thud();
    finishSortie();
  }
}

// ---- Input -------------------------------------------------------------
const keys = new Set();
const mouse = { x: 0.5, y: 0.5, active: false };
window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  if (state.mode === 'menu' && ['Digit1', 'Digit2', 'Digit3'].includes(event.code)) {
    startSortie(Number(event.code.slice(-1)) - 1);
  } else if (state.mode === 'flying' || state.mode === 'paused') {
    if (event.code === 'KeyF') { state.flight.flaps = !state.flight.flaps; toast(state.flight.flaps ? 'Flaps down' : 'Flaps up', 1.4); }
    if (event.code === 'KeyG') { state.flight.gear = !state.flight.gear; toast(state.flight.gear ? 'Gear down — three greens' : 'Gear up', 1.4); }
    if (event.code === 'KeyC') state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (event.code === 'KeyP') state.mode = state.mode === 'paused' ? 'flying' : 'paused';
    if (event.code === 'KeyR') startSortie(state.sortieIndex);
    if (event.code === 'KeyM') { sound.muted = !sound.muted; toast(sound.muted ? 'Sound off' : 'Sound on', 1.4); }
  } else if ((state.mode === 'complete' || state.mode === 'crashed') && event.code === 'Enter') {
    state.mode = 'menu';
  } else if ((state.mode === 'complete' || state.mode === 'crashed') && event.code === 'KeyR') {
    startSortie(state.sortieIndex);
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('mousemove', (event) => {
  mouse.x = event.clientX / window.innerWidth;
  mouse.y = event.clientY / window.innerHeight;
  mouse.active = true;
});
canvas.addEventListener('click', (event) => {
  if (state.mode === 'menu') {
    for (const card of state.menuCards) {
      if (event.clientX >= card.x && event.clientX <= card.x + card.w
        && event.clientY >= card.y && event.clientY <= card.y + card.h) {
        startSortie(card.index);
        return;
      }
    }
  } else if (state.mode === 'complete' || state.mode === 'crashed') {
    state.mode = 'menu';
  }
});

function readInput() {
  const input = { throttle: 0, pitch: 0, roll: 0 };
  if (keys.has('KeyW')) input.throttle += 1;
  if (keys.has('KeyS')) input.throttle -= 1;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) input.roll -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) input.roll += 1;
  if (keys.has('ArrowUp')) input.pitch -= 1;    // stick forward: nose down
  if (keys.has('ArrowDown')) input.pitch += 1;  // stick back: nose up
  if (mouse.active && input.roll === 0 && input.pitch === 0) {
    const dx = mouse.x - 0.5;
    const dy = mouse.y - 0.5;
    if (Math.abs(dx) > 0.07) input.roll = Math.max(-1, Math.min(1, dx * 2.6));
    if (Math.abs(dy) > 0.07) input.pitch = Math.max(-1, Math.min(1, -dy * 2.4));
  }
  state.flight.brake = keys.has('Space');
  return input;
}

// ---- Overlays ----------------------------------------------------------
function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(14,22,26,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawMenu(ctx, w, h) {
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(10,18,22,0.82)');
  grad.addColorStop(0.58, 'rgba(10,18,22,0.42)');
  grad.addColorStop(1, 'rgba(10,18,22,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb454';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('A  F L I G H T  G A M E  O F  B E L L S  A N D  C A N Y O N S', 54, 74);
  ctx.fillStyle = '#fff6dd';
  ctx.font = '900 58px Georgia, serif';
  ctx.fillText(GAME_TITLE, 50, 132);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'italic 600 27px Georgia, serif';
  ctx.fillText(GAME_SUBTITLE, 54, 172);
  ctx.fillStyle = 'rgba(255,246,221,0.92)';
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillText('Thread the bronze bell gates down the river, wake the canyon', 54, 206);
  ctx.fillText('beacons, mind your fuel — and put her down on the mesa strip.', 54, 229);

  state.menuCards = [];
  SORTIES.forEach((sortie, i) => {
    const x = 54, y = 258 + i * 104, cw = Math.min(520, w * 0.46), ch = 90;
    state.menuCards.push({ x, y, w: cw, h: ch, index: i });
    panel(ctx, x, y, cw, ch, 0.78);
    ctx.fillStyle = '#ffb454';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.  ${sortie.name}`, x + 20, y + 30);
    ctx.fillStyle = 'rgba(255,246,221,0.92)';
    ctx.font = '400 14px system-ui, sans-serif';
    const words = sortie.brief.split(' ');
    let line = '', ly = y + 53;
    for (const word of words) {
      if (ctx.measureText(line + word).width > cw - 130) {
        ctx.fillText(line, x + 20, ly);
        ly += 19;
        line = '';
      }
      line += word + ' ';
    }
    ctx.fillText(line, x + 20, ly);
    const best = bestScore(sortie.id);
    ctx.fillStyle = '#7be495';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(best ? `BEST ${best.toLocaleString()}` : 'NOT FLOWN', x + cw - 18, y + 30);
    ctx.textAlign = 'left';
  });

  const cx = Math.min(w - 330, 54 + Math.min(520, w * 0.46) + 36);
  if (w > 980) {
    panel(ctx, cx, 258, 300, 298, 0.66);
    ctx.fillStyle = '#ffb454';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('CONTROLS', cx + 20, 288);
    ctx.font = '600 13.5px system-ui, sans-serif';
    CONTROLS.forEach(([key, action], i) => {
      ctx.fillStyle = '#ffd98a';
      ctx.fillText(key, cx + 20, 316 + i * 24);
      ctx.fillStyle = 'rgba(255,246,221,0.92)';
      ctx.fillText(action, cx + 128, 316 + i * 24);
    });
  }
  ctx.fillStyle = 'rgba(255,246,221,0.85)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Click a sortie or press 1 · 2 · 3 to fly.  M mutes the engine.', 54, h - 34);
}

function drawEndCard(ctx, w, h) {
  const f = state.flight;
  panel(ctx, w / 2 - 300, h / 2 - 205, 600, 410, 0.84);
  ctx.textAlign = 'center';
  if (state.mode === 'complete') {
    ctx.fillStyle = '#7be495';
    ctx.font = '900 40px Georgia, serif';
    ctx.fillText(f.touchdown?.belly ? 'DOWN — ON HER BELLY' : 'A FINE LANDING', w / 2, h / 2 - 142);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'italic 600 22px Georgia, serif';
    ctx.fillText(state.grade, w / 2, h / 2 - 106);
    ctx.fillStyle = '#fff6dd';
    ctx.font = '600 17px system-ui, sans-serif';
    const rows = [
      ['Objectives rung', `${state.course.objectives.filter((o) => o.done).length} / ${state.course.objectives.length}`],
      ['Landing bonus', `+${state.breakdown.landingBonus.toLocaleString()}`],
      ['Time bonus', `+${state.breakdown.timeBonus.toLocaleString()}`],
      ['Fuel remaining', `${Math.round(f.fuel)}%  (+${state.breakdown.fuelBonus.toLocaleString()})`],
      ['Hull remaining', `${Math.round(f.hull)}%  (+${state.breakdown.hullBonus.toLocaleString()})`],
      ['Touchdown', `${Math.round(f.touchdown.speed * 1.944)} kt, sink ${Math.abs(f.touchdown.sink).toFixed(1)} m/s`],
    ];
    rows.forEach(([label, value], i) => {
      ctx.textAlign = 'left';
      ctx.fillText(label, w / 2 - 210, h / 2 - 58 + i * 32);
      ctx.textAlign = 'right';
      ctx.fillText(value, w / 2 + 210, h / 2 - 58 + i * 32);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb454';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText(`SCORE  ${state.score.toLocaleString()}`, w / 2, h / 2 + 158);
  } else {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = '900 40px Georgia, serif';
    ctx.fillText('THE CANYON KEEPS HER', w / 2, h / 2 - 110);
    ctx.fillStyle = '#fff6dd';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('The Bell Runner is down among the strata.', w / 2, h / 2 - 62);
    ctx.fillText(`Objectives rung: ${state.course.objectives.filter((o) => o.done).length} / ${state.course.objectives.length}`, w / 2, h / 2 - 24);
    ctx.fillStyle = '#ffb454';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(`SCORE  ${state.score.toLocaleString()}`, w / 2, h / 2 + 40);
  }
  ctx.fillStyle = 'rgba(255,246,221,0.88)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Press R to fly it again · Enter for the sortie board', w / 2, h / 2 + 192);
}

// ---- Screenshot compositions -------------------------------------------
// ?shot=cover|cockpit|river|dusk freezes a composed moment of real gameplay
// so the entry screenshots are honest renders of the game's own code.
function applyShot(name) {
  const presets = {
    cover: () => {
      startSortie(0);
      const f = state.flight;
      Object.assign(f, { x: state.course.objectives[1].x + 98, y: 296, z: 515, yaw: -0.17, pitch: 0.03, roll: -0.3, speed: 63, throttle: 0.8, fuel: 82 });
      state.course.objectives[0].done = true;
      state.objectiveIndex = 1;
      state.score = 1980;
      state.elapsed = 74;
      state.time = 12.4;
    },
    cockpit: () => {
      startSortie(0);
      const f = state.flight;
      Object.assign(f, {
        x: RUNWAY.x - 18, y: RUNWAY.y + 86, z: RUNWAY.z - 820,
        yaw: 0.035, pitch: -0.055, roll: 0.06, speed: 39, throttle: 0.36,
        fuel: 47, gear: true, flaps: true, verticalSpeed: -2.4,
      });
      state.course.objectives.forEach((o) => { if (o.kind === 'gate') o.done = true; });
      state.objectiveIndex = state.course.objectives.length - 1;
      state.cameraMode = 'cockpit';
      state.score = 10450;
      state.elapsed = 168;
      state.time = 30.2;
    },
    river: () => {
      startSortie(1);
      const f = state.flight;
      Object.assign(f, { x: riverX(1120) + 40, y: 205, z: 1120, yaw: 0.1, pitch: -0.02, roll: 0.42, speed: 57, throttle: 0.74, fuel: 71 });
      state.course.objectives[0].done = true;
      state.course.objectives[1].done = true;
      state.objectiveIndex = 2;
      state.score = 4620;
      state.elapsed = 96;
      state.time = 20.7;
    },
    dusk: () => {
      startSortie(2);
      const f = state.flight;
      Object.assign(f, { x: riverX(2560) - 60, y: 335, z: 2560, yaw: 0.14, pitch: 0.05, roll: -0.48, speed: 66, throttle: 0.84, fuel: 38 });
      state.course.objectives.slice(0, 4).forEach((o) => { o.done = true; });
      state.objectiveIndex = 4;
      state.score = 8120;
      state.elapsed = 121;
      state.time = 44.9;
    },
  };
  if (presets[name]) {
    presets[name]();
    state.toast = '';
    sound.muted = true;
  }
}
if (shot) applyShot(shot);

// ---- Main loop ----------------------------------------------------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = shot ? 0 : Math.min(0.05, (now - last) / 1000);
  last = now;
  const ctx = renderer.ctx;
  const { w, h } = renderer;

  if (state.mode === 'menu' && !shot) {
    // Attract mode: the Bell Runner cruises the canyon behind the board.
    state.time += dt;
    const f = state.flight;
    f.z += 42 * dt;
    f.x = riverX(f.z);
    f.y = 295 + Math.sin(state.time * 0.4) * 22;
    f.roll = Math.sin(state.time * 0.33) * 0.34;
    f.yaw = Math.cos(f.z * 0.0011) * 0.28;
    if (f.z > 3200) f.z = -650;
  } else if (state.mode === 'flying' && dt > 0) {
    state.time += dt;
    state.elapsed += dt;
    const prevZ = state.flight.z;
    stepFlight(state.flight, readInput(), state.sortie, dt);
    checkObjectives(prevZ);
    if (state.flight.crashed) {
      state.mode = 'crashed';
      sound.thud();
    }
    if (state.flight.stalled && state.time > state.hornAt) {
      sound.horn();
      state.hornAt = state.time + 0.85;
    }
  }
  sound.update(state.flight, state.mode === 'flying');

  renderer.drawWorld(state);
  if (state.cameraMode === 'cockpit' && state.mode !== 'menu') {
    drawCockpit(ctx, w, h, state.flight, state.time);
  } else if (state.mode !== 'menu') {
    drawAircraft(ctx, w, h, state.flight, state.time);
  }

  if (state.mode === 'menu') {
    drawMenu(ctx, w, h);
  } else {
    drawHud(ctx, w, h, state, renderer);
    if (state.toast && state.time < state.toastUntil) {
      ctx.font = '800 19px system-ui, sans-serif';
      const tw = ctx.measureText(state.toast).width;
      panel(ctx, w / 2 - tw / 2 - 20, 96, tw + 40, 42, 0.68);
      ctx.fillStyle = '#fff6dd';
      ctx.textAlign = 'center';
      ctx.fillText(state.toast, w / 2, 124);
    }
    if (state.mode === 'paused') {
      panel(ctx, w / 2 - 190, h / 2 - 90, 380, 180, 0.82);
      ctx.fillStyle = '#fff6dd';
      ctx.font = '900 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', w / 2, h / 2 - 22);
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText('P to resume · R to restart · C camera', w / 2, h / 2 + 22);
      ctx.fillText('W/S throttle · arrows stick · F flaps · G gear', w / 2, h / 2 + 50);
    }
    if (state.mode === 'complete' || state.mode === 'crashed') drawEndCard(ctx, w, h);
  }
}
requestAnimationFrame(frame);
