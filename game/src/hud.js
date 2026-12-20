// Heads-up display: compass tape, speed and altitude tapes, objective
// banner, target diamond, minimap, fuel and hull bars, and warnings.
// Everything a screenshot needs to read as a flight game at a glance.

import { headingDegrees, knots, feet } from './flight.js';
import { riverX, RUNWAY } from './world.js';

function panel(ctx, x, y, w, h, alpha = 0.52) {
  ctx.fillStyle = `rgba(16,24,28,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function tape(ctx, x, y, w, h, value, step, label, unit, colour) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.clip();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const pxPerUnit = h / (step * 6);
  const first = Math.floor((value - step * 3.4) / step) * step;
  for (let v = first; v <= value + step * 3.4; v += step) {
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) * pxPerUnit;
    ctx.strokeStyle = 'rgba(255,240,200,0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 8, ty);
    ctx.lineTo(x + 22, ty);
    ctx.moveTo(x + w - 22, ty);
    ctx.lineTo(x + w - 8, ty);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,246,221,0.92)';
    ctx.fillText(String(Math.round(v)), x + w / 2, ty + 4.5);
  }
  ctx.restore();
  // Current value box in the middle.
  ctx.fillStyle = '#10181c';
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x + 5, y + h / 2 - 17, w - 10, 34, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(value)}`, x + w / 2, y + h / 2 + 2);
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillText(unit, x + w / 2, y + h / 2 + 14);
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y - 8);
}

function compass(ctx, w, flight, palette) {
  const cw = Math.min(520, w * 0.44);
  const x = w / 2 - cw / 2;
  const y = 16;
  panel(ctx, x, y, cw, 44, 0.46);
  const heading = headingDegrees(flight);
  const pxPerDeg = cw / 110;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, cw, 44, 10);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round((heading + d) / 5) * 5) % 360 + 360) % 360;
    const offset = ((deg - heading + 540) % 360) - 180;
    const tx = w / 2 + offset * pxPerDeg;
    if (tx < x + 8 || tx > x + cw - 8) continue;
    const major = deg % 30 === 0;
    ctx.strokeStyle = 'rgba(255,240,200,0.8)';
    ctx.lineWidth = major ? 2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(tx, y + 30);
    ctx.lineTo(tx, y + (major ? 18 : 24));
    ctx.stroke();
    if (major) {
      const names = { 0: 'N', 30: '03', 60: '06', 90: 'E', 120: '12', 150: '15', 180: 'S', 210: '21', 240: '24', 270: 'W', 300: '30', 330: '33' };
      ctx.fillStyle = deg === 0 ? palette.accent : '#fff6dd';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(names[deg], tx, y + 15);
    }
  }
  ctx.restore();
  // Lubber line and digital heading.
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 44);
  ctx.lineTo(w / 2 + 7, y + 44);
  ctx.lineTo(w / 2, y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')}°`, w / 2, y + 62);
}

