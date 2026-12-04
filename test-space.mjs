// Slingshot Drift — node smoke tests (no browser).
// Run: node test-space.mjs  (from ~/workspace/makefun/space-game)
import { createGame, gravityAt, nearestSite, predictPath, rocksNow, setThrust, tick } from './game/src/engine.js';
import { createRandom } from './game/src/random.js';
import { autopilotStep, stageShot } from './game/src/shots.js';
import { finalScore, rankTitle } from './game/src/scoring.js';
import { CHAIN_MAX, PLANETS, SUN } from './game/src/config.js';

const DT = 1 / 60;
let fails = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) fails += 1;
}

function runAutopilot(game, maxSeconds) {
  const steps = Math.floor(maxSeconds / DT);
  for (let i = 0; i < steps; i += 1) {
    if (game.status !== 'play') break;
    autopilotStep(game, DT);
  }
  return game;
}

// 1. A full autopilot mission wins: all 7 beacons, fuel and hull left.
{
  const g = createGame(createRandom(20261204));
  runAutopilot(g, 240);
  check(
    'autopilot wins the mission',
    g.status === 'won' && g.scannedCount === 7,
    `status=${g.status} scanned=${g.scannedCount}/7 elapsed=${g.elapsed.toFixed(1)}s fuel=${g.fuel.toFixed(1)} hull=${g.hull.toFixed(1)} science=${g.science} assists=${g.assists}`,
  );
  check('autopilot finishes with fuel and hull to spare', g.fuel > 0 && g.hull > 0, `fuel=${g.fuel.toFixed(1)} hull=${g.hull.toFixed(1)}`);
  const s = finalScore(g);
  check('final score is positive and ranked', s.total > 700 && rankTitle(s.total, true) !== 'MISSION LOST', `total=${s.total} rank=${rankTitle(s.total, true)}`);
}

// 2. The play shot catches the twist: sites scanned, an assist fired,
//    the banner is up and the chain is live.
{
  const staged = stageShot('play', createRandom(20261204));
  const g = staged.game;
  check(
    'play shot mid-slingshot',
    staged.screen === 'play' && g.scannedCount >= 3 && g.assists >= 1 && g.banner !== null && g.chain >= 2,
    `screen=${staged.screen} scanned=${g.scannedCount} assists=${g.assists} chain=${g.chain} banner=${g.banner ? g.banner.text : 'none'}`,
  );
}

// 3. The end shot is a finished mission.
{
  const staged = stageShot('end', createRandom(20261204));
  check('end shot finishes the mission', staged.screen === 'over' && staged.game.status === 'won', `screen=${staged.screen} status=${staged.game.status}`);
}

// 4. Gravity bends the predicted path: near Kronos the dotted line
//    curves away from the straight-line extrapolation.
{
  const start = { x: 295, y: 480, vx: 0, vy: 200 };
  const pts = predictPath(start.x, start.y, start.vx, start.vy, 150, 1 / 30);
  const last = pts[pts.length - 1];
  const straightX = start.x + start.vx * 2.5;
  const straightY = start.y + start.vy * 2.5;
  const deviation = Math.hypot(last.x - straightX, last.y - straightY);
  check('trajectory bends around a planet', deviation > 20, `deviation=${deviation.toFixed(1)}px over 2.5s`);
  const g0 = gravityAt(295, 480);
  check('gravity pulls toward Kronos', g0.ay > 5, `ay=${g0.ay.toFixed(1)}`);
}

// 5. Fuel: thrusting burns it, coasting does not.
{
  const g = createGame(createRandom(1));
  setThrust(g, 1, 0);
  for (let i = 0; i < 600; i += 1) tick(g, DT);
  check('10s of thrust burns ~9 fuel', Math.abs(g.fuel - 91) < 1.5, `fuel=${g.fuel.toFixed(1)}`);
  const g2 = createGame(createRandom(1));
  for (let i = 0; i < 600; i += 1) tick(g2, DT);
  check('10s of coasting burns no fuel', g2.fuel === 100, `fuel=${g2.fuel}`);
}

// 6. Damage: an asteroid strike costs 18 hull; the sun burns 30/s.
{
  const g = createGame(createRandom(1));
  const rock = rocksNow(g)[0];
  g.ship.x = rock.x;
  g.ship.y = rock.y;
  g.ship.vx = 0;
  g.ship.vy = 0;
  tick(g, DT);
  check('asteroid strike costs 18 hull', g.hull === 82, `hull=${g.hull}`);
  const g2 = createGame(createRandom(1));
  g2.ship.x = SUN.x + 40;
  g2.ship.y = SUN.y;
  g2.ship.vx = 0;
  g2.ship.vy = 0;
  for (let i = 0; i < 60; i += 1) tick(g2, DT);
  check('sun burn drains hull', g2.hull < 85, `hull=${g2.hull.toFixed(1)}`);
}

// 7. Scanning pays 100 at chain 1; an assist raises the chain and the
//    next scan pays more.
{
  const g = createGame(createRandom(1));
  const site = nearestSite(g);
  g.ship.x = site.x;
  g.ship.y = site.y;
  g.ship.vx = 0;
  g.ship.vy = 0;
  tick(g, DT);
  check('scan pays 100 at chain 1', g.science === 100 && g.scannedCount === 1, `science=${g.science}`);
  const kronos = PLANETS.find((p) => p.name === 'Kronos');
  const g2 = createGame(createRandom(1));
  g2.ship.x = kronos.x + 90;
  g2.ship.y = kronos.y;
  g2.ship.vx = 0;
  g2.ship.vy = 250;
  tick(g2, DT);
  check('fast pass by Kronos banks an assist', g2.assists === 1 && g2.chain === 2 && g2.science === 50, `assists=${g2.assists} chain=${g2.chain} science=${g2.science}`);
  check('chain caps at the max', g2.chain <= CHAIN_MAX, `chain=${g2.chain}`);
}

// 8. Determinism: the same seed stages the same play frame.
{
  const a = stageShot('play', createRandom(20261204));
  const b = stageShot('play', createRandom(20261204));
  check(
    'play shot is deterministic',
    Math.abs(a.game.ship.x - b.game.ship.x) < 1e-9 && a.game.scannedCount === b.game.scannedCount && a.game.science === b.game.science,
    `x=${a.game.ship.x.toFixed(2)} vs ${b.game.ship.x.toFixed(2)}`,
  );
}

// 9. The clock ends the mission when it runs out.
{
  const g = createGame(createRandom(1));
  g.timeLeft = 0.5;
  for (let i = 0; i < 60; i += 1) tick(g, DT);
  check('clock expiry loses the mission', g.status === 'lost' && g.loseReason === 'time', `status=${g.status} reason=${g.loseReason}`);
}

console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILURES`);
process.exit(fails === 0 ? 0 : 1);
