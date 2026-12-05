// Slingshot Drift — route planning: the next leg, priced in fuel.
// The route decision the game is about, made visible: given the ship's
// position, which beacon is next, what that leg costs, what the tank
// holds after it, and what the runner-up leg would cost instead. The
// planner never moves the ship and never touches the fuel economy — it
// only reads the game and prices the choice the player is about to make.

import { nearestSite } from './engine.js';
import { fuelAfterLeg, fuelCostToBeacon, isFuelTight, isLegRisky } from './fuelBudget.js';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The cheapest alternative leg: the second-nearest unscanned beacon. */
export function planAlternativeLeg(game, next) {
  let best = null;
  let bestD = Infinity;
  for (const site of game.sites) {
    if (site.scanned || site === next) continue;
    const d = distance(game.ship.x, game.ship.y, site.x, site.y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  if (!best) return null;
  return { site: best, cost: fuelCostToBeacon(bestD) };
}

/**
 * Price the next leg of the survey. Returns null when the survey is
 * done. Otherwise: the next beacon, its fuel cost, the fuel left after
 * flying it, the runner-up leg for comparison, and whether the tank is
 * tight enough that the choice matters.
 */
export function planRouteWithFuel(game) {
  const site = nearestSite(game);
  if (!site) return null;
  const d = distance(game.ship.x, game.ship.y, site.x, site.y);
  const cost = fuelCostToBeacon(d);
  return {
    site,
    distance: d,
    cost,
    remainingAfter: fuelAfterLeg(game, cost),
    alternative: planAlternativeLeg(game, site),
    tight: isFuelTight(game),
    risky: isLegRisky(game, cost),
  };
}
