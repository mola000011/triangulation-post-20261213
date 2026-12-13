// Pointer + keyboard translation: window pixels -> 1280x720 design space ->
// board tiles and panel buttons. Game rules live in world.js / main.js.

import { W, H, COLS, ROWS, TILE, BOARD_X, BOARD_Y } from './config.js';
import { buttonRects } from './render.js';

export function toDesign(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const offsetX = (rect.width - W * scale) / 2;
  const offsetY = (rect.height - H * scale) / 2;
  return {
    px: (event.clientX - rect.left - offsetX) / scale,
    py: (event.clientY - rect.top - offsetY) / scale,
  };
}

export function tileAt(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function buttonAt(px, py) {
  for (const b of buttonRects()) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b.id;
  }
  return null;
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = toDesign(canvas, event);
    handlers.onHover(tileAt(px, py), px, py);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const { px, py } = toDesign(canvas, event);
    handlers.onClick(tileAt(px, py), buttonAt(px, py), px, py);
  });
  window.addEventListener('keydown', (event) => {
    const handled = handlers.onKey(event.key, event);
    if (handled) event.preventDefault();
  });
}
