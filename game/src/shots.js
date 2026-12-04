// The screenshot scenes behind ?shot=start|play|discovery|end. Each one plays the
// real rules forward from a fresh world for a fixed time, steered by a simple
// autopilot (fly to the nearest uncharted world, scan it in range, slow down and
// dock to harvest), so every frame is what a real game looks like and the same
// seed always gives the same frame.

import { EVENT_SCAN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { STEP } from './config.js';

const END_LIMIT_SECONDS = 320;

/**
 * Thrust toward `target` with a simple PD controller: full thrust while far and
 * slow, brake as the ship closes in, so it arrives slow enough to dock.
 */
export function autopilotThrust(world, target) {
  const ship = world.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return { x: 0, y: 0 };
  const desiredSpeed = Math.min(430, dist * 0.9);
  const wantVx = (dx / dist) * desiredSpeed;
  const wantVy = (dy / dist) * desiredSpeed;
  let ax = wantVx - ship.vx;
  let ay = wantVy - ship.vy;
  const mag = Math.hypot(ax, ay);
  if (mag < 20) return { x: 0, y: 0 };
  return { x: ax / mag, y: ay / mag };
}

/** The autopilot's next goal: the nearest uncharted world — but a scanned world
 *  close by gets harvested first, before the ship flies on and wastes the trip. */
export function autopilotTarget(world) {
  let best = null;
  let bestScore = Infinity;
  for (const place of world.planets) {
    if (place.scanned && !place.harvested && world.distanceTo(place) < 600) {
      const d = world.distanceTo(place);
      if (d < bestScore) {
        best = place;
        bestScore = d;
      }
    }
  }
  if (best) return best;
  for (const place of world.planets) {
    if (!place.scanned) {
      const d = world.distanceTo(place);
      if (d < bestScore) {
        best = place;
        bestScore = d;
      }
    }
  }
  if (best) return best;
  for (const place of world.planets) {
    if (!place.harvested) {
      const d = world.distanceTo(place);
      if (d < bestScore) {
        best = place;
        bestScore = d;
      }
    }
  }
  return best ?? world.home;
}

/** One autopilot step: steer, scan in range, dock when slow and close. */
export function autopilotStep(world, dt) {
  // Low on fuel: detour to the nearest cache or home and refuel before going on.
  let target = autopilotTarget(world);
  if (world.fuel < 25 && !world.over) {
    const cache = world.places.find((p) => p.kind === 'cache' && !p.used);
    const home = world.home;
    target = cache && world.distanceTo(cache) < world.distanceTo(home) ? cache : home;
  }
  let events = world.step(dt, autopilotThrust(world, target));
  const speed = Math.hypot(world.ship.vx, world.ship.vy);
  const dist = world.distanceTo(target) - target.r;
  if (target.kind === 'planet' && !target.scanned && dist < 300) {
    events |= world.scan();
  }
  if (dist < 60 && speed < 170) {
    events |= world.dock();
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, discovery or end; any other name is
 * start) and return the screen to draw over it. The play and discovery scenes stop
 * the moment a target discovery lands, so the banner is still fresh and the frame
 * is genuinely mid-expedition, not the mission's end.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'discovery' && name !== 'end') {
    // The title scene holds the ship beside Meridian Station; the renderer
    // frames the station low under the title text.
    return { screen: SCREEN_TITLE };
  }
  // How many discoveries the scene plays to before it stops and holds the frame.
  const stopAt = name === 'play' ? 3 : name === 'discovery' ? 6 : Infinity;
  const limit = name === 'end' ? END_LIMIT_SECONDS : 200;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = autopilotStep(world, STEP);
    if (world.over) break;
    if (events & EVENT_SCAN && world.discoveries >= stopAt) break;
  }
  if (name === 'end') {
    // Keep stepping a few seconds past the end so the final screen settles.
    for (let i = 0; i < 2 / STEP; i += 1) world.step(STEP, { x: 0, y: 0 });
    return { screen: SCREEN_OVER };
  }
  return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
}
