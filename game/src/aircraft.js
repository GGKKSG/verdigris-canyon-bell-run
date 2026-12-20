// The aircraft herself: a cream-and-verdigris survey monoplane drawn as
// layered vector shapes in chase view, plus a lit instrument panel with
// working gauges for the cockpit camera.

import { headingDegrees, knots, feet } from './flight.js';

export function drawAircraft(ctx, w, h, flight, time) {
  const cx = w / 2;
  const cy = h * 0.62 - flight.pitch * h * 0.34;
  const s = Math.min(w, h) / 720;             // design units at 720p
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.roll * 0.82);
  ctx.scale(s, s);

  const cream = '#f3e5c3';
  const verdigris = '#1f7a72';
  const verdigrisDark = '#155e57';
  const brass = '#c9973f';
  const ink = '#2c2a26';

  // Exhaust puffs trailing from the cowling.
  for (let i = 0; i < 7; i++) {
    const t = ((time * 2.4 + i / 7) % 1);
    ctx.fillStyle = `rgba(240,235,225,${0.20 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(-34 - t * 26, 30 + t * 66, 5 + t * 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(34 + t * 26, 30 + t * 66, 5 + t * 15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main wing with dihedral, aileron lines and roundels.
  const wing = (side) => {
    const grad = ctx.createLinearGradient(0, -16, 0, 30);
    grad.addColorStop(0, cream);
    grad.addColorStop(0.55, '#e2cf9f');
    grad.addColorStop(1, verdigrisDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -14);
    ctx.lineTo(side * 252, 16);
    ctx.quadraticCurveTo(side * 268, 20, side * 262, 34);
    ctx.lineTo(side * 40, 34);
    ctx.quadraticCurveTo(side * 24, 20, side * 26, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(44,42,38,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Verdigris tip band and brass pinstripe.
    ctx.fillStyle = verdigris;
    ctx.beginPath();
    ctx.moveTo(side * 208, 9);
    ctx.lineTo(side * 252, 16);
    ctx.quadraticCurveTo(side * 268, 20, side * 262, 34);
    ctx.lineTo(side * 212, 32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = brass;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(side * 200, 8);
    ctx.lineTo(side * 206, 32);
    ctx.stroke();
    // Roundel: verdigris ring, cream field, brass bell dot.
    ctx.fillStyle = verdigris;
    ctx.beginPath(); ctx.arc(side * 150, 15, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = cream;
    ctx.beginPath(); ctx.arc(side * 150, 15, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = brass;
    ctx.beginPath(); ctx.arc(side * 150, 15, 5.5, 0, Math.PI * 2); ctx.fill();
    // Aileron hinge line.
    ctx.strokeStyle = 'rgba(44,42,38,0.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 92, 27);
    ctx.lineTo(side * 238, 30);
    ctx.stroke();
    // Navigation light: red port, green starboard, blinking strobe.
    const blink = Math.sin(time * 5.2) > 0.86;
    ctx.fillStyle = side < 0 ? '#ff453a' : '#32d74b';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = blink ? 26 : 10;
    ctx.beginPath();
    ctx.arc(side * 260, 26, blink ? 6 : 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  wing(-1);
  wing(1);

  // Tailplane and fin, nearer the camera and lower in frame.
  ctx.fillStyle = verdigris;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, 96);
    ctx.lineTo(side * 104, 112);
    ctx.quadraticCurveTo(side * 112, 116, side * 106, 126);
    ctx.lineTo(side * 18, 122);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(44,42,38,0.5)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  ctx.fillStyle = verdigrisDark;
  ctx.beginPath();
  ctx.moveTo(-7, 128);
  ctx.quadraticCurveTo(-9, 66, 0, 52);
  ctx.quadraticCurveTo(9, 66, 7, 128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.arc(0, 84, 6, 0, Math.PI * 2);
  ctx.fill();

  // Fuselage: tapered spine from tail to cowling, shaded like a tube.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#cdb586');
  body.addColorStop(0.32, cream);
  body.addColorStop(0.55, '#fbf2d8');
  body.addColorStop(1, '#bfa87c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-13, 124);
  ctx.quadraticCurveTo(-40, 62, -44, 8);
  ctx.quadraticCurveTo(-46, -34, -30, -58);
  ctx.quadraticCurveTo(0, -72, 30, -58);
  ctx.quadraticCurveTo(46, -34, 44, 8);
  ctx.quadraticCurveTo(40, 62, 13, 124);
  ctx.quadraticCurveTo(0, 132, -13, 124);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(44,42,38,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Verdigris cheatline and panel rings.
  ctx.strokeStyle = verdigris;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-43, 26);
  ctx.quadraticCurveTo(0, 40, 43, 26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(44,42,38,0.28)';
  ctx.lineWidth = 1.5;
  for (const y of [-30, 58, 92]) {
    ctx.beginPath();
    ctx.moveTo(-40 + Math.abs(y) * 0.12, y);
    ctx.quadraticCurveTo(0, y + 9, 40 - Math.abs(y) * 0.12, y);
    ctx.stroke();
  }

  // Canopy glass with a sky reflection and the pilot's helmet.
  const glass = ctx.createLinearGradient(0, -58, 0, 16);
  glass.addColorStop(0, '#bfe6ef');
  glass.addColorStop(0.5, '#5d93a8');
  glass.addColorStop(1, '#2e4d5c');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-27, 14);
  ctx.quadraticCurveTo(-30, -34, -14, -52);
  ctx.quadraticCurveTo(0, -60, 14, -52);
  ctx.quadraticCurveTo(30, -34, 27, 14);
  ctx.quadraticCurveTo(0, 24, -27, 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.arc(0, -6, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.arc(0, -12, 11, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-11, -30, 6, 17, 0.35, 0, Math.PI * 2);
  ctx.fill();
  // Canopy frame bars.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.lineTo(0, 18);
  ctx.moveTo(-28, -12);
  ctx.quadraticCurveTo(0, -4, 28, -12);
  ctx.stroke();

  // Cowling ring and blurred propeller disc ahead of the nose.
  ctx.fillStyle = verdigrisDark;
  ctx.beginPath();
  ctx.ellipse(0, -62, 31, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  const propAngle = time * (14 + flight.throttle * 46);
  ctx.save();
  ctx.translate(0, -66);
  ctx.fillStyle = 'rgba(60,50,40,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 92, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate(propAngle + i * Math.PI * 2 / 3);
    ctx.fillStyle = 'rgba(74,56,38,0.75)';
    ctx.beginPath();
    ctx.ellipse(45, 0, 45, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = brass;
    ctx.beginPath();
    ctx.ellipse(82, 0, 9, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6420';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Fixed gear legs and spats when the gear is down.
  if (flight.gear) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 34, 30);
      ctx.lineTo(side * 58, 78);
      ctx.stroke();
      ctx.fillStyle = verdigris;
      ctx.beginPath();
      ctx.ellipse(side * 60, 88, 13, 21, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(side * 60, 98, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value, min, max, unit, colour = '#ffd98a') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#171a1e';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,0.75)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.82;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const t = Math.min(1, Math.max(0, (value - min) / (max - min)));
  const a = Math.PI * 0.75 + t * Math.PI * 1.5;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#f4ecd8';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.92)';
  ctx.font = `600 ${Math.max(9, r * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, r * 0.52);
  ctx.font = `700 ${Math.max(10, r * 0.34)}px system-ui, sans-serif`;
  ctx.fillStyle = colour;
  ctx.fillText(unit, 0, r * 0.86);
  ctx.restore();
}

export function drawCockpit(ctx, w, h, flight, time) {
  const dashY = h * 0.74;
  // Windshield pillars and glareshield.
  ctx.fillStyle = '#22262b';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.3);
  ctx.lineTo(w * 0.085, dashY);
  ctx.lineTo(w * 0.16, h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, h);
  ctx.lineTo(w, h * 0.3);
  ctx.lineTo(w * 0.915, dashY);
  ctx.lineTo(w * 0.84, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b3036';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w * 0.06, dashY);
  ctx.quadraticCurveTo(w / 2, dashY - h * 0.045, w * 0.94, dashY);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, dashY);
  ctx.quadraticCurveTo(w / 2, dashY - h * 0.045, w * 0.94, dashY);
  ctx.stroke();
  // Brass maker's plate.
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(w / 2 - 88, dashY - 4, 176, 20);
  ctx.fillStyle = '#2c2110';
  ctx.font = '700 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('VERDIGRIS  ·  BELL RUNNER', w / 2, dashY + 10);

  const r = Math.min(w, h) * 0.07;
  const gy = dashY + r * 2.05;
  const spread = r * 2.28;
  gauge(ctx, w / 2 - spread * 2, gy, r, 'AIRSPEED', knots(flight), 0, 220, `${Math.round(knots(flight))} KT`);
  // Artificial horizon.
  ctx.save();
  ctx.translate(w / 2 - spread, gy);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip();
  ctx.rotate(-flight.roll);
  ctx.fillStyle = '#4a90b8';
  ctx.fillRect(-r * 1.6, -r * 1.6 + flight.pitch * r * 1.7, r * 3.2, r * 1.6);
  ctx.fillStyle = '#9c6a42';
  ctx.fillRect(-r * 1.6, flight.pitch * r * 1.7, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff6dd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, flight.pitch * r * 1.7);
  ctx.lineTo(r, flight.pitch * r * 1.7);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(w / 2 - spread, gy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(w / 2 - spread - r * 0.55, gy);
  ctx.lineTo(w / 2 - spread - r * 0.18, gy);
  ctx.lineTo(w / 2 - spread, gy + r * 0.16);
  ctx.lineTo(w / 2 - spread + r * 0.18, gy);
  ctx.lineTo(w / 2 - spread + r * 0.55, gy);
  ctx.stroke();
  gauge(ctx, w / 2, gy, r, 'ALTITUDE', feet(flight.y), 0, 3000, `${Math.round(feet(flight.y))} FT`);
  gauge(ctx, w / 2 + spread, gy, r, 'HEADING', headingDegrees(flight), 0, 360, `${String(Math.round(headingDegrees(flight))).padStart(3, '0')}°`);
  gauge(ctx, w / 2 + spread * 2, gy, r, 'FUEL', flight.fuel, 0, 100, `${Math.round(flight.fuel)}%`,
    flight.fuel < 18 ? '#ff6b5e' : '#ffd98a');

  // Throttle quadrant and warning lamps.
  const tx = w * 0.145, ty = dashY + 34;
  ctx.fillStyle = '#171a1e';
  ctx.fillRect(tx, ty, 26, h - ty - 26);
  ctx.strokeStyle = '#8a7a5c';
  ctx.strokeRect(tx, ty, 26, h - ty - 26);
  const leverY = ty + (h - ty - 26) * (1 - flight.throttle);
  ctx.fillStyle = '#c9973f';
  ctx.fillRect(tx - 7, leverY - 7, 40, 14);
  ctx.fillStyle = '#f4ecd8';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR', tx + 13, ty - 8);
  const lamps = [
    ['GEAR', flight.gear, '#7be495'],
    ['FLAP', flight.flaps, '#ffd98a'],
    ['STALL', flight.stalled && Math.sin(time * 9) > 0, '#ff5040'],
  ];
  lamps.forEach(([label, on, colour], i) => {
    const lx = w * 0.845, ly = dashY + 42 + i * 34;
    ctx.fillStyle = on ? colour : '#3a3f45';
    ctx.shadowColor = colour;
    ctx.shadowBlur = on ? 13 : 0;
    ctx.beginPath(); ctx.arc(lx, ly, 8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8e2d2';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, lx + 15, ly + 4);
  });
  // Yoke.
  ctx.strokeStyle = '#171a1e';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(w / 2, h + 8);
  ctx.lineTo(w / 2 + flight.roll * 46, h * 0.93);
  ctx.stroke();
  ctx.strokeStyle = '#3a3f45';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(w / 2 + flight.roll * 46, h * 0.925, 42, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
}
