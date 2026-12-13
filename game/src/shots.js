// Deterministic screenshot scenes (?shot=cover|title|play|win). Each builds a
// fixed board so the four store screenshots always show the real game at its
// best: the glowing triangle, the title, a live forecast, and a victory.

import { W, H, COLORS } from './config.js';
import { newMission, pushLog } from './world.js';
import { drawBoard } from './render.js';

function place(state, name, x, y, hp) {
  const u = state.units.find((unit) => unit.name === name && unit.alive);
  if (u) {
    u.x = x;
    u.y = y;
    if (hp != null) u.hp = hp;
  }
  return u;
}

// Surveyor / Lancer / Prism form a tall triangle; the Bulwark stands inside it.
function triangleScene() {
  const state = newMission(0, 0);
  place(state, 'Surveyor', 2, 1);
  place(state, 'Lancer', 2, 5);
  place(state, 'Prism', 6, 3);
  place(state, 'Anchor', 0, 3);
  const bulwark = place(state, 'Bulwark', 4, 3, 9);
  place(state, 'Husk', 8, 1);
  // second husk keeps its spawn; move it clear of the triangle
  const husks = state.units.filter((u) => u.name === 'Husk');
  if (husks[1]) { husks[1].x = 8; husks[1].y = 5; }
  state.posts = [{ x: 5, y: 1 }];
  state.score = 250;
  state.triHits = 1;
  const triangle = [
    { x: 2, y: 1, kind: 'unit' },
    { x: 2, y: 5, kind: 'unit' },
    { x: 6, y: 3, kind: 'unit' },
  ];
  return { state, bulwark, triangle };
}

export function setupShot(game, name, now) {
  if (name === 'cover' || name === 'title') {
    const { state, bulwark, triangle } = triangleScene();
    state.lastTriangle = { points: triangle, targetId: bulwark.id, at: now };
    state.lastHit = { x: bulwark.x, y: bulwark.y, amount: 9, triangulated: true, at: now };
    game.state = state;
    game.demoTriangle = triangle;
    game.selected = null;
    game.forecastTarget = null;
    game.screen = name === 'cover' ? 'cover' : 'title';
    return true;
  }
  if (name === 'play') {
    const state = newMission(0, 100);
    place(state, 'Prism', 1, 3);
    place(state, 'Surveyor', 5, 0);
    place(state, 'Lancer', 5, 6);
    place(state, 'Anchor', 1, 5);
    const bulwark = place(state, 'Bulwark', 4, 3, 18);
    const husks = state.units.filter((u) => u.name === 'Husk');
    if (husks[0]) { husks[0].x = 7; husks[0].y = 1; husks[0].hp = 7; }
    if (husks[1]) { husks[1].x = 7; husks[1].y = 5; }
    state.posts = [{ x: 3, y: 1 }];
    state.turn = 3;
    state.triHits = 1;
    pushLog(state, 'Surveyor hit Husk for 9 — TRIANGULATED ×3!');
    pushLog(state, 'Prism: the Bulwark is inside the triangle.');
    game.state = state;
    game.screen = 'play';
    game.selected = state.units.find((u) => u.name === 'Prism');
    game.forecastTarget = bulwark;
    game.cursor = { x: bulwark.x, y: bulwark.y };
    game.mode = 'move';
    return true;
  }
  if (name === 'win') {
    const { state, triangle } = triangleScene();
    for (const u of state.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    state.phase = 'won';
    state.turn = 5;
    state.kills = 3;
    state.triKills = 2;
    state.triHits = 3;
    state.missionBonus = 310;
    state.score = 860;
    state.lastTriangle = { points: triangle, targetId: -1, at: now };
    pushLog(state, 'Prism hit Bulwark for 9 — TRIANGULATED ×3!');
    pushLog(state, 'Mission complete. Bonus +310.');
    game.state = state;
    game.screen = 'play';
    game.selected = state.units.find((u) => u.name === 'Prism');
    game.forecastTarget = null;
    game.cursor = { x: 4, y: 3 };
    return true;
  }
  return false;
}

// The cover: title over the live board, triangle lit, ×3 label unmissable.
export function drawCover(ctx, game, now) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  drawBoard(ctx, game.state, {
    ox: 300,
    oy: 168,
    tile: 68,
    now,
    showHighlights: false,
  });
  ctx.font = '900 76px system-ui, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#0b1020';
  ctx.strokeText('TRIANGULATION POST', W / 2, 66);
  ctx.fillStyle = COLORS.tri;
  ctx.fillText('TRIANGULATION POST', W / 2, 66);
  ctx.font = '700 27px system-ui, Arial, sans-serif';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText('Surround the enemy. Triple the damage.', W / 2, 126);
  // The ×3 banner.
  ctx.fillStyle = '#5c4a12';
  const bw = 560;
  const bx = (W - bw) / 2;
  const by = 652;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 56, 12);
  ctx.fill();
  ctx.strokeStyle = COLORS.tri;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = '900 36px system-ui, Arial, sans-serif';
  ctx.fillStyle = COLORS.tri;
  ctx.fillText('×3 TRIANGULATED', W / 2, by + 29);
}
