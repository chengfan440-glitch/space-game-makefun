// Slingshot Drift — the fuel budget, as the player sees it.
// Nothing here changes how fuel burns; it only turns a distance into the
// number the HUD and the trajectory label show, so the route choice is
// visible before the player commits to a leg. The estimate is deliberately
// rough and labelled as an estimate: about one unit of fuel per hundred
// pixels of open-space flight at cruise speed, with a floor of two so a
// short hop never reads as free.

import { FUEL_BURN } from './config.js';

// Cruise speed the autopilot holds between beacons, in pixels per second.
const CRUISE_SPEED = 250;
// Steering burns roughly two and a half times the straight-line burn on a
// real leg (slowing down, turning, dodging), so the estimate prices the
// leg as flown, not as drawn.
const STEERING_FACTOR = 2.5;

/** Rough fuel cost of flying a leg of this length, steering included. */
export function fuelCostToBeacon(distancePx) {
  const seconds = Math.max(0, distancePx) / CRUISE_SPEED;
  return Math.max(2, Math.ceil(seconds * FUEL_BURN * STEERING_FACTOR));
}

/** Fuel left after flying that leg, from the game's current tank. */
export function fuelAfterLeg(game, cost) {
  return Math.max(0, Math.floor(game.fuel - cost));
}

/** True once the tank is low enough that the next leg is a real choice. */
export function isFuelTight(game) {
  return game.fuel < 35;
}

/** True when the next leg would leave the tank nearly dry. */
export function isLegRisky(game, cost) {
  return game.fuel - cost < 15;
}
