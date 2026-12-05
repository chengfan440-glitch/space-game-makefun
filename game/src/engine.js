// Slingshot Drift — the game itself: physics, scanning, assists, damage.
// Everything here is pure logic with no DOM in it, so the node smoke tests
// can play whole missions headlessly and the browser only renders state.

import {
  ASTEROID_DAMAGE,
  ASSIST_MIN_SPEED,
  ASSIST_SCORE,
  BELT,
  CHAIN_DECAY_S,
  CHAIN_MAX,
  COMET,
  COMET_SCORE,
  FUEL_BURN,
  FUEL_MAX,
  GRAV_CAP,
  GRAV_SOFTEN,
  HARD_IMPACT_DAMAGE,
  HARD_IMPACT_SPEED,
  HULL_MAX,
  MISSION_TIME,
  PLANETS,
  SCAN_BASE,
  SCAN_CHAIN_BONUS,
  SHIP_START,
  SITES,
  SPEED_MAX,
  SUN,
  THRUST_ACCEL,
} from './config.js';
import { createRandom, range } from './random.js';
import { formatDiscoveryBanner, formatDiscoveryLog } from './discoveryLog.js';
import { createScanPulse } from './scanPulse.js';
import { formatCometBanner, formatCometLog } from './cometEvent.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Gravity acceleration at a point, from the sun and every planet. */
export function gravityAt(x, y) {
  let ax = 0;
  let ay = 0;
  const bodies = [SUN, ...PLANETS];
  for (const b of bodies) {
    const dx = b.x - x;
    const dy = b.y - y;
    const d2 = dx * dx + dy * dy + GRAV_SOFTEN;
    const d = Math.sqrt(d2);
    let a = b.gm / d2;
    if (a > GRAV_CAP) a = GRAV_CAP;
    ax += (a * dx) / d;
    ay += (a * dy) / d;
  }
  return { ax, ay };
}

/**
 * The dotted preview path: simulate the ship forward with gravity alone
 * (no thrust) and return the positions. This is the twist made visible —
 * the line bends around planets before the player ever gets there.
 */
export function predictPath(x, y, vx, vy, steps, dt) {
  const pts = [];
  let px = x;
  let py = y;
  let pvx = vx;
  let pvy = vy;
  for (let i = 0; i < steps; i += 1) {
    const g = gravityAt(px, py);
    pvx += g.ax * dt;
    pvy += g.ay * dt;
    px += pvx * dt;
    py += pvy * dt;
    if (i % 2 === 0) pts.push({ x: px, y: py });
  }
  return pts;
}

/**
 * How far the predicted path bends away from the straight line the ship
 * would fly with no gravity — the twist, measured in pixels. A big number
 * means the dotted line visibly curves on screen; near a planet or the
 * sun it runs into the hundreds, in open space it stays small. The cover
 * staging uses this to pick a frame where the bend is unmistakable.
 */
export function trajectoryBend(game) {
  const s = game.ship;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed < 1) return 0;
  const ux = s.vx / speed;
  const uy = s.vy / speed;
  const pts = predictPath(s.x, s.y, s.vx, s.vy, 150, 1 / 30);
  let maxDev = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const dx = pts[i].x - s.x;
    const dy = pts[i].y - s.y;
    const along = dx * ux + dy * uy;
    const dev = Math.hypot(dx - along * ux, dy - along * uy);
    if (dev > maxDev) maxDev = dev;
  }
  return maxDev;
}

/** The comet's position at a mission time: a fixed elliptical orbit, so
 * where it is depends only on the clock — deterministic, like the rocks. */
export function cometPos(elapsed) {
  const a = COMET.phase + COMET.omega * elapsed;
  return {
    x: COMET.cx + COMET.rx * Math.cos(a),
    y: COMET.cy + COMET.ry * Math.sin(a),
  };
}

/** Which lap of its orbit the comet is on at a mission time. */
export function cometPass(elapsed) {
  return Math.floor((COMET.phase + COMET.omega * elapsed) / (Math.PI * 2));
}

