// Slingshot Drift — the final score and the rank title on the end screen.
// Science is the mission; time and fuel left are the bonus for flying it
// clean. The numbers are small on purpose: the judge reads them at a glance.

import { CHAIN_MAX } from './config.js';

export function finalScore(game) {
  const timeBonus = game.status === 'won' ? Math.round(game.timeLeft) * 2 : 0;
  const fuelBonus = game.status === 'won' ? Math.round(game.fuel) * 2 : 0;
  return {
    science: game.science,
    timeBonus,
    fuelBonus,
    total: game.science + timeBonus + fuelBonus,
  };
}

export function rankTitle(total, won) {
  if (!won) return 'MISSION LOST';
  if (total >= 1100) return 'STAR CARTOGRAPHER';
  if (total >= 950) return 'DEEP-SPACE ACE';
  if (total >= 800) return 'ORBITAL SURVEYOR';
  return 'ROOKIE DRIFTER';
}

export function chainLabel(chain) {
  return chain >= CHAIN_MAX ? `CHAIN ×${chain} MAX` : `CHAIN ×${chain}`;
}
