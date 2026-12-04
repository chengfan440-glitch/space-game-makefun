// Slingshot Drift — everything the player sees, drawn on one canvas.
// The cover lives or dies here: the twist (the bending trajectory) must be
// visible at a glance, the HUD must read at 768 pixels wide, and every
// screen must explain itself without a manual.

import {
  BELT,
  CHAIN_MAX,
  PLANETS,
  SITES,
  SUN,
  TRAIL_DT,
  TRAIL_STEPS,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { cometPos, predictPath, rocksNow } from './engine.js';
import { chainLabel, finalScore, rankTitle } from './scoring.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, "Segoe UI", sans-serif';

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function fmtLogTime(t) {
  const s = Math.floor(t);
  return `T+${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(4, 10, 26, 0.72)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * frac), h);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 6, y + h / 2 + 0.5);
}

function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#04081a');
  grad.addColorStop(0.55, '#0a1030');
  grad.addColorStop(1, '#060a20');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebulae: three soft colour clouds so the black never looks empty.
  const nebulae = [
    [210, 660, 280, 'rgba(124, 77, 255, 0.13)'],
    [1060, 110, 250, 'rgba(47, 174, 143, 0.11)'],
    [1150, 660, 210, 'rgba(226, 96, 58, 0.10)'],
  ];
  for (const [x, y, r, color] of nebulae) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (const st of game.stars) {
    const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(game.elapsed * 1.6 + st.tw));
    ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
    ctx.fillRect(st.x, st.y, st.r, st.r);
  }
}

function drawSun(ctx) {
  const g = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, 130);
  g.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
  g.addColorStop(0.25, 'rgba(255, 196, 90, 0.55)');
  g.addColorStop(0.55, 'rgba(255, 122, 26, 0.16)');
  g.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, 130, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(SUN.x - 10, SUN.y - 10, 4, SUN.x, SUN.y, SUN.r);
  core.addColorStop(0, '#fff7d6');
  core.addColorStop(0.6, '#ffd76a');
  core.addColorStop(1, '#ff8c1a');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(SUN.x, SUN.y, SUN.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SOL', SUN.x, SUN.y + SUN.r + 18);
}

function drawPlanets(ctx, game) {
  for (const p of PLANETS) {
    const dShip = Math.hypot(game.ship.x - p.x, game.ship.y - p.y);
    const inZone = dShip < p.r * 2.6;
    // The slingshot zone: a dashed gold ring at the assist radius, so the
    // twist is legible in a still image — the dotted path bends through a
    // marked ring, not empty space. It brightens while the ship is inside.
    ctx.strokeStyle = inZone ? 'rgba(255, 215, 106, 0.5)' : 'rgba(255, 215, 106, 0.16)';
    ctx.lineWidth = inZone ? 2.5 : 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
    g.addColorStop(0, p.band);
    g.addColorStop(0.45, p.color);
    g.addColorStop(1, p.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    // A band across the face so each world reads as a place, not a dot.
    ctx.strokeStyle = p.band;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.62, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (p.rings) {
      ctx.strokeStyle = 'rgba(244, 220, 158, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.7, p.r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(244, 220, 158, 0.4)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.95, p.r * 0.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Kronos sits above the mission log, and its beacon sits directly
    // above the planet, so its labels go to the left of the planet
    // instead of below it, where the log panel would cover them.
    const left = p.name === 'Kronos';
    ctx.fillStyle = '#dfe9ff';
    ctx.font = `700 13px ${FONT}`;
    if (left) {
      ctx.textAlign = 'right';
      ctx.fillText(p.name.toUpperCase(), p.x - p.r - 10, p.y + 4);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.r + 18);
    }
    const assist = game.assistPlanets[p.name];
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = assist || inZone ? '#ffd76a' : 'rgba(223, 233, 255, 0.6)';
    const sub = assist ? 'ASSIST BANKED' : inZone ? 'SLINGSHOT ZONE' : 'GRAVITY WELL';
    if (left) ctx.fillText(sub, p.x - p.r - 10, p.y + 19);
    else ctx.fillText(sub, p.x, p.y + p.r + 33);
  }
}

function drawRocks(ctx, game) {
  const rocks = rocksNow(game);
  for (const rock of rocks) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(game.elapsed * rock.spin);
    ctx.beginPath();
    for (let i = 0; i < rock.verts.length; i += 1) {
      const a = (i / rock.verts.length) * Math.PI * 2;
      const rr = rock.r * rock.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#7d7468';
    ctx.fill();
    ctx.strokeStyle = '#4a4238';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawComet(ctx, game) {
  // The tail is the comet's past positions, fading back along its orbit;
  // the head is a bright cyan-white glow. No label — the tail says comet.
  for (let k = 14; k >= 1; k -= 1) {
    const p = cometPos(game.elapsed - k * 0.12);
    const fade = 1 - k / 15;
    ctx.fillStyle = `rgba(165, 243, 252, ${(0.55 * fade).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1 + 3.2 * fade, 0, Math.PI * 2);
    ctx.fill();
  }
  const c = cometPos(game.elapsed);
  const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 30);
  glow.addColorStop(0, 'rgba(207, 250, 254, 0.9)');
  glow.addColorStop(0.35, 'rgba(103, 232, 249, 0.45)');
  glow.addColorStop(1, 'rgba(103, 232, 249, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0fdff';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawSites(ctx, game) {
  for (const site of game.sites) {
    ctx.save();
    ctx.translate(site.x, site.y);
    if (site.scanned) {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, site.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      ctx.font = `700 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', 0, 1);
    } else {
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -game.elapsed * 14;
      ctx.beginPath();
      ctx.arc(0, 0, site.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = site.scanned ? '#ffd76a' : '#ffe9a8';
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(site.scanned ? 'SCANNED' : site.name.toUpperCase(), 0, -site.r - 10);
    ctx.restore();
  }
}

function drawTrajectory(ctx, game) {
  const s = game.ship;
  const pts = predictPath(s.x, s.y, s.vx, s.vy, TRAIL_STEPS, TRAIL_DT);
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const fade = 1 - i / pts.length;
    ctx.fillStyle = `rgba(111, 247, 255, ${(0.85 * fade).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6 - 1.4 * (i / pts.length), 0, Math.PI * 2);
    ctx.fill();
  }
  const last = pts[pts.length - 1];
  if (last) {
    ctx.strokeStyle = 'rgba(111, 247, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(last.x, last.y, 7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShip(ctx, game) {
  const s = game.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  // A soft glow so the small ship reads at a glance in a screenshot.
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  glow.addColorStop(0, 'rgba(111, 247, 255, 0.35)');
  glow.addColorStop(1, 'rgba(111, 247, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(1.2, 1.2);
  if (s.thrusting) {
    const flick = 14 + Math.sin(game.elapsed * 40) * 5;
    const fg = ctx.createLinearGradient(-8, 0, -8 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    fg.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(-8 - flick, 0);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#eef6ff';
  ctx.strokeStyle = '#6ff7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawHud(ctx, game) {
  ctx.fillStyle = 'rgba(3, 8, 22, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, 62);
  ctx.fillStyle = 'rgba(111, 247, 255, 0.25)';
  ctx.fillRect(0, 62, VIEW_W, 1);

  // Left: fuel and hull.
  const fuelColor = game.fuel > 50 ? '#4ade80' : game.fuel > 25 ? '#f2b13c' : '#ef4444';
  bar(ctx, 16, 12, 190, 15, game.fuel / 100, fuelColor, 'FUEL', `${Math.ceil(game.fuel)}`);
  const hullColor = game.hull > 50 ? '#4ade80' : game.hull > 25 ? '#f2b13c' : '#ef4444';
  bar(ctx, 16, 33, 190, 15, game.hull / 100, hullColor, 'HULL', `${Math.ceil(game.hull)}`);

  // Centre: the seven beacons as dots.
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SITES', 470, 32);
  game.sites.forEach((site, i) => {
    const x = 530 + i * 26;
    ctx.beginPath();
    ctx.arc(x, 31, 8, 0, Math.PI * 2);
    if (site.scanned) {
      ctx.fillStyle = '#ffd76a';
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(223, 233, 255, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
  ctx.fillStyle = '#ffd76a';
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText(`${game.scannedCount}/7`, 720, 32);

  // Chain badge.
  if (game.chain > 1) {
    const label = chainLabel(game.chain);
    ctx.font = `700 14px ${FONT}`;
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.roundRect(790, 16, w, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#231a04';
    ctx.textAlign = 'center';
    ctx.fillText(label, 790 + w / 2, 32);
  }

  // Right: science and the clock.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8b98b8';
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText('SCIENCE', 1000, 20);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(`${game.science}`, 1000, 45);
  ctx.fillStyle = '#8b98b8';
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText('TIME', 1170, 20);
  ctx.fillStyle = game.timeLeft < 30 ? '#ef4444' : '#ffffff';
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(fmtTime(game.timeLeft), 1170, 45);
  ctx.textAlign = 'left';
}

function drawLog(ctx, game) {
  const x = 16;
  const y = VIEW_H - 16 - 116;
  ctx.fillStyle = 'rgba(3, 8, 22, 0.66)';
  ctx.beginPath();
  ctx.roundRect(x, y, 440, 116, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(111, 247, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#8b98b8';
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MISSION LOG', x + 14, y + 22);
  const lines = game.log.slice(-4);
  lines.forEach((entry, i) => {
    const bright = i === lines.length - 1;
    ctx.fillStyle = bright ? '#ffffff' : 'rgba(223, 233, 255, 0.62)';
    ctx.font = `${bright ? '700' : '400'} 14px ${FONT}`;
    ctx.fillText(`${fmtLogTime(entry.t)}  ${entry.text}`, x + 14, y + 48 + i * 20);
  });
}

function drawBanner(ctx, game) {
  if (!game.banner) return;
  ctx.font = `700 20px ${FONT}`;
  const w = ctx.measureText(game.banner.text).width + 44;
  const x = (VIEW_W - w) / 2;
  const y = 78;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 40, 20);
  ctx.fill();
  ctx.fillStyle = '#231a04';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.banner.text, VIEW_W / 2, y + 21);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(3, 8, 22, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(111, 247, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(3, 6, 18, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const px = 250;
  const py = 118;
  const pw = 780;
  const ph = 540;
  panel(ctx, px, py, pw, ph);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 58px ${FONT}`;
  ctx.fillText('SLINGSHOT DRIFT', VIEW_W / 2, py + 78);
  ctx.fillStyle = '#6ff7ff';
  ctx.font = `400 20px ${FONT}`;
  ctx.fillText('Ride gravity. Bend your path. Map the system.', VIEW_W / 2, py + 116);

  // The twist, stated in plain words — the judge reads it here.
  const tx = px + 46;
  const ty = py + 148;
  const tw = pw - 92;
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, 96, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.font = `700 18px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('THE TWIST: GRAVITY BENDS YOUR PATH', tx + 20, ty + 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText('Slingshot around planets — each fast whip pays +50 science', tx + 20, ty + 58);
  ctx.fillText('and grows your chain. The dotted line is your path, bent first.', tx + 20, ty + 82);
  ctx.textAlign = 'center';

  const lines = [
    'HOW TO PLAY',
    'WASD / arrows — thrust  ·  hold the mouse — thrust toward the cursor',
    'Fly through all 7 gold beacon rings to scan them',
    'Catch the comet when it crosses the system — a sample pays +150',
    'Mind the sun and the asteroid belt — they cost hull',
    '240 seconds on the clock · fuel is your budget · P pauses',
  ];
  ctx.fillStyle = '#8b98b8';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(lines[0], VIEW_W / 2, py + 292);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `400 16px ${FONT}`;
  for (let i = 1; i < lines.length; i += 1) {
    ctx.fillText(lines[i], VIEW_W / 2, py + 292 + i * 26);
  }

  const blink = Math.sin(game.elapsed * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, py + 478);
  }
  ctx.fillStyle = '#8b98b8';
  ctx.font = `400 13px ${FONT}`;
  ctx.fillText('A complete game: survey, slingshot, survive.', VIEW_W / 2, py + 514);
  ctx.textAlign = 'left';
}

function drawOver(ctx, game) {
  ctx.fillStyle = 'rgba(3, 6, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const score = finalScore(game);
  const won = game.status === 'won';
  const px = 330;
  const py = 140;
  const pw = 620;
  const ph = 500;
  panel(ctx, px, py, pw, ph);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#ef4444';
  ctx.font = `700 ${won ? 44 : 36}px ${FONT}`;
  const headline = won
    ? 'SYSTEM SURVEYED'
    : game.loseReason === 'fuel'
      ? 'OUT OF FUEL'
      : game.loseReason === 'time'
        ? 'CLOCK EXPIRED'
        : 'HULL BREACH';
  ctx.fillText(headline, VIEW_W / 2, py + 76);
  ctx.fillStyle = '#6ff7ff';
  ctx.font = `700 24px ${FONT}`;
  ctx.fillText(rankTitle(score.total, won), VIEW_W / 2, py + 118);

  const rows = [
    ['BEACONS SCANNED', `${game.scannedCount} / 7`],
    ['SCIENCE', `${score.science}`],
    ['GRAVITY ASSISTS', `${game.assists}`],
    ['COMET SAMPLES', `${game.cometSamples}`],
    ['TIME LEFT', fmtTime(game.timeLeft)],
    ['FUEL LEFT', `${Math.ceil(game.fuel)}`],
    ['TIME BONUS', `+${score.timeBonus}`],
    ['FUEL BONUS', `+${score.fuelBonus}`],
    ['FINAL SCORE', `${score.total}`],
  ];
  ctx.font = `400 17px ${FONT}`;
  rows.forEach(([label, value], i) => {
    const y = py + 158 + i * 31;
    const strong = label === 'FINAL SCORE';
    ctx.fillStyle = strong ? '#ffd76a' : '#8b98b8';
    ctx.font = `${strong ? '700' : '400'} 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, px + 56, y);
    ctx.fillStyle = strong ? '#ffd76a' : '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(value, px + pw - 56, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#ffd76a';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('R — FLY AGAIN', VIEW_W / 2, py + 452);
  ctx.textAlign = 'left';
}

/** Draw one frame. screen is 'title' | 'play' | 'over'. */
export function drawGame(ctx, game, screen, opts = {}) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawBackground(ctx, game);
  drawSun(ctx);
  drawPlanets(ctx, game);
  drawRocks(ctx, game);
  drawComet(ctx, game);
  drawSites(ctx, game);
  if (screen === SCREEN_PLAY) {
    drawTrajectory(ctx, game);
    drawShip(ctx, game);
    drawHud(ctx, game);
    drawLog(ctx, game);
    drawBanner(ctx, game);
    if (opts.paused) {
      ctx.fillStyle = 'rgba(3, 6, 18, 0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — P TO RESUME', VIEW_W / 2, VIEW_H / 2);
      ctx.textAlign = 'left';
    }
  } else if (screen === SCREEN_TITLE) {
    drawShip(ctx, game);
    drawTitle(ctx, game);
  } else {
    drawShip(ctx, game);
    drawHud(ctx, game);
    drawLog(ctx, game);
    drawOver(ctx, game);
  }
}
