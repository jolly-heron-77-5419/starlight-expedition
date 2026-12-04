// The world: ship physics, the star map, scanning, docking, cargo, fuel, the
// mission clock and the win/lose rules. Nothing here draws anything — render.js does.

import { DISCOVERY_COUNT, FUEL, MISSION, PLACES, RESOURCE_VALUE, SCORE, SHIP, WORLD } from './config.js';
import { ExpeditionLog } from './log.js';
import { makeRandom, range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_DOCK = 2;
export const EVENT_OVER = 4;
export const EVENT_COMPLETE = 8;

export const OVER_FUEL = 'fuel';
export const OVER_TIME = 'time';
export const OVER_COMPLETE = 'complete';

/** Fresh per-place runtime state (scanned, harvested, used) from the static definitions. */
function freshPlaces() {
  return PLACES.map((p) => ({
    ...p,
    scanned: p.kind === 'station' || p.kind === 'cache',
    harvested: false,
    used: false,
    craters: [],
  }));
}

export class World {
  constructor(seed = 7) {
    this.seed = seed;
    this.log = new ExpeditionLog();
    this.reset();
  }

  reset() {
    const random = makeRandom(this.seed);
    this.log = new ExpeditionLog();
    this.places = freshPlaces();
    // Seeded craters and surface marks, so every planet looks the same every run.
    for (const place of this.places) {
      if (place.kind !== 'planet') continue;
      const count = 5 + Math.floor(random() * 4);
      for (let i = 0; i < count; i += 1) {
        const angle = random() * Math.PI * 2;
        const dist = random() * place.r * 0.62;
        place.craters.push({
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          r: range(random, place.r * 0.08, place.r * 0.2),
        });
      }
    }
    // The ship starts docked beside Meridian Station.
    const home = this.places[0];
    this.ship = {
      x: home.x + home.r + 90,
      y: home.y + 40,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      thrusting: false,
    };
    this.fuel = FUEL.max;
    this.timeLeft = MISSION.timeMax;
    this.elapsed = 0;
    this.cargo = 0;
    this.cargoValue = 0;
    this.discoveries = 0;
    this.score = 0;
    this.over = null;
    this.overReason = '';
    this.waypoint = null;
    this.particles = [];
    this.banner = null;
    this.bannerTime = 0;
    this.scanPulse = 0;
    this.log.add(0, 'Expedition launched from Meridian Station.');
    this.log.add(0, 'Chart all 9 worlds. Scan with E, dock with F.');
  }

  get home() {
    return this.places[0];
  }

  get planets() {
    return this.places.filter((p) => p.kind === 'planet');
  }

  distanceTo(place) {
    const dx = place.x - this.ship.x;
    const dy = place.y - this.ship.y;
    return Math.hypot(dx, dy);
  }

  /** The nearest unscanned planet inside scan range, or null. */
  scannablePlanet() {
    let best = null;
    let bestDist = Infinity;
    for (const place of this.planets) {
      if (place.scanned) continue;
      const d = this.distanceTo(place) - place.r;
      if (d < MISSION.scanRange && d < bestDist) {
        best = place;
        bestDist = d;
      }
    }
    return best;
  }

  /** The nearest place the ship can dock with right now, or null. */
  dockablePlace() {
    const speed = Math.hypot(this.ship.vx, this.ship.vy);
    let best = null;
    let bestDist = Infinity;
    for (const place of this.places) {
      const d = this.distanceTo(place) - place.r;
      if (d > MISSION.dockRange) continue;
      if (speed > SHIP.dockSpeed) continue;
      if (place.kind === 'planet' && place.harvested) continue;
      if (place.kind === 'cache' && place.used) continue;
      if (d < bestDist) {
        best = place;
        bestDist = d;
      }
    }
    return best;
  }

  /** Scan the nearest unscanned planet in range. Returns an event mask. */
  scan() {
    if (this.over) return 0;
    const place = this.scannablePlanet();
    if (!place) {
      this.log.add(this.elapsed, 'Scan: nothing new in range.');
      return 0;
    }
    place.scanned = true;
    this.discoveries += 1;
    this.timeLeft = Math.max(0, this.timeLeft - MISSION.scanCost);
    const points = place.special
      ? (place.resource === 'Relic Vault' ? SCORE.relicDiscovery : SCORE.specialDiscovery)
      : SCORE.discovery;
    this.score += points;
    this.showBanner(`DISCOVERED — ${place.name}`, `${place.resource} · ${place.blurb}`);
    this.log.add(this.elapsed, `Scanned ${place.name} — ${place.resource} found. (+${points})`);
    this.scanPulse = 1;
    this.burst(place.x, place.y, place.colours[2]);
    if (this.discoveries >= DISCOVERY_COUNT) return EVENT_SCAN | this.finish(OVER_COMPLETE);
    return EVENT_SCAN;
  }

  /** Dock with the nearest dockable place. Returns an event mask. */
  dock() {
    if (this.over) return 0;
    const place = this.dockablePlace();
    if (!place) {
      const speed = Math.hypot(this.ship.vx, this.ship.vy);
      const near = this.places.find((p) => this.distanceTo(p) - p.r <= MISSION.dockRange + 40);
      if (near && speed > SHIP.dockSpeed) this.log.add(this.elapsed, 'Too fast to dock — ease off the thrust.');
      else if (near && near.kind === 'planet' && near.harvested) this.log.add(this.elapsed, `${near.name} is already harvested.`);
      else if (near && near.kind === 'cache' && near.used) this.log.add(this.elapsed, 'This fuel cache is empty.');
      else this.log.add(this.elapsed, 'Nothing to dock with here.');
      return 0;
    }
    if (place.kind === 'station') {
      this.fuel = FUEL.max;
      this.timeLeft = Math.max(0, this.timeLeft - MISSION.stationDockCost);
      this.log.add(this.elapsed, 'Docked at Meridian Station — tanks refuelled to 100.');
      this.showBanner('REFUELLED', 'Meridian Station — tanks full, 100 fuel.');
      this.burst(place.x, place.y, '#7fd0e8');
      return EVENT_DOCK;
    }
    if (place.kind === 'cache') {
      place.used = true;
      this.fuel = Math.min(FUEL.max, this.fuel + FUEL.cacheRefill);
      this.timeLeft = Math.max(0, this.timeLeft - MISSION.cacheDockCost);
      this.log.add(this.elapsed, `Fuel Cache tapped — +${FUEL.cacheRefill} fuel.`);
      this.showBanner('FUEL CACHE', `+${FUEL.cacheRefill} fuel from ${place.name}.`);
      this.burst(place.x, place.y, '#f2c94c');
      return EVENT_DOCK;
    }
    place.harvested = true;
    const value = place.units * (RESOURCE_VALUE[place.resource] ?? 0);
    this.cargo += place.units;
    this.cargoValue += value;
    this.score += place.units * SCORE.harvestPerUnit + value;
    this.timeLeft = Math.max(0, this.timeLeft - MISSION.dockCost);
    this.log.add(this.elapsed, `Harvested ${place.units}u ${place.resource} on ${place.name}. (+${value} cr)`);
    this.showBanner(`HARVESTED — ${place.name}`, `${place.units}u ${place.resource} secured · +${value} credits.`);
    this.burst(place.x, place.y, place.colours[2]);
    return EVENT_DOCK;
  }

  /** End the mission with a reason; adds the time bonus on a full chart. */
  finish(reason) {
    if (this.over) return 0;
    this.over = reason;
    if (reason === OVER_COMPLETE) {
      const bonus = Math.floor(this.timeLeft) * SCORE.timeBonusPerSecond;
      this.score += bonus;
      this.overReason = `All ${DISCOVERY_COUNT} worlds charted with ${Math.floor(this.timeLeft)}s to spare. Time bonus +${bonus}.`;
      this.log.add(this.elapsed, `Expedition complete! Time bonus +${bonus}.`);
      return EVENT_COMPLETE;
    }
    if (reason === OVER_FUEL) {
      this.overReason = 'Tanks dry, drifting between the stars. A rescue tug is on its way.';
      this.log.add(this.elapsed, 'Out of fuel — mission over.');
    } else {
      this.overReason = 'The mission clock ran out. The chart stays as it is.';
      this.log.add(this.elapsed, 'Mission clock expired — time up.');
    }
    return EVENT_OVER;
  }

  showBanner(title, sub) {
    this.banner = { title, sub };
    this.bannerTime = 3.2;
  }

  burst(x, y, colour) {
    for (let i = 0; i < 26; i += 1) {
      const angle = (i / 26) * Math.PI * 2 + this.elapsed;
      const speed = 60 + (i % 5) * 26;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.9,
        maxLife: 0.9,
        colour,
        size: 2 + (i % 3),
      });
    }
  }

  /**
   * One fixed step. `thrust` is a unit vector (or {x:0,y:0}) from keys or the
   * waypoint autopilot. Returns an event mask (scan/dock/over/complete).
   */
  step(dt, thrust) {
    if (this.over) {
      this.updateParticles(dt);
      if (this.bannerTime > 0) this.bannerTime -= dt;
      return 0;
    }
    let events = 0;
    this.elapsed += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      return this.finish(OVER_TIME) | EVENT_OVER;
    }

    const ship = this.ship;
    const mag = Math.hypot(thrust.x, thrust.y);
    ship.thrusting = false;
    if (mag > 0.01 && this.fuel > 0) {
      const nx = thrust.x / mag;
      const ny = thrust.y / mag;
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      this.fuel = Math.max(0, this.fuel - FUEL.burnPerSecond * dt);
      ship.thrusting = true;
      ship.angle = Math.atan2(ny, nx);
      // Exhaust particles trail the nozzle.
      const bx = ship.x - Math.cos(ship.angle) * 16;
      const by = ship.y - Math.sin(ship.angle) * 16;
      this.particles.push({
        x: bx, y: by,
        vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 40,
        vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 40,
        life: 0.45, maxLife: 0.45,
        colour: '#ffb347', size: 2.5,
      });
      if (this.fuel <= 0) {
        this.log.add(this.elapsed, 'Fuel exhausted!');
        return this.finish(OVER_FUEL) | EVENT_OVER;
      }
    }

    // Light drag, then clamp to top speed.
    const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= dragFactor;
    ship.vy *= dragFactor;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;

    // Soft-bounce off planets and the map edge; the ship never leaves the map.
    for (const place of this.places) {
      const dx = ship.x - place.x;
      const dy = ship.y - place.y;
      const d = Math.hypot(dx, dy);
      const min = place.r + SHIP.radius;
      if (d < min && d > 0.001) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = place.x + nx * min;
        ship.y = place.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 1.6 * into * nx;
          ship.vy -= 1.6 * into * ny;
        }
      }
    }
    ship.x = Math.max(SHIP.radius, Math.min(WORLD.width - SHIP.radius, ship.x));
    ship.y = Math.max(SHIP.radius, Math.min(WORLD.height - SHIP.radius, ship.y));

    this.updateParticles(dt);
    if (this.bannerTime > 0) this.bannerTime -= dt;
    if (this.scanPulse > 0) this.scanPulse = Math.max(0, this.scanPulse - dt * 1.4);
    return events;
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }
}
