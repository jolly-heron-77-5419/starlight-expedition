// The renderer: everything the player sees, drawn on one canvas — the star map,
// the planets, the ship, the HUD (fuel, clock, cargo, discoveries, score), the
// expedition log, the minimap, and the title / pause / mission-end screens.
// The playfield is a fixed 1280x720 logical window; CSS scales it to the browser.

import { BEST_KEY, DISCOVERY_COUNT, FONT, MISSION, PALETTE, SHIP, VIEW, WORLD } from './config.js';
import { makeRandom, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const LOG_PANEL = { x: 972, y: 64, w: 292, h: 330 };
const MINIMAP = { x: 16, y: 556, w: 210, h: 148 };
const BUTTONS = {
  scan: { x: 1064, y: 640, w: 96, h: 40 },
  dock: { x: 1168, y: 640, w: 96, h: 40 },
};

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    this.cam = { x: 0, y: 0 };
    this.time = 0;
    const random = makeRandom(world.seed + 101);
    // Three star layers across the whole map, each with its own twinkle.
    this.stars = [];
    for (let layer = 0; layer < 3; layer += 1) {
      const count = 260 - layer * 40;
      for (let i = 0; i < count; i += 1) {
        this.stars.push({
          x: random() * (WORLD.width + 400) - 200,
          y: random() * (WORLD.height + 400) - 200,
          r: range(random, 0.6, 1.4 + layer * 0.5),
          phase: random() * Math.PI * 2,
          speed: range(random, 0.4, 1.6),
          layer,
        });
      }
    }
    // Fixed nebula blobs in world space, so they sit still behind the map.
    this.nebulae = [
      { x: 900, y: 700, r: 900, colour: PALETTE.nebulaA },
      { x: 3200, y: 900, r: 800, colour: PALETTE.nebulaB },
      { x: 2200, y: 2400, r: 1000, colour: PALETTE.nebulaC },
      { x: 3800, y: 2300, r: 700, colour: PALETTE.nebulaA },
      { x: 500, y: 2600, r: 700, colour: PALETTE.nebulaB },
    ];
  }

  /** Camera target: the ship, clamped so the view never leaves the map. */
  updateCamera(dt, snap = false) {
    const ship = this.world.ship;
    const tx = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
    const ty = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
    if (snap) {
      this.cam.x = tx;
      this.cam.y = ty;
      return;
    }
    const k = Math.min(1, dt * 5);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;
  }

  /** Frame the title shot: Meridian Station and the ship low in the frame,
   *  under the title text, so the cover shows the game and not just words. */
  frameTitle() {
    const home = this.world.home;
    this.cam.x = Math.max(0, Math.min(WORLD.width - VIEW.width, home.x - VIEW.width / 2));
    this.cam.y = Math.max(0, Math.min(WORLD.height - VIEW.height, home.y - VIEW.height + 120));
  }

  /** Which HUD button (if any) sits at logical point (x, y). */
  hitButton(x, y) {
    for (const name of ['scan', 'dock']) {
      const b = BUTTONS[name];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return name;
    }
    return null;
  }

  render(screen, dt, time) {
    this.time = time;
    // On the title screen the world is a backdrop: no labels or dock rings.
    this.hideLabels = screen === SCREEN_TITLE;
    const { ctx } = this;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    this.drawSpace();
    this.drawPlaces();
    this.drawParticles();
    this.drawShip();
    if (screen === SCREEN_TITLE) {
      this.drawTitle();
    } else {
      this.drawHud();
      this.drawLogPanel();
      this.drawMinimap();
      this.drawBanner();
      if (screen === SCREEN_OVER) this.drawOver();
    }
  }

  // ---- space ----

  drawSpace() {
    const { ctx } = this;
    const { x: cx, y: cy } = this.cam;
    for (const n of this.nebulae) {
      const sx = n.x - cx;
      const sy = n.y - cy;
      if (sx < -n.r || sx > VIEW.width + n.r || sy < -n.r || sy > VIEW.height + n.r) continue;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      g.addColorStop(0, n.colour);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
    }
    for (const s of this.stars) {
      const sx = s.x - cx * (0.85 + s.layer * 0.07);
      const sy = s.y - cy * (0.85 + s.layer * 0.07);
      if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * s.speed + s.phase);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s.layer === 2 ? '#cfe4ff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- planets, stations, caches ----

  drawPlaces() {
    const { ctx } = this;
    const { x: cx, y: cy } = this.cam;
    const world = this.world;
    for (const place of world.places) {
      const sx = place.x - cx;
      const sy = place.y - cy;
      if (sx < -place.r - 140 || sx > VIEW.width + place.r + 140) continue;
      if (sy < -place.r - 140 || sy > VIEW.height + place.r + 140) continue;

      // Scan pulse: an expanding ring from the ship when a scan answers.
      if (world.scanPulse > 0) {
        const d = Math.hypot(place.x - world.ship.x, place.y - world.ship.y);
        const reach = (1 - world.scanPulse) * (MISSION.scanRange + place.r + 120);
        if (d < reach + 30) {
          ctx.globalAlpha = world.scanPulse * 0.5;
          ctx.strokeStyle = PALETTE.scanRing;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, place.r + 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      if (place.kind === 'station' || place.kind === 'cache') {
        this.drawStation(sx, sy, place);
      } else {
        this.drawPlanet(sx, sy, place);
      }

      // Labels: scanned worlds show their name and resource; the unknown show ???.
      // Hidden on the title screen, where the world is only a backdrop.
      if (!this.hideLabels) {
        ctx.textAlign = 'center';
        ctx.font = `600 13px ${FONT}`;
        if (place.kind === 'planet' && !place.scanned) {
          const inRange = world.distanceTo(place) - place.r < MISSION.scanRange;
          ctx.fillStyle = inRange ? PALETTE.bright : PALETTE.muted;
          const pulse = inRange ? 0.6 + 0.4 * Math.sin(this.time * 4) : 1;
          ctx.globalAlpha = pulse;
          ctx.fillText(inRange ? '???  —  UNKNOWN SIGNAL (E to scan)' : '???', sx, sy - place.r - 12);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = PALETTE.text;
          ctx.fillText(place.name, sx, sy - place.r - 28);
          ctx.font = `12px ${FONT}`;
          if (place.kind === 'planet') {
            ctx.fillStyle = place.harvested ? PALETTE.muted : PALETTE.bright;
            const tag = place.harvested ? `${place.resource} · harvested` : `${place.resource} · ${place.units}u`;
            ctx.fillText(tag, sx, sy - place.r - 12);
          } else if (place.kind === 'station') {
            ctx.fillStyle = PALETTE.time;
            ctx.fillText('REFUEL · dock with F', sx, sy - place.r - 12);
          } else if (!place.used) {
            ctx.fillStyle = PALETTE.fuelMid;
            ctx.fillText('+45 fuel · dock with F', sx, sy - place.r - 12);
          }
        }
      }

      // Docking hint ring when the ship is close enough to dock.
      const near = world.distanceTo(place) - place.r <= MISSION.dockRange + 30;
      if (near && !world.over && !this.hideLabels) {
        const canDock = world.dockablePlace() === place;
        ctx.strokeStyle = canDock ? PALETTE.fuel : PALETTE.fuelMid;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(sx, sy, place.r + 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }

    // Waypoint: a dashed line from the ship and a pulsing marker.
    if (world.waypoint) {
      const wx = world.waypoint.x - cx;
      const wy = world.waypoint.y - cy;
      ctx.strokeStyle = PALETTE.waypoint;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(world.ship.x - cx, world.ship.y - cy);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.8 + 0.2 * Math.sin(this.time * 5);
      ctx.beginPath();
      ctx.arc(wx, wy, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(wx, wy, 3, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.waypoint;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawPlanet(sx, sy, place) {
    const { ctx } = this;
    const [base, dark, light] = place.colours;
    const g = ctx.createRadialGradient(sx - place.r * 0.35, sy - place.r * 0.4, place.r * 0.1, sx, sy, place.r);
    g.addColorStop(0, light);
    g.addColorStop(0.45, base);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, place.r, 0, Math.PI * 2);
    ctx.fill();
    // Atmosphere glow.
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = light;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, place.r + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Craters and surface marks.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const c of place.craters) {
      ctx.beginPath();
      ctx.arc(sx + c.x, sy + c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Nadir Deep's rings.
    if (place.ringed) {
      ctx.strokeStyle = 'rgba(232,196,138,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, place.r * 1.7, place.r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(232,196,138,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, place.r * 1.95, place.r * 0.52, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Night-side shadow on the far limb.
    const shade = ctx.createRadialGradient(sx + place.r * 0.5, sy + place.r * 0.5, place.r * 0.2, sx, sy, place.r * 1.15);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(sx, sy, place.r, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStation(sx, sy, place) {
    const { ctx } = this;
    const [base, dark, light] = place.colours;
    const spin = this.time * 0.25;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(spin);
    // Rotating ring habitat.
    ctx.strokeStyle = base;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, place.r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = light;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * place.r * 0.72, Math.sin(a) * place.r * 0.72, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(-spin);
    // Central hub and docking arms.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(0, 0, place.r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(0, 0, place.r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = base;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-place.r, 0);
    ctx.lineTo(-place.r * 0.34, 0);
    ctx.moveTo(place.r * 0.34, 0);
    ctx.lineTo(place.r, 0);
    ctx.stroke();
    ctx.restore();
    // Blinking beacon.
    const blink = 0.5 + 0.5 * Math.sin(this.time * 3);
    ctx.globalAlpha = 0.4 + 0.6 * blink;
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath();
    ctx.arc(sx, sy - place.r - 6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawParticles() {
    const { ctx } = this;
    const { x: cx, y: cy } = this.cam;
    for (const p of this.world.particles) {
      const sx = p.x - cx;
      const sy = p.y - cy;
      if (sx < -10 || sx > VIEW.width + 10 || sy < -10 || sy > VIEW.height + 10) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawShip() {
    const { ctx } = this;
    const ship = this.world.ship;
    const sx = ship.x - this.cam.x;
    const sy = ship.y - this.cam.y;
    if (sx < -60 || sx > VIEW.width + 60 || sy < -60 || sy > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    // Engine flame, flickering while thrusting.
    if (ship.thrusting) {
      const flicker = 14 + Math.sin(this.time * 42) * 5 + Math.random() * 4;
      const fg = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
      fg.addColorStop(0, '#ffe08a');
      fg.addColorStop(0.5, PALETTE.flame);
      fg.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-14 - flicker, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a sleek dart the eye knows at a glance.
    const hg = ctx.createLinearGradient(0, -10, 0, 10);
    hg.addColorStop(0, '#ffffff');
    hg.addColorStop(0.5, PALETTE.ship);
    hg.addColorStop(1, '#7d8ea3');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-10, -13);
    ctx.lineTo(-16, -6);
    ctx.lineTo(-16, 6);
    ctx.lineTo(-10, 13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,157,92,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(-10, -12);
    ctx.moveTo(4, 8);
    ctx.lineTo(-10, 12);
    ctx.stroke();
    // Cockpit.
    ctx.fillStyle = '#7fd0e8';
    ctx.beginPath();
    ctx.arc(8, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Soft glow under the ship so it never melts into the dark.
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#9fc6ff';
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ---- HUD ----

  drawHud() {
    const { ctx } = this;
    const world = this.world;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 56);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 56.5);
    ctx.lineTo(VIEW.width, 56.5);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.bright;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('STARLIGHT EXPEDITION', 16, 22);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('SS Lumen · deep-range survey', 16, 40);

    // Fuel bar.
    const fuelX = 250;
    const fuelW = 170;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('FUEL', fuelX, 22);
    ctx.fillStyle = '#1c2738';
    roundRect(ctx, fuelX, 28, fuelW, 14, 4);
    ctx.fill();
    const fuelFrac = world.fuel / 100;
    ctx.fillStyle = fuelFrac > 0.5 ? PALETTE.fuel : fuelFrac > 0.25 ? PALETTE.fuelMid : PALETTE.fuelLow;
    if (fuelFrac > 0) {
      roundRect(ctx, fuelX, 28, Math.max(8, fuelW * fuelFrac), 14, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(`${Math.ceil(world.fuel)}`, fuelX + fuelW + 8, 40);

    // Mission clock.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('TIME', 480, 22);
    ctx.fillStyle = world.timeLeft < 60 ? PALETTE.fuelLow : PALETTE.time;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(formatClock(world.timeLeft), 480, 44);

    // Cargo.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('CARGO', 600, 22);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`${world.cargo}u`, 600, 44);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`(${world.cargoValue} cr)`, 660, 44);

    // Discoveries.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('CHARTED', 780, 22);
    ctx.fillStyle = world.discoveries >= DISCOVERY_COUNT ? PALETTE.fuel : PALETTE.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`${world.discoveries}/${DISCOVERY_COUNT}`, 780, 44);

    // Score.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText('SCORE', 900, 22);
    ctx.fillStyle = PALETTE.bright;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText(`${world.score}`, 900, 44);

    // Context hint along the bottom.
    const hint = this.contextHint();
    if (hint) {
      ctx.textAlign = 'center';
      ctx.font = `600 14px ${FONT}`;
      ctx.fillStyle = 'rgba(238,243,248,0.92)';
      const w = ctx.measureText(hint).width + 28;
      ctx.fillStyle = 'rgba(10,16,28,0.72)';
      roundRect(ctx, VIEW.width / 2 - w / 2, 668, w, 30, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(hint, VIEW.width / 2, 688);
    }

    // Scan / Dock buttons.
    this.drawHudButton('scan', 'SCAN  [E]', !!world.scannablePlanet());
    this.drawHudButton('dock', 'DOCK  [F]', !!world.dockablePlace());
  }

  drawHudButton(name, label, enabled) {
    const { ctx } = this;
    const b = BUTTONS[name];
    ctx.fillStyle = enabled ? 'rgba(127,208,232,0.9)' : 'rgba(60,72,92,0.7)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.fillStyle = enabled ? '#06121f' : PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, b.x + b.w / 2, b.y + 26);
  }

  contextHint() {
    const world = this.world;
    if (world.over) return null;
    const dockable = world.dockablePlace();
    if (dockable) {
      if (dockable.kind === 'station') return 'Press F to dock at Meridian Station — refuel';
      if (dockable.kind === 'cache') return 'Press F to tap the fuel cache — +45 fuel';
      return `Press F to dock and harvest ${dockable.resource} on ${dockable.name}`;
    }
    const scannable = world.scannablePlanet();
    if (scannable) return `Press E to scan ${scannable.name} — unknown signal in range`;
    const near = world.places.find((p) => world.distanceTo(p) - p.r <= MISSION.dockRange + 40);
    if (near) return 'Too fast to dock — ease off the thrust';
    if (world.waypoint) return 'Flying to waypoint — click a planet to change course';
    return 'WASD / arrows to thrust · click a planet to fly there · E scan · F dock';
  }

  drawLogPanel() {
    const { ctx } = this;
    const { x, y, w, h } = LOG_PANEL;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.bright;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('EXPEDITION LOG', x + 14, y + 22);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 30);
    ctx.lineTo(x + w - 14, y + 30);
    ctx.stroke();
    const entries = this.world.log.latest(9);
    ctx.font = `12.5px ${FONT}`;
    let lineY = y + 50;
    for (const e of entries) {
      ctx.fillStyle = PALETTE.time;
      ctx.fillText(e.stamp, x + 14, lineY);
      ctx.fillStyle = PALETTE.text;
      const text = e.text;
      const maxW = w - 14 - 62;
      const words = text.split(' ');
      let line = '';
      let lines = 0;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, x + 62, lineY);
          lineY += 17;
          lines += 1;
          line = word;
          if (lines >= 2) break;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x + 62, lineY);
      lineY += 21;
      if (lineY > y + h - 12) break;
    }
    if (entries.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Nothing found yet.', x + 14, y + 50);
    }
  }

  drawMinimap() {
    const { ctx } = this;
    const { x, y, w, h } = MINIMAP;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.bright;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('STAR MAP', x + 10, y + 16);
    const sx = (wx) => x + 10 + (wx / WORLD.width) * (w - 20);
    const sy = (wy) => y + 22 + (wy / WORLD.height) * (h - 32);
    for (const place of this.world.places) {
      const px = sx(place.x);
      const py = sy(place.y);
      if (place.kind === 'station') {
        ctx.fillStyle = '#7fd0e8';
        ctx.fillRect(px - 3, py - 3, 6, 6);
      } else if (place.kind === 'cache') {
        ctx.fillStyle = place.used ? '#5a6a7a' : '#f2c94c';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (place.scanned) {
        ctx.fillStyle = place.harvested ? '#5fd68a' : '#ffd76e';
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#93a3b5';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Viewport rectangle.
    ctx.strokeStyle = 'rgba(238,243,248,0.5)';
    ctx.strokeRect(sx(this.cam.x), sy(this.cam.y), (VIEW.width / WORLD.width) * (w - 20), (VIEW.height / WORLD.height) * (h - 32));
    // The ship.
    const shipX = sx(this.world.ship.x);
    const shipY = sy(this.world.ship.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shipX, shipY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shipX, shipY, 6 + Math.sin(this.time * 4) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawBanner() {
    const { ctx } = this;
    const world = this.world;
    if (!world.banner || world.bannerTime <= 0) return;
    const alpha = Math.min(1, world.bannerTime / 0.8);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,16,28,0.78)';
    roundRect(ctx, VIEW.width / 2 - 320, 84, 640, 64, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.bright;
    ctx.lineWidth = 1.5;
    roundRect(ctx, VIEW.width / 2 - 320, 84, 640, 64, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.bright;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(world.banner.title, VIEW.width / 2, 112);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(world.banner.sub, VIEW.width / 2, 136);
    ctx.globalAlpha = 1;
  }

  // ---- screens ----

  drawTitle() {
    const { ctx } = this;
    // Dark at the top where the words sit, clearing toward the bottom so the
    // station and the ship show through under the title.
    const shade = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    shade.addColorStop(0, 'rgba(3,5,12,0.78)');
    shade.addColorStop(0.55, 'rgba(3,5,12,0.62)');
    shade.addColorStop(1, 'rgba(3,5,12,0.18)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.bright;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('A DEEP-RANGE SURVEY · SS LUMEN', VIEW.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 64px ${FONT}`;
    ctx.fillText('STARLIGHT', VIEW.width / 2, 248);
    ctx.fillText('EXPEDITION', VIEW.width / 2, 318);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText('Nine uncharted worlds. One tank of fuel. Five minutes on the clock.', VIEW.width / 2, 356);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Thrust with WASD or arrows — or click a planet and let the autopilot fly.', VIEW.width / 2, 404);
    ctx.fillText('E scans a world in range · F docks to harvest it · Meridian Station refuels you.', VIEW.width / 2, 430);
    ctx.fillText('Chart all nine worlds before the clock runs out.', VIEW.width / 2, 456);
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.bright;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW.width / 2, 522);
    ctx.globalAlpha = 1;
    const best = Number(window.localStorage?.getItem(BEST_KEY) ?? 0) || 0;
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(`Best expedition score: ${best}`, VIEW.width / 2, 692);
    }
  }

  drawOver() {
    const { ctx } = this;
    const world = this.world;
    ctx.fillStyle = 'rgba(3,5,12,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const title = world.over === 'complete'
      ? 'EXPEDITION COMPLETE'
      : world.over === 'fuel' ? 'OUT OF FUEL' : 'TIME UP';
    ctx.textAlign = 'center';
    ctx.fillStyle = world.over === 'complete' ? PALETTE.fuel : PALETTE.fuelLow;
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText(title, VIEW.width / 2, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(world.overReason, VIEW.width / 2, 228);
    const rows = [
      ['Worlds charted', `${world.discoveries} / ${DISCOVERY_COUNT}`],
      ['Cargo secured', `${world.cargo}u · ${world.cargoValue} credits`],
      ['Fuel remaining', `${Math.ceil(world.fuel)}`],
      ['Mission clock', formatClock(world.timeLeft)],
      ['FINAL SCORE', `${world.score}`],
    ];
    ctx.font = `17px ${FONT}`;
    let y = 300;
    for (const [label, value] of rows) {
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, VIEW.width / 2 - 20, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = label === 'FINAL SCORE' ? PALETTE.bright : PALETTE.text;
      ctx.font = label === 'FINAL SCORE' ? `700 19px ${FONT}` : `17px ${FONT}`;
      ctx.fillText(value, VIEW.width / 2 + 20, y);
      ctx.font = `17px ${FONT}`;
      y += 36;
    }
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.bright;
    ctx.font = `700 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PRESS R TO FLY AGAIN', VIEW.width / 2, y + 30);
    ctx.globalAlpha = 1;
  }
}
