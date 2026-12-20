// Software 3D renderer on a 2D canvas: painter-sorted terrain quads with
// strata banding, a teal river ribbon, the mesa strip, bronze bell gates,
// beacons, pines, balloons and clouds. No libraries, no network.

import { terrainHeight, riverX, pineAt, RUNWAY, BALLOONS, CLOUDS } from './world.js';
import { TUNING } from './config.js';

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function css(rgb) {
  return `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`;
}
function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.heightCache = new Map();
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.focal = this.h * 1.12;
  }

  heightAt(gx, gz, cell) {
    const key = gx + ',' + gz;
    let h = this.heightCache.get(key);
    if (h === undefined) {
      h = terrainHeight(gx * cell, gz * cell);
      if (this.heightCache.size > 60000) this.heightCache.clear();
      this.heightCache.set(key, h);
    }
    return h;
  }

  setCamera(flight, mode) {
    const cy = Math.cos(flight.yaw), sy = Math.sin(flight.yaw);
    const cp = Math.cos(flight.pitch), sp = Math.sin(flight.pitch);
    this.fwd = [sy * cp, sp, cy * cp];
    let right = [cy, 0, -sy];
    let up = [
      this.fwd[1] * right[2] - this.fwd[2] * right[1],
      this.fwd[2] * right[0] - this.fwd[0] * right[2],
      this.fwd[0] * right[1] - this.fwd[1] * right[0],
    ];
    // Roll the camera a little less than the aircraft so the horizon
    // leans into the turn without making the pilot seasick.
    const a = -flight.roll * (mode === 'cockpit' ? 0.92 : 0.55);
    const ca = Math.cos(a), sa = Math.sin(a);
    const r2 = right.map((v, i) => v * ca + up[i] * sa);
    const u2 = up.map((v, i) => up[i] * ca - right[i] * sa);
    this.right = r2;
    this.up = u2;
    if (mode === 'cockpit') {
      this.cam = [flight.x + this.fwd[0] * 5, flight.y + 4.2, flight.z + this.fwd[2] * 5];
    } else {
      this.cam = [
        flight.x - this.fwd[0] * 52,
        flight.y - this.fwd[1] * 52 + 27,
        flight.z - this.fwd[2] * 52,
      ];
    }
  }

  project(x, y, z) {
    const dx = x - this.cam[0], dy = y - this.cam[1], dz = z - this.cam[2];
    const depth = dx * this.fwd[0] + dy * this.fwd[1] + dz * this.fwd[2];
    if (depth < 4) return null;
    const r = dx * this.right[0] + dy * this.right[1] + dz * this.right[2];
    const u = dx * this.up[0] + dy * this.up[1] + dz * this.up[2];
    return {
      x: this.w / 2 + (r / depth) * this.focal,
      y: this.h / 2 - (u / depth) * this.focal,
      depth,
      scale: this.focal / depth,
    };
  }

  drawSky(palette, flight, time) {
    const { ctx, w, h } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, palette.skyTop);
    grad.addColorStop(0.52, palette.skyMid);
    grad.addColorStop(0.78, palette.horizon);
    grad.addColorStop(1, palette.horizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sun disc with a halo, fixed in the west so turns feel real.
    const sun = this.project(flight.x - 6000, flight.y + 1500, flight.z + 4200);
    if (sun) {
      const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 260);
      halo.addColorStop(0, palette.sun);
      halo.addColorStop(0.18, 'rgba(255,240,200,0.55)');
      halo.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(sun.x - 270, sun.y - 270, 540, 540);
      ctx.fillStyle = palette.sun;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    // Early stars at dusk.
    if (palette.skyTop === '#2c2a55') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 90; i++) {
        const sx = ((i * 173.3) % w + w) % w;
        const sy = ((i * 97.7) % (h * 0.42));
        ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }

  drawClouds(palette, flight, time) {
    const { ctx } = this;
    for (const cloud of CLOUDS) {
      const wrapZ = flight.z + ((cloud.z - flight.z) % 8580 + 8580) % 8580 - 1200;
      const p = this.project(cloud.x + Math.sin(time * 0.02 + cloud.z) * 30, cloud.y, wrapZ);
      if (!p || p.depth > 5200 || p.depth < 1000) continue;
      const s = Math.min(74, cloud.s * p.scale * 0.42);
      if (s < 6) continue;
      ctx.fillStyle = 'rgba(255,250,240,0.68)';
      for (const [ox, oy, r] of [[0, 0, 1], [-0.8, 0.16, 0.66], [0.85, 0.14, 0.72], [0.25, -0.3, 0.6]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.42, r * s, r * s * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(214,164,140,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + s * 0.24, s * 1.05, s * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  terrainPolys(palette, flight) {
    const cell = 54;
    const radius = 37;
    const cgx = Math.round(flight.x / cell);
    const cgz = Math.round(flight.z / cell);
    const strata = palette.strata.map(hexRgb);
    const polys = [];
    for (let gz = cgz - radius; gz < cgz + radius; gz++) {
      for (let gx = cgx - radius; gx < cgx + radius; gx++) {
        const x0 = gx * cell, z0 = gz * cell;
        const h00 = this.heightAt(gx, gz, cell);
        const h10 = this.heightAt(gx + 1, gz, cell);
        const h11 = this.heightAt(gx + 1, gz + 1, cell);
        const h01 = this.heightAt(gx, gz + 1, cell);
        const pts = [
          this.project(x0, h00, z0),
          this.project(x0 + cell, h10, z0),
          this.project(x0 + cell, h11, z0 + cell),
          this.project(x0, h01, z0 + cell),
        ];
        if (pts.some((p) => !p)) continue;
        const depth = (pts[0].depth + pts[2].depth) / 2;
        if (depth > TUNING.viewDistance + 500) continue;
        const avgH = (h00 + h10 + h11 + h01) / 4;
        const slope = Math.max(Math.abs(h10 - h00), Math.abs(h01 - h00)) / cell;
        // Strata bands by altitude, cliff faces darker and redder.
        let band = avgH < 16 ? 0 : avgH < 58 ? 1 : avgH < 108 ? 2 : avgH < 152 ? 3 : avgH < 228 ? 4 : 5;
        if (slope > 0.55 && band > 1) band -= 1;
        let rgb = strata[band];
        const shade = Math.max(0.82, Math.min(1.06, 1.0 - slope * 0.2 + (h11 - h00) / cell * 0.07));
        rgb = [rgb[0] * shade, rgb[1] * shade, rgb[2] * shade];
        const fogT = Math.min(1, Math.max(0, (depth - 700) / 1900));
        rgb = mix(rgb, palette.fog, fogT * 0.82);
        polys.push({ pts, depth, fill: css(rgb) });
      }
    }
    // River ribbon with a lighter current thread down the middle.
    const river = hexRgb(palette.river);
    const riverLight = hexRgb(palette.riverLight);
    for (let z = Math.floor((flight.z - 500) / 70) * 70; z < flight.z + 2400; z += 70) {
      for (const [half, base, lift] of [[47, river, 0], [18, riverLight, 0.7]]) {
        const pts = [
          this.project(riverX(z) - half, 3.5 + lift, z),
          this.project(riverX(z) + half, 3.5 + lift, z),
          this.project(riverX(z + 70) + half, 3.5 + lift, z + 70),
          this.project(riverX(z + 70) - half, 3.5 + lift, z + 70),
        ];
        if (pts.some((p) => !p)) continue;
        const depth = (pts[0].depth + pts[2].depth) / 2;
        const fogT = Math.min(1, Math.max(0, (depth - 700) / 1900));
        polys.push({ pts, depth: depth - 30, fill: css(mix(base, palette.fog, fogT * 0.8)) });
      }
    }
    return polys;
  }

  runwayPolys(palette, flight, time) {
    const polys = [];
    const { x, z, y, length, width } = RUNWAY;
    const quad = (x0, z0, x1, z1, fill, lift = 0.8) => {
      const pts = [
        this.project(x0, y + lift, z0), this.project(x1, y + lift, z0),
        this.project(x1, y + lift, z1), this.project(x0, y + lift, z1),
      ];
      if (pts.some((p) => !p)) return;
      // Layer bias by lift: markings paint over asphalt over apron.
      polys.push({ pts, depth: (pts[0].depth + pts[2].depth) / 2 - 40 - lift * 45, fill });
    };
    // Apron and asphalt in segments so painter sorting stays local.
    for (let dz = -length / 2 - 30; dz < length / 2 + 30; dz += 92) {
      quad(x - width / 2 - 14, z + dz, x + width / 2 + 14, z + dz + 92, '#8a7a5c', 0.4);
    }
    for (let dz = -length / 2; dz < length / 2; dz += 92) {
      quad(x - width / 2, z + dz, x + width / 2, z + dz + 92, '#3d4148', 0.8);
      quad(x - width / 2, z + dz, x - width / 2 + 2.4, z + dz + 92, '#ffd98a', 1.05);
      quad(x + width / 2 - 2.4, z + dz, x + width / 2, z + dz + 92, '#ffd98a', 1.05);
    }
    // Threshold piano keys and centreline dashes.
    for (let i = -2; i <= 2; i++) {
      quad(x + i * 11 - 3.4, z - length / 2 + 8, x + i * 11 + 3.4, z - length / 2 + 58, '#f4ecd8', 1.1);
      quad(x + i * 11 - 3.4, z + length / 2 - 58, x + i * 11 + 3.4, z + length / 2 - 8, '#f4ecd8', 1.1);
    }
    for (let dz = -length / 2 + 90; dz < length / 2 - 80; dz += 74) {
      quad(x - 1.8, z + dz, x + 1.8, z + dz + 38, '#f7e9c3', 1.1);
    }
    return polys;
  }

  drawPolys(polys) {
    const { ctx } = this;
    polys.sort((a, b) => b.depth - a.depth);
    for (const poly of polys) {
      ctx.fillStyle = poly.fill;
      ctx.beginPath();
      ctx.moveTo(poly.pts[0].x, poly.pts[0].y);
      for (let i = 1; i < poly.pts.length; i++) ctx.lineTo(poly.pts[i].x, poly.pts[i].y);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawStripLights(time, dusk) {
    const { ctx } = this;
    const { x, z, y, length, width } = RUNWAY;
    for (let dz = -length / 2; dz <= length / 2; dz += 63) {
      for (const side of [-1, 1]) {
        const p = this.project(x + side * (width / 2 + 7), y + 2.2, z + dz);
        if (!p || p.depth > 2600) continue;
        const r = Math.max(1.2, Math.min(5, p.scale * 1.5));
        ctx.fillStyle = dusk ? '#ffd98a' : 'rgba(255,230,170,0.9)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // PAPI lights beside the threshold: two white, two red on the glidepath.
    for (let i = 0; i < 4; i++) {
      const p = this.project(x - width / 2 - 26 - i * 9, y + 2, z - length / 2 + 130);
      if (!p) continue;
      ctx.fillStyle = i < 2 ? '#ffffff' : '#ff5040';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.6, Math.min(6, p.scale * 1.8)), 0, Math.PI * 2);
      ctx.fill();
    }
    // Tower and hangars: simple shaded boxes on the apron.
    this.drawBox(x + 150, y, z - 60, 26, 52, 26, '#e8dcc0', '#b4653f');
    this.drawBox(x + 150, y + 52, z - 60, 34, 14, 34, '#35586b', '#223c4a');
    this.drawBox(x + 190, y, z + 170, 90, 30, 60, '#c47b4a', '#8d4f3d');
    this.drawBox(x - 170, y, z + 60, 70, 24, 48, '#a35a3c', '#77402f');
    // Windsock, streaming with the crosswind.
    const poleBase = this.project(x - 95, y, z - 210);
    const poleTop = this.project(x - 95, y + 26, z - 210);
    if (poleBase && poleTop) {
      ctx.strokeStyle = '#e8e2d2';
      ctx.lineWidth = Math.max(1, poleTop.scale * 0.5);
      ctx.beginPath();
      ctx.moveTo(poleBase.x, poleBase.y);
      ctx.lineTo(poleTop.x, poleTop.y);
      ctx.stroke();
      const flutter = Math.sin(time * 6) * 3 * poleTop.scale;
      ctx.fillStyle = '#ff7a3c';
      ctx.beginPath();
      ctx.moveTo(poleTop.x, poleTop.y);
      ctx.lineTo(poleTop.x + 22 * poleTop.scale, poleTop.y + 4 * poleTop.scale + flutter);
      ctx.lineTo(poleTop.x, poleTop.y + 8 * poleTop.scale);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawBox(cx, baseY, cz, w, h, d, side, top) {
    const { ctx } = this;
    const corners = [];
    for (const [dx, dy, dz] of [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]) {
      corners.push(this.project(cx + dx * w / 2, baseY + dy * h, cz + dz * d / 2));
    }
    if (corners.some((p) => !p)) return;
    const face = (idx, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(corners[idx[0]].x, corners[idx[0]].y);
      for (let i = 1; i < idx.length; i++) ctx.lineTo(corners[idx[i]].x, corners[idx[i]].y);
      ctx.closePath();
      ctx.fill();
    };
    face([0, 1, 5, 4], side);
    face([1, 2, 6, 5], top);
    face([4, 5, 6, 7], top);
  }

  drawGate(gate, state, time) {
    const { ctx } = this;
    const centre = this.project(gate.x, gate.y, gate.z);
    if (!centre || centre.depth > 3400) return;
    const pulse = state === 'active' ? 1 + Math.sin(time * 3.2) * 0.03 : 1;
    const radius = TUNING.ringRadius * pulse;
    const points = [];
    for (let i = 0; i <= 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      const p = this.project(gate.x + Math.cos(a) * radius, gate.y + Math.sin(a) * radius, gate.z);
      if (!p) return;
      points.push(p);
    }
    const colours = {
      active: ['rgba(255,196,84,0.20)', '#ffc454', '#fff0c4'],
      next: ['rgba(53,208,192,0.07)', 'rgba(53,208,192,0.75)', 'rgba(190,255,246,0.8)'],
      done: ['rgba(120,230,150,0.05)', 'rgba(120,230,150,0.55)', 'rgba(200,255,215,0.6)'],
    }[state];
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = colours[0];
    ctx.fill();
    const width = Math.max(2.5, Math.min(15, centre.scale * 4.6));
    ctx.lineJoin = 'round';
    ctx.strokeStyle = colours[1];
    ctx.lineWidth = width;
    if (state === 'active') {
      ctx.shadowColor = '#ffb454';
      ctx.shadowBlur = 22;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = colours[2];
    ctx.lineWidth = Math.max(1, width * 0.34);
    ctx.stroke();
    // Bronze bell hanging at the crown of the gate.
    const bell = points[11];
    const bs = Math.max(3, Math.min(20, centre.scale * 6));
    ctx.fillStyle = state === 'active' ? '#ffd98a' : '#c9a35f';
    ctx.beginPath();
    ctx.moveTo(bell.x - bs * 0.55, bell.y + bs * 0.5);
    ctx.quadraticCurveTo(bell.x - bs * 0.4, bell.y - bs * 0.55, bell.x, bell.y - bs * 0.62);
    ctx.quadraticCurveTo(bell.x + bs * 0.4, bell.y - bs * 0.55, bell.x + bs * 0.55, bell.y + bs * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bell.x, bell.y + bs * 0.66, bs * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBeacon(beacon, state, time) {
    const { ctx } = this;
    const base = this.project(beacon.x, beacon.y - 46, beacon.z);
    const top = this.project(beacon.x, beacon.y, beacon.z);
    if (!base || !top || top.depth > 3200) return;
    ctx.strokeStyle = '#4a3b2c';
    ctx.lineWidth = Math.max(1.2, top.scale * 1.1);
    ctx.beginPath();
    ctx.moveTo(base.x - 7 * top.scale, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(base.x + 7 * top.scale, base.y);
    ctx.moveTo(base.x - 4.5 * top.scale, (base.y + top.y) / 2);
    ctx.lineTo(base.x + 4.5 * top.scale, (base.y + top.y) / 2);
    ctx.stroke();
    const lit = state === 'done' || (state === 'active' && Math.sin(time * 4) > -0.2);
    const r = Math.max(2.5, Math.min(13, top.scale * 4.4));
    if (lit) {
      const glow = ctx.createRadialGradient(top.x, top.y, 1, top.x, top.y, r * 4.2);
      glow.addColorStop(0, state === 'done' ? 'rgba(140,255,170,0.85)' : 'rgba(255,210,110,0.9)');
      glow.addColorStop(1, 'rgba(255,210,110,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(top.x - r * 4.2, top.y - r * 4.2, r * 8.4, r * 8.4);
    }
    ctx.fillStyle = state === 'done' ? '#8ff0aa' : '#ffd26e';
    ctx.beginPath();
    ctx.arc(top.x, top.y, r, 0, Math.PI * 2);
    ctx.fill();
    if (state === 'active') {
      const beamTop = this.project(beacon.x, beacon.y + 240, beacon.z);
      if (beamTop) {
        const grad = ctx.createLinearGradient(top.x, top.y, beamTop.x, beamTop.y);
        grad.addColorStop(0, 'rgba(255,210,110,0.5)');
        grad.addColorStop(1, 'rgba(255,210,110,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(2, top.scale * 3);
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(beamTop.x, beamTop.y);
        ctx.stroke();
      }
    }
  }

  drawPines(flight) {
    const { ctx } = this;
    const step = 90;
    const gx0 = Math.floor((flight.x - 1500) / step);
    const gx1 = Math.floor((flight.x + 1500) / step);
    const gz0 = Math.floor((flight.z - 300) / step);
    const gz1 = Math.floor((flight.z + 2100) / step);
    const trees = [];
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const pine = pineAt(gx, gz);
        if (!pine) continue;
        const base = this.project(pine.x, pine.y, pine.z);
        if (!base || base.depth > 2300) continue;
        trees.push({ pine, base });
      }
    }
    trees.sort((a, b) => b.base.depth - a.base.depth);
    for (const { pine, base } of trees) {
      const hgt = 30 * pine.s * base.scale;
      if (hgt < 3) continue;
      const wid = hgt * 0.34;
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(base.x - wid * 0.07, base.y - hgt * 0.18, wid * 0.14, hgt * 0.18);
      for (const [lift, shrink, colour] of [[0.12, 1, '#33543a'], [0.42, 0.74, '#3d6644'], [0.68, 0.46, '#4a7a50']]) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(base.x - wid * shrink, base.y - hgt * lift);
        ctx.lineTo(base.x + wid * shrink, base.y - hgt * lift);
        ctx.lineTo(base.x, base.y - hgt * (lift + 0.42));
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawBalloons(flight, time) {
    const { ctx } = this;
    for (const balloon of BALLOONS) {
      const x = balloon.x + Math.sin(time * 0.05 * balloon.drift + balloon.z) * 60;
      const y = balloon.y + Math.sin(time * 0.24 + balloon.z * 0.01) * 9;
      const p = this.project(x, y, balloon.z);
      if (!p || p.depth > 3600) continue;
      const r = Math.max(4, Math.min(62, 34 * p.scale));
      // Striped envelope, stripes clipped inside the balloon silhouette.
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 0.88, r * 1.08, 0, 0, Math.PI * 2);
      ctx.clip();
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = i % 2 === 0 ? balloon.hue : '#f6ead2';
        ctx.fillRect(p.x + i * r * 0.27 - r * 0.14, p.y - r * 1.1, r * 0.27, r * 2.2);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x - r * 0.34, p.y - r * 0.42, r * 0.2, r * 0.42, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(70,50,35,0.55)';
      ctx.lineWidth = Math.max(0.8, r * 0.03);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 0.88, r * 1.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(70,50,35,0.8)';
      ctx.lineWidth = Math.max(0.8, r * 0.03);
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.42, p.y + r * 0.86);
      ctx.lineTo(p.x - r * 0.2, p.y + r * 1.42);
      ctx.moveTo(p.x + r * 0.42, p.y + r * 0.86);
      ctx.lineTo(p.x + r * 0.2, p.y + r * 1.42);
      ctx.stroke();
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(p.x - r * 0.24, p.y + r * 1.42, r * 0.48, r * 0.34);
    }
  }

  drawBirds(flight, time) {
    const { ctx } = this;
    ctx.strokeStyle = 'rgba(40,45,55,0.75)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const bx = flight.x + Math.sin(time * 0.11 + i * 1.7) * 420 + i * 36;
      const by = flight.y + 70 + Math.sin(time * 0.9 + i) * 14;
      const bz = flight.z + 650 + Math.cos(time * 0.07 + i) * 260;
      const p = this.project(bx, by, bz);
      if (!p) continue;
      const s = Math.max(3, Math.min(13, p.scale * 4));
      const flap = Math.sin(time * 9 + i * 2) * s * 0.55;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y + flap);
      ctx.quadraticCurveTo(p.x - s * 0.3, p.y - s * 0.4, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.3, p.y - s * 0.4, p.x + s, p.y + flap);
      ctx.stroke();
    }
  }

  drawPlaneShadow(flight) {
    const ground = terrainHeight(flight.x, flight.z);
    const p = this.project(flight.x, ground + 1.2, flight.z);
    if (!p) return;
    const agl = flight.y - ground;
    const alpha = Math.max(0, 0.34 - agl / 900);
    if (alpha <= 0) return;
    const { ctx } = this;
    ctx.fillStyle = `rgba(30,25,20,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.max(6, 26 * p.scale), Math.max(2.5, 8 * p.scale), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWorld(state) {
    const { flight, palette, course, objectiveIndex, time, cameraMode } = state;
    this.setCamera(flight, cameraMode);
    this.drawSky(palette, flight, time);
    this.drawClouds(palette, flight, time);
    const polys = this.terrainPolys(palette, flight);
    polys.push(...this.runwayPolys(palette, flight, time));
    this.drawPolys(polys);
    this.drawPlaneShadow(flight);
    this.drawPines(flight);
    this.drawStripLights(time, palette.skyTop === '#2c2a55');
    this.drawBalloons(flight, time);
    const objective = course.objectives[objectiveIndex];
    // Far gates first so the active one paints over its neighbours.
    const gates = [...course.gates].sort((a, b) => b.z - a.z);
    for (const gate of gates) {
      const st = gate.done ? 'done' : objective === gate ? 'active' : 'next';
      this.drawGate(gate, st, time);
    }
    for (const beacon of course.beacons) {
      const st = beacon.done ? 'done' : objective === beacon ? 'active' : 'next';
      this.drawBeacon(beacon, st, time);
    }
    this.drawBirds(flight, time);
  }
}
