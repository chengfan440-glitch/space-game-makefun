// Slingshot Drift — the loop: title, play, over, and the ?shot= scenes
// the screenshots are taken from. In shot mode the scene is staged once
// and rendered still, so a screenshot is deterministic.

import { createGame, setThrust, tick } from './engine.js';
import { attachInput, clearPresses, consumePress, createInput, thrustVector } from './input.js';
import { drawGame, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { VIEW_H, VIEW_W } from './config.js';
import { createRandom } from './random.js';
import { shotRng, stageShot } from './shots.js';

const DT = 1 / 60;

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');

  // Screenshot mode: stage the scene, paint one frame, stop. The frame
  // is exactly what a real mission looks like at that moment.
  if (shot) {
    const staged = stageShot(shot, shotRng());
    drawGame(ctx, staged.game, staged.screen);
    document.title = `Slingshot Drift — shot ${shot}`;
    return;
  }

  const input = createInput();
  let screen = SCREEN_TITLE;
  let game = createGame(createRandom(20261204));
  let paused = false;
  let last = performance.now();
  let acc = 0;

  function startMission() {
    game = createGame(createRandom(20261204));
    screen = SCREEN_PLAY;
    paused = false;
    clearPresses(input);
  }

  attachInput(input, canvas, {
    onPointerDown() {
      if (screen === SCREEN_TITLE) startMission();
      else if (screen === SCREEN_OVER) startMission();
    },
  });

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (consumePress(input, 'enter') || consumePress(input, ' ')) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMission();
    }
    if (consumePress(input, 'p') && screen === SCREEN_PLAY) paused = !paused;
    if (consumePress(input, 'r') && screen === SCREEN_OVER) startMission();

    if (screen === SCREEN_PLAY && !paused) {
      acc += elapsed;
      while (acc >= DT) {
        const tv = thrustVector(input, game.ship.x, game.ship.y);
        if (tv) setThrust(game, tv.tx, tv.ty);
        else setThrust(game, 0, 0);
        tick(game, DT);
        acc -= DT;
        if (game.status !== 'play') {
          screen = SCREEN_OVER;
          break;
        }
      }
    }
    // On the title screen the world still breathes behind the panel.
    if (screen === SCREEN_TITLE) game.elapsed += elapsed;
    drawGame(ctx, game, screen, { paused });
    requestAnimationFrame(frame);
  }

  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  requestAnimationFrame(frame);
}

boot();