function minimap(ctx, w, h, flight, course, objectiveIndex, palette) {
  const mw = 168, mh = 208;
  const x = w - mw - 118, y = h - mh - 18;
  panel(ctx, x, y, mw, mh, 0.58);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, mw, mh, 10);
  ctx.clip();
  const scaleX = mw / 3100;
  const scaleZ = mh / 5200;
  const mapX = (wx) => x + mw / 2 + wx * scaleX;
  const mapY = (wz) => y + mh - 14 - (wz + 800) * scaleZ;
  // River thread.
  ctx.strokeStyle = palette.teal;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let z = -800; z <= 4400; z += 160) {
    const px = mapX(riverX(z)), py = mapY(z);
    if (z === -800) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Runway.
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(mapX(RUNWAY.x) - 3, mapY(RUNWAY.z + RUNWAY.length / 2), 6, RUNWAY.length * scaleZ);
  ctx.fillStyle = palette.accent;
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('STRIP', mapX(RUNWAY.x) - 7, mapY(RUNWAY.z));
  // Objectives.
  course.objectives.forEach((obj, i) => {
    if (obj.kind === 'land') return;
    ctx.fillStyle = obj.done ? '#7be495' : i === objectiveIndex ? palette.accent : 'rgba(255,246,221,0.75)';
    ctx.beginPath();
    ctx.arc(mapX(obj.x), mapY(obj.z), i === objectiveIndex ? 5.5 : 3.6, 0, Math.PI * 2);
    ctx.fill();
  });
  // Aircraft arrow.
  const ax = mapX(flight.x), ay = mapY(flight.z);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(flight.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#10181c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CANYON CHART', x + 12, y + 18);
}

function bar(ctx, x, y, w, label, value, colour) {
  ctx.fillStyle = 'rgba(255,240,200,0.92)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(16,24,28,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 12, 6);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.min(1, value / 100)), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(value)}`, x + w, y - 5);
}

export function objectiveText(objective, flight) {
  if (!objective) return 'Sortie complete';
  const dist = Math.round(Math.hypot(objective.x - flight.x, objective.z - flight.z));
  if (objective.kind === 'gate') return `Thread bell gate ${objective.index + 1} · ${dist} m`;
  if (objective.kind === 'beacon') return `Low pass over beacon ${objective.index + 1} · ${dist} m`;
  return `Land on the mesa strip · ${dist} m`;
}

export function drawHud(ctx, w, h, state, renderer) {
  const { flight, sortie, palette, course, objectiveIndex, score, elapsed, time } = state;
  const objective = course.objectives[objectiveIndex];

  compass(ctx, w, flight, palette);
  tape(ctx, 18, h * 0.3, 86, h * 0.4, knots(flight), 20, 'AIRSPEED', 'KNOTS', palette.teal);
  tape(ctx, w - 104, h * 0.3, 86, h * 0.4, feet(flight.y), 200, 'ALTITUDE', 'FEET', palette.accent);

  // Vertical speed readout under the altitude tape.
  ctx.fillStyle = 'rgba(255,246,221,0.95)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const vs = Math.round(flight.verticalSpeed * 196.85 / 10) * 10;
  ctx.fillText(`VS ${vs >= 0 ? '+' : ''}${vs} fpm`, w - 61, h * 0.3 + h * 0.4 + 24);

  // Objective banner, top left.
  panel(ctx, 18, 16, 348, 74, 0.55);
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accent;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(sortie.name.toUpperCase(), 34, 40);
  ctx.fillStyle = '#fff6dd';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(objectiveText(objective, flight), 34, 64);
  ctx.fillStyle = 'rgba(255,240,200,0.85)';
  ctx.font = '600 12px system-ui, sans-serif';
  const done = course.objectives.filter((o) => o.done).length;
  ctx.fillText(`Objectives ${done}/${course.objectives.length}   Score ${score.toLocaleString()}   ${Math.floor(elapsed / 60)}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`, 34, 82);

  // Target diamond with range, clamped to the screen edge when off-view.
  if (objective) {
    let p = renderer.project(objective.x, objective.y, objective.z);
    let clamped = false;
    if (!p) {
      const dx = objective.x - flight.x;
      const dz = objective.z - flight.z;
      const bearing = Math.atan2(dx, dz) - flight.yaw;
      p = { x: w / 2 + Math.sin(bearing) * w * 0.42, y: h * 0.3, depth: 9999 };
      clamped = true;
    } else if (p.x < 60 || p.x > w - 60 || p.y < 90 || p.y > h - 90) {
      p = { ...p, x: Math.min(w - 60, Math.max(60, p.x)), y: Math.min(h - 90, Math.max(90, p.y)) };
      clamped = true;
    }
    const dist = Math.round(Math.hypot(objective.x - flight.x, objective.y - flight.y, objective.z - flight.z));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = palette.accent;
    ctx.shadowBlur = 10;
    const r = clamped ? 11 : 15;
    ctx.strokeRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
    ctx.restore();
    ctx.fillStyle = '#fff6dd';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${dist} m`, p.x, p.y + 34);
  }

  // Flight-path marker at screen centre.
  ctx.strokeStyle = 'rgba(255,246,221,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 13, 0, Math.PI * 2);
  ctx.moveTo(w / 2 - 30, h / 2);
  ctx.lineTo(w / 2 - 16, h / 2);
  ctx.moveTo(w / 2 + 16, h / 2);
  ctx.lineTo(w / 2 + 30, h / 2);
  ctx.moveTo(w / 2, h / 2 - 16);
  ctx.lineTo(w / 2, h / 2 - 26);
  ctx.stroke();

  // Fuel, hull, throttle and configuration, bottom left. The cockpit
  // camera has real gauges for these, so the panels stand down there.
  if (state.cameraMode !== 'cockpit') {
  panel(ctx, 18, h - 132, 218, 114, 0.55);
  bar(ctx, 34, h - 96, 186, 'FUEL', flight.fuel, flight.fuel < 18 ? '#ff6b5e' : palette.accent);
  bar(ctx, 34, h - 62, 186, 'HULL', flight.hull, flight.hull < 35 ? '#ff6b5e' : '#7be495');
  bar(ctx, 34, h - 28, 186, 'THROTTLE', flight.throttle * 100, palette.teal);
  ctx.fillStyle = 'rgba(255,246,221,0.95)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${flight.gear ? 'GEAR DOWN' : 'GEAR UP'} · ${flight.flaps ? 'FLAPS' : 'CLEAN'}${sortie.wind ? ` · WIND ${sortie.wind > 0 ? '→' : '←'} ${Math.abs(sortie.wind)} m/s` : ''}`, 34, h - 112);

  minimap(ctx, w, h, flight, course, objectiveIndex, palette);
  }

  // Warnings, centre screen, impossible to miss.
  const warnings = [];
  if (flight.stalled) warnings.push(['STALL', '#ff5040']);
  if (flight.fuel <= 0) warnings.push(['ENGINE OUT — GLIDE TO THE STRIP', '#ff5040']);
  else if (flight.fuel < 15) warnings.push(['LOW FUEL', '#ffb454']);
  if (objective && objective.kind === 'land' && !flight.gear
      && Math.hypot(RUNWAY.x - flight.x, RUNWAY.z - flight.z) < 900) {
    warnings.push(['GEAR — PRESS G', '#ffb454']);
  }
  warnings.forEach(([text, colour], i) => {
    if (Math.sin(time * 7 + i) < -0.55) return;
    ctx.font = '900 26px system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    panel(ctx, w / 2 - tw / 2 - 18, h * 0.2 + i * 48, tw + 36, 40, 0.66);
    ctx.fillStyle = colour;
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, h * 0.2 + i * 48 + 28);
  });
}
