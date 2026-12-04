// Slingshot Drift — node smoke tests (no browser).
// Run: node test-space.mjs  (from ~/workspace/makefun/space-game)
import { cometPass, cometPos, createGame, gravityAt, nearestSite, predictPath, rocksNow, setThrust, tick, trajectoryBend } from './game/src/engine.js';
import { createRandom } from './game/src/random.js';
import { autopilotStep, frameScore, stageShot } from './game/src/shots.js';
import { finalScore, rankTitle } from './game/src/scoring.js';
import { CHAIN_MAX, COMET_SCORE, PLANETS, SUN } from './game/src/config.js';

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
//    the banner is up, the chain is live, and the trajectory is visibly
//    bent with the ship inside the frame.
{
  const staged = stageShot('play', createRandom(20261204));
  const g = staged.game;
  const bend = trajectoryBend(g);
  check(
    'play shot mid-slingshot',
    staged.screen === 'play' && g.scannedCount >= 3 && g.assists >= 1 && g.banner !== null && g.chain >= 2,
    `screen=${staged.screen} scanned=${g.scannedCount} assists=${g.assists} chain=${g.chain} banner=${g.banner ? g.banner.text : 'none'}`,
  );
  check('play shot trajectory is visibly bent', bend >= 130, `bend=${bend.toFixed(0)}px`);
  check(
    'play shot ship is inside the frame',
    g.ship.x >= 130 && g.ship.x <= 1150 && g.ship.y >= 90 && g.ship.y <= 700,
    `ship=(${g.ship.x.toFixed(0)},${g.ship.y.toFixed(0)})`,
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

// 5. The bend metric: large near a planet, small in open space, zero
//    when the ship is still.
{
  const g = createGame(createRandom(1));
  g.ship.x = 295;
  g.ship.y = 480;
  g.ship.vx = 200;
  g.ship.vy = 0;
  check('bend is large near Kronos', trajectoryBend(g) > 100, `bend=${trajectoryBend(g).toFixed(0)}px`);
  const g2 = createGame(createRandom(1));
  g2.ship.x = 640;
  g2.ship.y = 760;
  g2.ship.vx = 0;
  g2.ship.vy = -40;
  check('bend is small in open space', trajectoryBend(g2) < 60, `bend=${trajectoryBend(g2).toFixed(1)}px`);
  const g3 = createGame(createRandom(1));
  g3.ship.vx = 0;
  g3.ship.vy = 0;
  check('bend is zero when still', trajectoryBend(g3) === 0, `bend=${trajectoryBend(g3)}`);
  check('frame score prefers banner and chain', frameScore(g, 150) < frameScore({ ...g, banner: { text: 'X', until: 99 }, chain: 2, scannedCount: 5 }, 150), 'banner+chain raises the score');
}

// 6. Fuel: thrusting burns it, coasting does not.
{
  const g = createGame(createRandom(1));
  setThrust(g, 1, 0);
  for (let i = 0; i < 600; i += 1) tick(g, DT);
  check('10s of thrust burns ~9 fuel', Math.abs(g.fuel - 91) < 1.5, `fuel=${g.fuel.toFixed(1)}`);
  const g2 = createGame(createRandom(1));
  for (let i = 0; i < 600; i += 1) tick(g2, DT);
  check('10s of coasting burns no fuel', g2.fuel === 100, `fuel=${g2.fuel}`);
}

// 7. Damage: an asteroid strike costs 18 hull; the sun burns 30/s.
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

// 8. Scanning pays 100 at chain 1; an assist raises the chain and the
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

// 9. Determinism: the same seed stages the same play frame.
{
  const a = stageShot('play', createRandom(20261204));
  const b = stageShot('play', createRandom(20261204));
  check(
    'play shot is deterministic',
    Math.abs(a.game.ship.x - b.game.ship.x) < 1e-9 && a.game.scannedCount === b.game.scannedCount && a.game.science === b.game.science,
    `x=${a.game.ship.x.toFixed(2)} vs ${b.game.ship.x.toFixed(2)}`,
  );
}

// 10. The clock ends the mission when it runs out.
{
  const g = createGame(createRandom(1));
  g.timeLeft = 0.5;
  for (let i = 0; i < 60; i += 1) tick(g, DT);
  check('clock expiry loses the mission', g.status === 'lost' && g.loseReason === 'time', `status=${g.status} reason=${g.loseReason}`);
}

// 11. The slingshot scene: a fast Kronos flyby with a wrapped trajectory.
{
  const staged = stageShot('slingshot', createRandom(20261204));
  const g = staged.game;
  const dKronos = Math.hypot(g.ship.x - 295, g.ship.y - 625);
  const speed = Math.hypot(g.ship.vx, g.ship.vy);
  const bend = trajectoryBend(g);
  check(
    'slingshot shot whips around Kronos',
    staged.screen === 'play' && g.status === 'play' && dKronos < 170 && speed > 180,
    `screen=${staged.screen} ship=(${g.ship.x.toFixed(0)},${g.ship.y.toFixed(0)}) dKronos=${dKronos.toFixed(0)} speed=${speed.toFixed(0)}`,
  );
  check('slingshot trajectory is strongly bent', bend > 120, `bend=${bend.toFixed(0)}px`);
  const again = stageShot('slingshot', createRandom(20261204));
  check(
    'slingshot shot is deterministic',
    Math.abs(again.game.ship.x - g.ship.x) < 1e-9 && again.game.elapsed === g.elapsed,
    `x=${again.game.ship.x.toFixed(2)} vs ${g.ship.x.toFixed(2)}`,
  );
}

// 12. The comet: deterministic orbit, one +150 sample per lap, and a new
//     lap re-arms it.
{
  const a = cometPos(10);
  const b = cometPos(10);
  check('comet position is deterministic', a.x === b.x && a.y === b.y, `(${a.x.toFixed(1)},${a.y.toFixed(1)})`);
  const c = cometPos(40);
  check('comet moves along its orbit', Math.hypot(c.x - a.x, c.y - a.y) > 100, `moved=${Math.hypot(c.x - a.x, c.y - a.y).toFixed(0)}px in 30s`);
  check('comet stays on screen', a.x > 0 && a.x < 1280 && a.y > 0 && a.y < 800 && c.x > 0 && c.x < 1280 && c.y > 0 && c.y < 800, `t=10 (${a.x.toFixed(0)},${a.y.toFixed(0)}) t=40 (${c.x.toFixed(0)},${c.y.toFixed(0)})`);
  check('comet laps count up', cometPass(0) === 0 && cometPass(70) === 1, `pass(0)=${cometPass(0)} pass(70)=${cometPass(70)}`);
  const g = createGame(createRandom(1));
  const cp = cometPos(0);
  g.ship.x = cp.x;
  g.ship.y = cp.y;
  g.ship.vx = 0;
  g.ship.vy = 0;
  tick(g, DT);
  check('flying through the comet samples it', g.cometSamples === 1 && g.science === COMET_SCORE, `samples=${g.cometSamples} science=${g.science}`);
  const scienceAfterFirst = g.science;
  tick(g, DT);
  check('same lap cannot sample twice', g.cometSamples === 1 && g.science === scienceAfterFirst, `samples=${g.cometSamples} science=${g.science}`);
  const g2 = createGame(createRandom(1));
  g2.ship.x = 640;
  g2.ship.y = 760;
  g2.ship.vx = 0;
  g2.ship.vy = 0;
  for (let i = 0; i < 60; i += 1) tick(g2, DT);
  check('no sample when far from the comet', g2.cometSamples === 0 && g2.science === 0, `samples=${g2.cometSamples} science=${g2.science}`);
  // A new lap re-arms: jump the clock to lap 1 with a spent sample.
  const g3 = createGame(createRandom(1));
  g3.elapsed = 70;
  g3.cometPass = 0;
  g3.cometSampled = true;
  const cp3 = cometPos(70);
  g3.ship.x = cp3.x;
  g3.ship.y = cp3.y;
  g3.ship.vx = 0;
  g3.ship.vy = 0;
  tick(g3, DT);
  check('a new lap re-arms the comet', g3.cometSamples === 1 && g3.science === COMET_SCORE, `samples=${g3.cometSamples} science=${g3.science}`);
}

console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILURES`);
process.exit(fails === 0 ? 0 : 1);
