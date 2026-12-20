// Flight model: throttle, energy, banked turns, stall, fuel and hull.
// Deliberately forgiving arcade physics, but throttle and turn discipline
// matter: climbing bleeds speed, steep banks sink, and the strip is short.

import { TUNING } from './config.js';
import { riverX, terrainHeight, RUNWAY } from './world.js';

export function newFlight(sortie) {
  return {
    x: riverX(-650), y: 300, z: -650,
    yaw: 0,               // radians, 0 = north (+z), clockwise from above
    pitch: 0.02,          // radians, positive = nose up
    roll: 0,              // radians, positive = banked right
    speed: TUNING.cruiseSpeed,
    throttle: 0.72,
    fuel: sortie.fuel,
    hull: 100,
    flaps: false,
    gear: false,
    brake: false,
    verticalSpeed: 0,
    stalled: false,
    landed: false,
    crashed: false,
    touchdown: null,
  };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function stepFlight(f, input, sortie, dt) {
  if (f.landed || f.crashed) return;
  // Throttle and energy.
  f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);
  const engine = f.fuel > 0 ? f.throttle : 0;
  const target = 14 + engine * (TUNING.maxSpeed - 14);
  f.speed += (target - f.speed) * dt * 0.35;
  f.speed -= Math.sin(f.pitch) * 16 * dt;              // climb bleeds, dive gains
  if (f.flaps) f.speed -= 2.1 * dt;
  if (f.brake) f.speed -= 13 * dt;
  if (f.gear) f.speed -= 0.8 * dt;
  f.speed = clamp(f.speed, 8, 118);
  f.fuel = Math.max(0, f.fuel - engine * TUNING.fuelBurnPerSecond * dt * (0.4 + f.throttle));

  // Stick: pitch and roll ease toward the pilot's demand.
  const authority = clamp(f.speed / 45, 0.35, 1.15);
  f.pitch += (input.pitch * 0.52 * authority - f.pitch) * Math.min(1, dt * 3.2);
  f.roll += (input.roll * 1.05 - f.roll) * Math.min(1, dt * 3.6);

  // Stall: nose drops, controls go mushy, horn sounds (HUD reads f.stalled).
  const stallAt = TUNING.stallSpeed - (f.flaps ? 5 : 0);
  f.stalled = f.speed < stallAt;
  if (f.stalled) f.pitch -= dt * 0.55;

  // Banked turn + crosswind drift.
  f.yaw += (Math.tan(f.roll) * 9.81 / Math.max(f.speed, 18)) * dt * 0.85;
  const sinkFromBank = (1 - Math.cos(f.roll)) * 7;
  f.verticalSpeed = Math.sin(f.pitch) * f.speed - sinkFromBank - (f.stalled ? 6 : 0)
    + (f.flaps && f.speed > 24 ? 0.7 : 0);

  f.x += Math.sin(f.yaw) * Math.cos(f.pitch) * f.speed * dt + sortie.wind * dt;
  f.z += Math.cos(f.yaw) * Math.cos(f.pitch) * f.speed * dt;
  f.y += f.verticalSpeed * dt;

  // Ground contact: a landing on the strip, a scrape, or a crash.
  const ground = terrainHeight(f.x, f.z);
  if (f.y <= ground + 3.2) {
    const onStrip = Math.abs(f.x - RUNWAY.x) < RUNWAY.width / 2
      && Math.abs(f.z - RUNWAY.z) < RUNWAY.length / 2;
    const headingErr = Math.abs(((f.yaw + Math.PI) % (Math.PI * 2)) - Math.PI);
    if (onStrip && f.gear && f.speed < 63 && f.verticalSpeed > -13 && headingErr < 0.5) {
      f.landed = true;
      if (f.verticalSpeed < -8) f.hull = Math.max(5, f.hull - 30);   // hard arrival
      f.y = ground + 3.2;
      f.touchdown = {
        speed: f.speed,
        sink: f.verticalSpeed,
        centerline: Math.abs(f.x - RUNWAY.x),
        headingErr,
      };
    } else if (onStrip && !f.gear && f.speed < 50 && f.verticalSpeed > -7) {
      f.landed = true;
      f.hull = Math.max(5, f.hull - 45);
      f.y = ground + 3.2;
      f.touchdown = { speed: f.speed, sink: f.verticalSpeed, centerline: Math.abs(f.x - RUNWAY.x), headingErr, belly: true };
    } else {
      f.crashed = true;
      f.hull = 0;
      f.y = ground + 3.2;
    }
  }
  // Soft ceiling so nobody leaves the valley story behind.
  f.y = Math.min(f.y, 900);
}

export function headingDegrees(f) {
  return ((f.yaw * 180 / Math.PI) % 360 + 360) % 360;
}

export function knots(f) {
  return f.speed * 1.944;
}

export function feet(metres) {
  return metres * 3.281;
}
