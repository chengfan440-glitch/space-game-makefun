// Slingshot Drift — the one place the whole system is defined.
// Every number the engine, the renderer and the autopilot use lives here,
// so a balance change is one edit, never a hunt through the code.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// Mission clock: seconds to survey the whole system.
export const MISSION_TIME = 240;
// Ship resources.
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
// Thrust: pixels per second squared while a thruster is held.
export const THRUST_ACCEL = 170;
// Fuel burned per second of thrust.
export const FUEL_BURN = 0.9;
// Hard speed cap (soft-damped above it).
export const SPEED_MAX = 460;

// Gravity: acceleration = GM / (d^2 + SOFTEN), capped per body.
export const GRAV_SOFTEN = 1200;
export const GRAV_CAP = 240;

export const SUN = {
  name: 'Sol',
  x: 640,
  y: 400,
  r: 46,
  gm: 620000,
  burnRadius: 82,
  burnDps: 30,
};

// Planets are fixed in place (a still map reads better in one screenshot
// than orbiting dots) and each one is a gravity well you can slingshot on.
export const PLANETS = [
  { name: 'Ember', x: 255, y: 205, r: 26, gm: 230000, color: '#e2603a', dark: '#8a2f16', band: '#f2a35e' },
  { name: 'Verdant', x: 1025, y: 195, r: 30, gm: 260000, color: '#2fae8f', dark: '#14584a', band: '#7fe0c3' },
  { name: 'Glacies', x: 1005, y: 615, r: 24, gm: 200000, color: '#a8d8f0', dark: '#4d7ea6', band: '#e8f6ff' },
  { name: 'Kronos', x: 295, y: 625, r: 44, gm: 340000, color: '#d8a95c', dark: '#8a6428', band: '#f4dc9e', rings: true },
];

// The asteroid belt: a ring around the sun with one deliberate gap on the
// left side, where the Belt Gap beacon sits, and a clear launch corridor
// straight below the sun, where the probe lifts off.
export const BELT = {
  cx: 640,
  cy: 400,
  rMin: 280,
  rMax: 320,
  gapCenter: Math.PI, // pointing left, toward the Belt Gap site
  gapHalf: 0.28, // radians of empty ring on each side of the gap centre
  launchCenter: Math.PI / 2, // straight down, the launch corridor
  launchHalf: 0.5, // radians of empty ring on each side of it
  rockCount: 16,
  orbitSpeed: 0.045, // radians per second at the belt's middle radius
};

// The seven survey sites. Flying through a site's ring scans it.
export const SITES = [
  { id: 'ember', name: 'Ember Beacon', x: 255, y: 132, r: 24 },
  { id: 'verdant', name: 'Verdant Beacon', x: 1025, y: 122, r: 24 },
  { id: 'glacies', name: 'Glacies Beacon', x: 1005, y: 542, r: 24 },
  { id: 'kronos', name: 'Kronos Beacon', x: 295, y: 542, r: 24 },
  { id: 'zenith', name: 'Zenith Beacon', x: 640, y: 148, r: 24 },
  { id: 'beltgap', name: 'Belt Gap Beacon', x: 330, y: 400, r: 24 },
  { id: 'fareast', name: 'Far East Beacon', x: 1150, y: 400, r: 24 },
];

// The probe lifts off from the lower middle, in the clear corridor between
// Kronos and the sun: holding thrust from launch flies it up open space,
// past Kronos close enough to feel the bend but clear of a collision,
// instead of straight into the sun or a planet.
export const SHIP_START = { x: 500, y: 760, vx: 0, vy: 0 };

// Scoring: a scan pays 100 plus a chain bonus, an assist pays 50.
// The chain grows by one per gravity assist (max 5) and decays after
// 6 seconds without one — riding gravity, not burning fuel, is the
// fastest way to a big score.
export const SCAN_BASE = 100;
export const SCAN_CHAIN_BONUS = 25;
export const ASSIST_SCORE = 50;
export const CHAIN_MAX = 5;
export const CHAIN_DECAY_S = 6;
export const ASSIST_MIN_SPEED = 200;

// Damage.
export const ASTEROID_DAMAGE = 18;
export const HARD_IMPACT_SPEED = 150;
export const HARD_IMPACT_DAMAGE = 25;

// The comet: a bright wanderer on a fixed elliptical orbit around the sun.
// It is always on screen, it moves, and flying through its coma samples
// it for a bonus — a second reason to watch the map, not just the beacons.
// One lap takes ~70 seconds, so a 240-second mission sees it about three
// times; each lap can be sampled once.
export const COMET = {
  cx: 640,
  cy: 400,
  rx: 540,
  ry: 300,
  omega: 0.09, // radians per second
  phase: 0.6,
  r: 12,
  sampleRadius: 36,
};
export const COMET_SCORE = 150;

// Trajectory preview: how far ahead the dotted path is drawn.
export const TRAIL_STEPS = 150;
export const TRAIL_DT = 1 / 30;
