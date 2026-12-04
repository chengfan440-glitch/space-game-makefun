// Slingshot Drift — keyboard and mouse, nothing else.
// Keys: WASD or arrows thrust, P pauses, R restarts, Enter starts.
// Mouse: hold to thrust toward the cursor, click to start or restart.

export function createInput() {
  return {
    keys: new Set(),
    mouse: { down: false, x: 0, y: 0 },
    pressed: new Set(), // keys pressed since last consumed frame
  };
}

export function attachInput(input, canvas, handlers) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.down = true;
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
    handlers.onPointerDown();
  });
  window.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  window.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });
}

/** Thrust direction from the current input, or null when idle. */
export function thrustVector(input, shipX, shipY) {
  let tx = 0;
  let ty = 0;
  const k = input.keys;
  if (k.has('a') || k.has('arrowleft')) tx -= 1;
  if (k.has('d') || k.has('arrowright')) tx += 1;
  if (k.has('w') || k.has('arrowup')) ty -= 1;
  if (k.has('s') || k.has('arrowdown')) ty += 1;
  if (tx !== 0 || ty !== 0) return { tx, ty };
  if (input.mouse.down) {
    const dx = input.mouse.x - shipX;
    const dy = input.mouse.y - shipY;
    if (Math.hypot(dx, dy) > 12) return { tx: dx, ty: dy };
  }
  return null;
}

/** True once if the key was pressed since the last call. */
export function consumePress(input, key) {
  if (input.pressed.has(key)) {
    input.pressed.delete(key);
    return true;
  }
  return false;
}

export function clearPresses(input) {
  input.pressed.clear();
}
