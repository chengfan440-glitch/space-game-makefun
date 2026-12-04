// Slingshot Drift — the autopilot behind the screenshots, and the shot
// scenes themselves. The autopilot flies the real rules with a simple
// controller (steer toward the nearest unscanned beacon, slow down close
// in, keep clear of the sun), so every screenshot frame is what a real
// mission looks like and the same seed always gives the same frame.

import { createGame, nearestSite, rocksNow, setThrust, tick } from './engine.js';
import { createRandom } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { SUN } from './config.js';

const CRUISE = 250;
const SLOW_RADIUS = 190; // stopping distance from cruise at 170 px/s² is ~184px
const SLOW_SPEED = 70;

/** One autopilot step: steer the ship, then advance the physics. */
export function autopilotStep(game, dt) {
  const target = nearestSite(game);
  const s = game.ship;
  if (!target) {
    setThrust(game, 0, 0);
    tick(game, dt);
    return;
  }
  const dx = target.x - s.x;
  const dy = target.y - s.y;
  const d = Math.hypot(dx, dy) || 1;
  // Slow down when close so the ship threads the ring instead of
  // blowing past it at full speed.
  const cruise = d < SLOW_RADIUS ? SLOW_SPEED : CRUISE;
  let dvx = (dx / d) * cruise - s.vx;
  let dvy = (dy / d) * cruise - s.vy;
  // Keep clear of the sun: push outward hard inside the danger ring.
  const dSun = Math.hypot(s.x - SUN.x, s.y - SUN.y);
  if (dSun < 150) {
    const ox = (s.x - SUN.x) / (dSun || 1);
    const oy = (s.y - SUN.y) / (dSun || 1);
    const push = 320 * (1 - dSun / 150);
    dvx += ox * push;
    dvy += oy * push;
  }
  // Dodge rocks: push away from any rock inside 120px, harder the closer.
  for (const rock of rocksNow(game)) {
    const rdx = s.x - rock.x;
    const rdy = s.y - rock.y;
    const rd = Math.hypot(rdx, rdy);
    if (rd < 120 && rd > 1) {
      const push = 400 * (1 - rd / 120);
      dvx += (rdx / rd) * push;
      dvy += (rdy / rd) * push;
    }
  }
  const len = Math.hypot(dvx, dvy);
  if (len > 30) setThrust(game, dvx / len, dvy / len);
  else setThrust(game, 0, 0);
  tick(game, dt);
}

function runAutopilot(game, dt, maxSeconds, stopWhen) {
  const steps = Math.floor(maxSeconds / dt);
  for (let i = 0; i < steps; i += 1) {
    if (game.status !== 'play') break;
    autopilotStep(game, dt);
    if (stopWhen && stopWhen(game)) break;
  }
  return game;
}

/**
 * Stage the named scene and return the screen to show and the game to
 * render. The play scene stops right after a gravity assist fires, so the
 * cover catches the ship mid-slingshot with the assist banner up, the
 * chain live and the bent trajectory on screen; the end scene is a mission
 * the autopilot flew to a win.
 */
export function stageShot(name, rng) {
  const dt = 1 / 60;
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, game: createGame(rng) };
  }
  const game = createGame(rng);
  if (name === 'play') {
    // Fly until 3 beacons are scanned, then stop the moment an assist
    // fires, so the frame catches the banner fresh and the chain live.
    const steps = Math.floor(200 / dt);
    for (let i = 0; i < steps && game.status === 'play'; i += 1) {
      const before = game.assists;
      autopilotStep(game, dt);
      if (game.scannedCount >= 3 && game.assists > before) break;
    }
    // A few more ticks so the frame is mid-flight, not on the exact
    // moment of the scan.
    for (let i = 0; i < 25 && game.status === 'play'; i += 1) autopilotStep(game, dt);
    return { screen: SCREEN_PLAY, game };
  }
  runAutopilot(game, dt, 240, null);
  return { screen: SCREEN_OVER, game };
}

/** Fresh RNG for a staged scene. The layout is fixed, so any seed works. */
export function shotRng(seed = 20261204) {
  return createRandom(seed);
}
