// Slingshot Drift — the autopilot behind the screenshots, and the shot
// scenes themselves. The autopilot flies the real rules with a simple
// controller (steer toward the nearest unscanned beacon, slow down close
// in, keep clear of the sun), so every screenshot frame is what a real
// mission looks like and the same seed always gives the same frame.

import { createGame, nearestSite, rocksNow, setThrust, tick, trajectoryBend } from './engine.js';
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
 * How good a frame is as the cover: the bend of the trajectory is the
 * twist, so it weighs most; a live assist banner and chain add to it,
 * and a ship crammed against the screen edge takes away. The cover is
 * the best frame of the whole flight by this score, not the first assist.
 */
export function frameScore(game, bend) {
  const s = game.ship;
  let score = bend + game.scannedCount * 10;
  if (game.banner) score += 80;
  if (game.chain >= 2) score += 40;
  if (s.x < 130 || s.x > 1150 || s.y < 90 || s.y > 700) score -= 200;
  return score;
}

/**
 * The slingshot scene: a scripted fast flyby of Kronos, the ringed planet.
 * The ship starts on a fast approach from the lower left with a short
 * prograde burn, gravity whips it around the planet, and the frame kept
 * is the one where the trajectory bends hardest while the ship is close
 * and fast — the twist, up close, around the most photogenic planet.
 * The state is a legal game state flown forward by the real physics,
 * so the frame is a real render of the game's own code.
 */
export function stageSlingshot(rng) {
  const game = createGame(rng);
  const s = game.ship;
  s.x = 100;
  s.y = 620;
  s.vx = 280;
  s.vy = -80;
  const dt = 1 / 60;
  let best = null;
  let bestBend = -Infinity;
  for (let i = 0; i < 180 && game.status === 'play'; i += 1) {
    const speed = Math.hypot(s.vx, s.vy);
    if (game.elapsed < 0.3 && speed > 1) setThrust(game, s.vx / speed, s.vy / speed);
    else setThrust(game, 0, 0);
    tick(game, dt);
    if (game.status !== 'play') break;
    const d = Math.hypot(s.x - 295, s.y - 625);
    const sp = Math.hypot(s.vx, s.vy);
    if (d > 60 && d < 170 && sp > 180) {
      const bend = trajectoryBend(game);
      if (bend > bestBend) {
        bestBend = bend;
        best = structuredClone(game);
      }
    }
  }
  return { screen: SCREEN_PLAY, game: best ?? game };
}

/**
 * Stage the named scene and return the screen to show and the game to
 * render. The play scene is the best frame of an autopilot flight: the
 * twist (a strongly bent trajectory) with the assist banner up, the chain
 * live and several beacons scanned. The end scene is a mission the
 * autopilot flew to a win.
 */
export function stageShot(name, rng) {
  const dt = 1 / 60;
  if (name === 'slingshot') return stageSlingshot(rng);
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, game: createGame(rng) };
  }
  const game = createGame(rng);
  if (name === 'play') {
    // Fly the whole mission and keep the best frame: at least 3 beacons
    // scanned and one assist banked, so the frame shows the game working,
    // with the bend, the banner and the chain all on screen at once.
    let best = null;
    let bestScore = -Infinity;
    const steps = Math.floor(240 / dt);
    for (let i = 0; i < steps && game.status === 'play'; i += 1) {
      autopilotStep(game, dt);
      if (game.status !== 'play') break;
      if (game.scannedCount >= 3 && game.assists >= 1) {
        const bend = trajectoryBend(game);
        const score = frameScore(game, bend);
        if (score > bestScore) {
          bestScore = score;
          best = structuredClone(game);
        }
      }
    }
    // No assist ever fired (some seeds): fall back to the flight as it
    // ended, which is still a real mid-mission frame.
    return { screen: SCREEN_PLAY, game: best ?? game };
  }
  runAutopilot(game, dt, 240, null);
  return { screen: SCREEN_OVER, game };
}

/** Fresh RNG for a staged scene. The layout is fixed, so any seed works. */
export function shotRng(seed = 20261204) {
  return createRandom(seed);
}