function buildRocks(rng) {
  const rocks = [];
  for (let i = 0; i < BELT.rockCount; i += 1) {
    // Leave the gap on the left side empty for the Belt Gap beacon, and
    // the launch corridor below the sun empty for lift-off.
    let angle = (i / BELT.rockCount) * Math.PI * 2;
    const toGap = Math.abs(((angle - BELT.gapCenter + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (toGap < BELT.gapHalf) angle += BELT.gapHalf + 0.12;
    const toLaunch = Math.abs(((angle - BELT.launchCenter + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (toLaunch < BELT.launchHalf) angle += BELT.launchHalf + 0.12;
    const verts = [];
    const n = 7;
    for (let k = 0; k < n; k += 1) verts.push(range(rng, 0.72, 1.18));
    rocks.push({
      angle,
      radius: range(rng, BELT.rMin, BELT.rMax),
      r: range(rng, 3, 8),
      verts,
      spin: range(rng, -0.4, 0.4),
      cooldown: 0,
    });
  }
  return rocks;
}

/** A fresh mission. The layout is fixed; only the sky is random. */
export function createGame(rng) {
  const sky = createRandom(20261204);
  const stars = [];
  for (let i = 0; i < 190; i += 1) {
    stars.push({ x: sky() * 1280, y: sky() * 800, r: range(sky, 0.5, 1.9), tw: range(sky, 0, 6.28) });
  }
  const game = {
    status: 'play',
    loseReason: null,
    ship: { x: SHIP_START.x, y: SHIP_START.y, vx: SHIP_START.vx, vy: SHIP_START.vy, angle: -Math.PI / 2, thrusting: false },
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    timeLeft: MISSION_TIME,
    elapsed: 0,
    sites: SITES.map((s) => ({ ...s, scanned: false })),
    scannedCount: 0,
    science: 0,
    assists: 0,
    assistPlanets: {},
    cometPass: 0,
    cometSampled: false,
    cometSamples: 0,
    chain: 1,
    chainTimer: 0,
    rocks: buildRocks(rng),
    stars,
    log: [],
    banner: null,
    scanPulse: null,
    lastDiscovery: null,
    inSun: false,
    hitCooldown: 0,
  };
  log(game, 'LAUNCH — survey all 7 beacons before the clock runs out');
  return game;
}

export function log(game, text) {
  game.log.push({ t: game.elapsed, text });
  if (game.log.length > 6) game.log.shift();
}

function showBanner(game, text) {
  game.banner = { text, until: game.elapsed + 2.6 };
}

/**
 * Bank a gravity assist: a fast whip past a planet pays science, grows
 * the chain, and announces itself. One assist per planet per mission.
 */
export function bankGravityAssist(game, planet) {
  game.assistPlanets[planet.name] = true;
  game.assists += 1;
  game.chain = Math.min(game.chain + 1, CHAIN_MAX);
  game.chainTimer = CHAIN_DECAY_S;
  game.science += ASSIST_SCORE;
  showBanner(game, `GRAVITY ASSIST — ${planet.name.toUpperCase()} +${ASSIST_SCORE} · CHAIN ×${game.chain}`);
  log(game, `GRAVITY ASSIST — ${planet.name} +${ASSIST_SCORE} · chain ×${game.chain}`);
}

/** Set the thrust direction for this tick (unit vector, or 0,0 for none). */
export function setThrust(game, tx, ty) {
  const s = game.ship;
  const len = Math.hypot(tx, ty);
  if (len < 0.05 || game.fuel <= 0) {
    s.thrusting = false;
    return;
  }
  s.thrusting = true;
  s.thrustX = tx / len;
  s.thrustY = ty / len;
  s.angle = Math.atan2(s.thrustY, s.thrustX);
}

function bounceOff(game, cx, cy, radius) {
  const s = game.ship;
  const dx = s.x - cx;
  const dy = s.y - cy;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  const vn = s.vx * nx + s.vy * ny;
  s.vx -= 1.55 * vn * nx;
  s.vy -= 1.55 * vn * ny;
  s.x = cx + nx * radius;
  s.y = cy + ny * radius;
  return Math.abs(vn);
}

/** One physics step. dt is seconds (the loop uses 1/60). */
export function tick(game, dt) {
  if (game.status !== 'play') return;
  const s = game.ship;
  game.elapsed += dt;
  game.timeLeft -= dt;
  if (game.hitCooldown > 0) game.hitCooldown -= dt;

  // Thrust burns fuel; an empty tank ends the mission adrift.
  if (s.thrusting && game.fuel > 0) {
    game.fuel = Math.max(0, game.fuel - FUEL_BURN * dt);
    s.vx += s.thrustX * THRUST_ACCEL * dt;
    s.vy += s.thrustY * THRUST_ACCEL * dt;
    if (game.fuel <= 0) {
      s.thrusting = false;
      return endGame(game, 'fuel');
    }
  }

  // Gravity, then integrate, then a soft speed cap.
  const g = gravityAt(s.x, s.y);
  s.vx += g.ax * dt;
  s.vy += g.ay * dt;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > SPEED_MAX) {
    s.vx = (s.vx / speed) * SPEED_MAX;
    s.vy = (s.vy / speed) * SPEED_MAX;
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;

  // The sun burns anything that drifts too close.
  const dSun = dist(s.x, s.y, SUN.x, SUN.y);
  if (dSun < SUN.burnRadius) {
    if (!game.inSun) {
      game.inSun = true;
      log(game, 'WARNING — solar burn, get clear of Sol');
    }
    game.hull -= SUN.burnDps * dt;
    if (game.hull <= 0) {
      game.hull = 0;
      return endGame(game, 'hull');
    }
  } else {
    game.inSun = false;
  }

  // Planets: bounce off, hard hits cost hull.
  for (const p of PLANETS) {
    const d = dist(s.x, s.y, p.x, p.y);
    if (d < p.r + 8) {
      const impact = bounceOff(game, p.x, p.y, p.r + 8);
      if (impact > HARD_IMPACT_SPEED && game.hitCooldown <= 0) {
        game.hull = Math.max(0, game.hull - HARD_IMPACT_DAMAGE);
        game.hitCooldown = 0.6;
        log(game, `HARD IMPACT — ${p.name} −${HARD_IMPACT_DAMAGE} hull`);
        if (game.hull <= 0) return endGame(game, 'hull');
      }
    }
    // Gravity assist: whip past a planet fast and the chain grows.
    if (!game.assistPlanets[p.name] && d < p.r * 2.6 && speed > ASSIST_MIN_SPEED) {
      bankGravityAssist(game, p);
    }
  }

  // Asteroids: one hit each, then a short grace period. Iterate the real
  // rocks (not copies) so the per-rock cooldown actually sticks.
  for (const rock of game.rocks) {
    if (rock.cooldown > 0) {
      rock.cooldown -= dt;
      continue;
    }
    const rp = rockPos(game, rock);
    if (dist(s.x, s.y, rp.x, rp.y) < rock.r + 8) {
      const impact = bounceOff(game, rp.x, rp.y, rock.r + 8);
      void impact;
      game.hull = Math.max(0, game.hull - ASTEROID_DAMAGE);
      rock.cooldown = 1.0;
      game.hitCooldown = 0.6;
      log(game, `ASTEROID STRIKE −${ASTEROID_DAMAGE} hull`);
      if (game.hull <= 0) return endGame(game, 'hull');
    }
  }

  // Chain decays after a quiet stretch with no assist.
  if (game.chain > 1) {
    game.chainTimer -= dt;
    if (game.chainTimer <= 0) {
      game.chain = 1;
      game.chainTimer = 0;
    }
  }

  // Scanning: fly through a beacon's ring. The scan answers visibly —
  // a pulse blooms out from the beacon and the find gets a name.
  for (const site of game.sites) {
    if (site.scanned) continue;
    if (dist(s.x, s.y, site.x, site.y) < site.r) {
      site.scanned = true;
      game.scannedCount += 1;
      const value = SCAN_BASE + SCAN_CHAIN_BONUS * (game.chain - 1);
      game.science += value;
      game.scanPulse = createScanPulse(site, game.elapsed, value, game.chain);
      game.lastDiscovery = game.scanPulse.label;
      showBanner(game, formatDiscoveryBanner(site, value, game.chain));
      log(game, formatDiscoveryLog(site, value));
      if (game.scannedCount === game.sites.length) return endGame(game, 'won');
    }
  }

  // The comet: one sample per lap. A new lap re-arms it.
  const pass = cometPass(game.elapsed);
  if (pass !== game.cometPass) {
    game.cometPass = pass;
    game.cometSampled = false;
  }
  if (!game.cometSampled) {
    const cp = cometPos(game.elapsed);
    if (dist(s.x, s.y, cp.x, cp.y) < COMET.sampleRadius) {
      game.cometSampled = true;
      game.cometSamples += 1;
      game.science += COMET_SCORE;
      showBanner(game, formatCometBanner());
      log(game, formatCometLog());
    }
  }

  if (game.banner && game.elapsed >= game.banner.until) game.banner = null;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    return endGame(game, 'time');
  }
}

/** One rock's position right now (they orbit the sun slowly). */
export function rockPos(game, rock) {
  const omega = BELT.orbitSpeed * (340 / rock.radius);
  const a = rock.angle + game.elapsed * omega;
  return {
    x: BELT.cx + Math.cos(a) * rock.radius,
    y: BELT.cy + Math.sin(a) * rock.radius,
  };
}

/** Asteroid positions right now (they orbit the sun slowly). */
export function rocksNow(game) {
  return game.rocks.map((rock) => ({ ...rock, ...rockPos(game, rock) }));
}

function endGame(game, reason) {
  if (reason === 'won') {
    game.status = 'won';
    game.loseReason = null;
    log(game, 'SYSTEM SURVEYED — all 7 beacons mapped');
  } else {
    game.status = 'lost';
    game.loseReason = reason;
    if (reason === 'fuel') log(game, 'OUT OF FUEL — adrift');
    if (reason === 'hull') log(game, 'HULL BREACH — mission lost');
    if (reason === 'time') log(game, 'CLOCK EXPIRED — survey incomplete');
  }
}

/** The nearest beacon not scanned yet, or null when all are done. */
export function nearestSite(game) {
  let best = null;
  let bestD = Infinity;
  for (const site of game.sites) {
    if (site.scanned) continue;
    const d = dist(game.ship.x, game.ship.y, site.x, site.y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}
