// Starlight Expedition — entry point. Owns the game loop (fixed 60 Hz steps), the
// title → play → mission-end flow, and the wiring between input, world, renderer
// and sounds. URL hooks for testing and screenshots:
//   ?seed=N        world seed (default 7)
//   ?shot=start|play|discovery|end   stage a screenshot scene and draw it once
//   ?auto=1        let the autopilot fly the live game (demo / play-test)
//   ?probe=N       simulate N seconds with the autopilot, then write the state
//                  into document.title (headless play-test probe)

import { BEST_KEY, STEP, VIEW } from './config.js';
import { World, EVENT_DOCK, EVENT_OVER, EVENT_SCAN } from './world.js';
import { Renderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { autopilotStep, autopilotThrust, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7) || 7;

const world = new World(seed);
const renderer = new Renderer(canvas, world);
const input = new Input(canvas);
const sounds = new SoundBank();

let screen = SCREEN_TITLE;
let time = 0;
let lastFrame = performance.now();
let accumulator = 0;

function setStatus(text) {
  if (status) status.textContent = text;
}

function saveBest() {
  try {
    const best = Number(window.localStorage.getItem(BEST_KEY) ?? 0) || 0;
    if (world.score > best) window.localStorage.setItem(BEST_KEY, String(world.score));
  } catch {
    // Best score is garnish; a blocked store never breaks the game.
  }
}

function startGame() {
  world.reset();
  renderer.updateCamera(0, true);
  screen = SCREEN_PLAY;
  sounds.unlock();
  setStatus('Exploring. Scan worlds with E, dock with F.');
}

function endGame() {
  screen = SCREEN_OVER;
  saveBest();
  setStatus(`Mission over. Score ${world.score}, ${world.discoveries} worlds charted.`);
}

function applyEvents(events) {
  if (events & EVENT_SCAN) {
    sounds.scan();
    sounds.discovery();
  }
  if (events & EVENT_DOCK) sounds.dock();
  if (events & EVENT_OVER) endGame();
}

/** Thrust this frame: keys first, else the waypoint autopilot. */
function thrustForFrame() {
  const keys = input.keyThrust();
  if (keys.x !== 0 || keys.y !== 0) {
    world.waypoint = null;
    return keys;
  }
  if (world.waypoint) {
    const dx = world.waypoint.x - world.ship.x;
    const dy = world.waypoint.y - world.ship.y;
    if (Math.hypot(dx, dy) < 48) {
      world.waypoint = null;
      return { x: 0, y: 0 };
    }
    return autopilotThrust(world, world.waypoint);
  }
  return { x: 0, y: 0 };
}

function handleAction(action) {
  if (action === 'start') {
    if (screen === SCREEN_TITLE) startGame();
    return;
  }
  if (action === 'restart') {
    startGame();
    return;
  }
  if (screen !== SCREEN_PLAY || world.over) return;
  if (action === 'scan') applyEvents(world.scan());
  if (action === 'dock') applyEvents(world.dock());
}

function stepFrame(dt) {
  time += dt;
  renderer.updateCamera(dt);
  for (const action of input.takeQueued()) handleAction(action);
  if (input.paused || screen !== SCREEN_PLAY) return;
  let events;
  if (params.get('auto') === '1') {
    events = autopilotStep(world, dt);
  } else {
    events = world.step(dt, thrustForFrame());
  }
  applyEvents(events);
  if (world.over && screen === SCREEN_PLAY) endGame();
}

function frame(now) {
  const elapsed = Math.min(0.25, (now - lastFrame) / 1000);
  lastFrame = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    stepFrame(STEP);
    accumulator -= STEP;
  }
  renderer.render(screen, elapsed, time);
  requestAnimationFrame(frame);
}

// Click: HUD buttons first, then the world (a waypoint — or launch from the title).
input.onButton = (sx, sy) => {
  const rect = canvas.getBoundingClientRect();
  const x = (sx / rect.width) * VIEW.width;
  const y = (sy / rect.height) * VIEW.height;
  if (screen !== SCREEN_PLAY) return null;
  return renderer.hitButton(x, y);
};
input.onClickWorld = (sx, sy) => {
  sounds.unlock();
  const rect = canvas.getBoundingClientRect();
  const x = (sx / rect.width) * VIEW.width;
  const y = (sy / rect.height) * VIEW.height;
  if (screen === SCREEN_TITLE) {
    startGame();
    return;
  }
  if (screen !== SCREEN_PLAY || world.over) return;
  // Clicking a planet targets it; anywhere else sets a plain waypoint.
  let target = null;
  for (const place of world.places) {
    const wx = place.x - renderer.cam.x;
    const wy = place.y - renderer.cam.y;
    if (Math.hypot(wx - x, wy - y) < place.r + 26) {
      target = place;
      break;
    }
  }
  world.waypoint = target
    ? { x: target.x, y: target.y }
    : { x: x + renderer.cam.x, y: y + renderer.cam.y };
  sounds.waypoint();
};

// ---- one-shot modes: screenshot staging and the headless probe ----

const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  if (shotName === 'start') renderer.frameTitle();
  else renderer.updateCamera(0, true);
  renderer.render(screen, 0, 0.6);
  setStatus(`Screenshot scene: ${shotName}.`);
} else if (params.get('probe')) {
  const seconds = Number(params.get('probe')) || 30;
  screen = SCREEN_PLAY;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const events = autopilotStep(world, STEP);
    if (events & EVENT_OVER || world.over) break;
  }
  renderer.updateCamera(0, true);
  renderer.render(screen, 0, 0.6);
  document.title = JSON.stringify({
    probeSeconds: seconds,
    over: world.over,
    discoveries: world.discoveries,
    cargo: world.cargo,
    cargoValue: world.cargoValue,
    fuel: Math.round(world.fuel * 10) / 10,
    timeLeft: Math.round(world.timeLeft),
    score: world.score,
    logEntries: world.log.length,
    ship: { x: Math.round(world.ship.x), y: Math.round(world.ship.y) },
  });
  setStatus('Probe complete.');
} else {
  // Live game.
  renderer.updateCamera(0, true);
  setStatus('Starlight Expedition. Click or press Enter to launch.');
  requestAnimationFrame(frame);
}
