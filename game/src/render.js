// Canvas rendering for Triangulation Post. Everything is drawn with paths and
// text — no images, no fonts to load — at a fixed 1280x720 design size that
// main.js scales to the window. Big type and high contrast throughout, so the
// board, the glowing triangle and the ×3 label survive a 128px thumbnail.

import { W, H, COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, PANEL_W, COLORS, MAX_POSTS } from './config.js';
import { terrainAt, unitAt, allies, enemies, initiative, reachableTiles, postTiles, forecast, effectiveRange, manhattan } from './world.js';

export function tileCenter(x, y, ox, oy, tile) {
  return { px: (ox ?? BOARD_X) + x * (tile ?? TILE) + (tile ?? TILE) / 2, py: (oy ?? BOARD_Y) + y * (tile ?? TILE) + (tile ?? TILE) / 2 };
}

export function buttonRects() {
  const y = 596;
  return [
    { id: 'post', label: 'PLANT POST', x: PANEL_X, y, w: 150, h: 52 },
    { id: 'wait', label: 'WAIT', x: PANEL_X + 162, y, w: 110, h: 52 },
    { id: 'end', label: 'END TURN ▸', x: PANEL_X + 284, y, w: 204, h: 52 },
  ];
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || 700) + ' ' + size + 'px system-ui, "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = '600 ' + size + 'px system-ui, Arial, sans-serif';
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', 600);
      line = word;
      yy += lineH;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', 600);
  return yy + lineH;
}

const TERRAIN_FILL = {
  '.': null, // checkerboard plain
  f: COLORS.forest,
  '^': COLORS.hill,
  '~': COLORS.water,
  '#': COLORS.ruin,
  R: COLORS.relay,
};

function drawTerrainGlyph(ctx, code, cx, cy, tile) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = tile / 72;
  if (code === 'f') {
    ctx.fillStyle = '#2f7d55';
    for (const [dx, dy, r] of [[-14, 6, 13], [12, 8, 15], [0, -12, 16]]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#7ee0a3';
    ctx.beginPath();
    ctx.arc(0, -14 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (code === '^') {
    ctx.fillStyle = '#8a6f45';
    ctx.beginPath();
    ctx.moveTo(-24 * s, 16 * s);
    ctx.lineTo(0, -20 * s);
    ctx.lineTo(24 * s, 16 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(-7 * s, -9 * s);
    ctx.lineTo(0, -20 * s);
    ctx.lineTo(7 * s, -9 * s);
    ctx.closePath();
    ctx.fill();
  } else if (code === '~') {
    ctx.strokeStyle = '#3f8fc4';
    ctx.lineWidth = 4 * s;
    ctx.lineCap = 'round';
    for (const dy of [-12, 2, 16]) {
      ctx.beginPath();
      ctx.moveTo(-22 * s, dy * s);
      ctx.quadraticCurveTo(-11 * s, (dy - 8) * s, 0, dy * s);
      ctx.quadraticCurveTo(11 * s, (dy + 8) * s, 22 * s, dy * s);
      ctx.stroke();
    }
  } else if (code === '#') {
    ctx.fillStyle = '#565d78';
    ctx.fillRect(-22 * s, -6 * s, 20 * s, 24 * s);
    ctx.fillRect(2 * s, -18 * s, 20 * s, 36 * s);
    ctx.fillStyle = '#79819e';
    ctx.fillRect(-22 * s, -6 * s, 20 * s, 6 * s);
    ctx.fillRect(2 * s, -18 * s, 20 * s, 6 * s);
  } else if (code === 'R') {
    ctx.strokeStyle = '#ff8fa3';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 20 * s, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, '★', 0, 1, 30 * s, '#ffd166', 'center', 900);
  }
  ctx.restore();
}

export function drawBoard(ctx, state, opts) {
  const ox = opts.ox ?? BOARD_X;
  const oy = opts.oy ?? BOARD_Y;
  const tile = opts.tile ?? TILE;
  const now = opts.now || 0;

  // Frame
  ctx.fillStyle = '#0e152c';
  rr(ctx, ox - 8, oy - 8, COLS * tile + 16, ROWS * tile + 16, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const code = state.terrain[y][x];
      const px = ox + x * tile;
      const py = oy + y * tile;
      ctx.fillStyle = TERRAIN_FILL[code] || ((x + y) % 2 ? COLORS.plainA : COLORS.plainB);
      ctx.fillRect(px + 1, py + 1, tile - 2, tile - 2);
      drawTerrainGlyph(ctx, code, px + tile / 2, py + tile / 2, tile);
    }
  }

  // Movement / post highlights under units.
  const sel = opts.selected;
  if (sel && opts.showHighlights && state.phase === 'player') {
    if (opts.mode === 'post' && !sel.acted) {
      ctx.fillStyle = COLORS.postHi;
      for (const t of postTiles(state, sel)) ctx.fillRect(ox + t.x * tile + 3, oy + t.y * tile + 3, tile - 6, tile - 6);
    } else {
      if (!sel.moved && !sel.acted) {
        ctx.fillStyle = COLORS.moveHi;
        const { dist } = reachableTiles(state, sel);
        for (const k of dist.keys()) {
          const [x, y] = k.split(',').map(Number);
          ctx.fillRect(ox + x * tile + 3, oy + y * tile + 3, tile - 6, tile - 6);
        }
      }
      if (!sel.acted) {
        ctx.strokeStyle = COLORS.enemy;
        ctx.lineWidth = 3;
        for (const e of enemies(state)) {
          if (manhattan(sel, e) <= effectiveRange(state, sel)) {
            ctx.strokeRect(ox + e.x * tile + 3, oy + e.y * tile + 3, tile - 6, tile - 6);
          }
        }
      }
    }
  }

  // The triangle: forecast preview (dashed) or the fresh hit flash (solid glow).
  const tri = opts.previewTriangle || (state.lastTriangle && now - state.lastTriangle.at < 2600 ? state.lastTriangle.points : null);
  if (tri) drawTriangle(ctx, tri, ox, oy, tile, !!opts.previewTriangle, now);

  // Survey posts: tripod + beacon.
  for (const p of state.posts) {
    const { px, py } = tileCenter(p.x, p.y, ox, oy, tile);
    const s = tile / 72;
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 4 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py - 6 * s);
    ctx.lineTo(px - 15 * s, py + 20 * s);
    ctx.moveTo(px, py - 6 * s);
    ctx.lineTo(px + 15 * s, py + 20 * s);
    ctx.moveTo(px, py - 6 * s);
    ctx.lineTo(px, py + 20 * s);
    ctx.stroke();
    ctx.fillStyle = COLORS.tri;
    ctx.beginPath();
    ctx.arc(px, py - 14 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,228,94,0.5)';
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.arc(px, py - 14 * s, 14 * s, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Units.
  for (const u of state.units) {
    if (!u.alive) continue;
    drawUnit(ctx, state, u, ox, oy, tile, opts);
  }

  // Floating damage number.
  if (state.lastHit && now - state.lastHit.at < 1600) {
    const age = (now - state.lastHit.at) / 1600;
    const { px, py } = tileCenter(state.lastHit.x, state.lastHit.y, ox, oy, tile);
    const label = (state.lastHit.triangulated ? '×3  −' : '−') + state.lastHit.amount;
    ctx.save();
    ctx.globalAlpha = 1 - age * 0.7;
    ctx.font = '900 ' + Math.round(tile * 0.52) + 'px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#0b1020';
    const yy = py - tile * 0.55 - age * 26;
    ctx.strokeText(label, px, yy);
    ctx.fillStyle = state.lastHit.triangulated ? COLORS.tri : '#ffffff';
    ctx.fillText(label, px, yy);
    ctx.restore();
  }

  // Keyboard cursor.
  if (opts.cursor && opts.showHighlights) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(ox + opts.cursor.x * tile + 2, oy + opts.cursor.y * tile + 2, tile - 4, tile - 4);
    ctx.setLineDash([]);
  }
}

function drawTriangle(ctx, points, ox, oy, tile, dashed, now) {
  const pts = points.map((p) => tileCenter(p.x, p.y, ox, oy, tile));
  const pulse = 0.75 + 0.25 * Math.sin(now / 160);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].px, pts[0].py);
  ctx.lineTo(pts[1].px, pts[1].py);
  ctx.lineTo(pts[2].px, pts[2].py);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,228,94,' + (dashed ? 0.13 : 0.2 * pulse) + ')';
  ctx.fill();
  ctx.strokeStyle = COLORS.tri;
  ctx.lineWidth = dashed ? 4 : 7;
  ctx.lineJoin = 'round';
  if (dashed) ctx.setLineDash([12, 8]);
  ctx.shadowColor = COLORS.triGlow;
  ctx.shadowBlur = dashed ? 6 : 22 * pulse;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
  for (const p of pts) {
    ctx.fillStyle = COLORS.tri;
    ctx.beginPath();
    ctx.arc(p.px, p.py, tile * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b1020';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

function drawUnit(ctx, state, u, ox, oy, tile, opts) {
  const { px, py } = tileCenter(u.x, u.y, ox, oy, tile);
  const s = tile / 72;
  const done = u.side === 'ally' && u.acted && state.phase === 'player';
  ctx.save();
  if (done) ctx.globalAlpha = 0.45;
  // Token shadow + body.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(px, py + 24 * s, 24 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = u.side === 'ally' ? '#123a5c' : '#4c1626';
  ctx.beginPath();
  ctx.arc(px, py, 27 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = u.color;
  ctx.lineWidth = 4.5 * s;
  ctx.stroke();
  if (opts.selected && opts.selected.id === u.id) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.arc(px, py, 33 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  text(ctx, u.glyph, px, py + 1, 32 * s, u.color, 'center', 900);
  // Moved-but-can-act marker.
  if (u.side === 'ally' && u.moved && !u.acted && state.phase === 'player') {
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath();
    ctx.arc(px + 24 * s, py - 24 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // HP bar + number (always full opacity: it is the scoreboard).
  const bw = 58 * s;
  const bx = px - bw / 2;
  const by = py + 30 * s;
  ctx.fillStyle = 'rgba(5,8,18,0.85)';
  rr(ctx, bx - 2, by - 2, bw + 4, 15 * s, 4);
  ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? COLORS.good : frac > 0.25 ? COLORS.accent : COLORS.enemy;
  if (frac > 0) {
    rr(ctx, bx, by, bw * frac, 11 * s, 3);
    ctx.fill();
  }
  text(ctx, String(u.hp), px, by + 6 * s, 13 * s, '#ffffff', 'center', 900);
}

function drawHeader(ctx, game) {
  const state = game.state;
  text(ctx, 'TRIANGULATION POST', 24, 26, 30, COLORS.ink, 'left', 900);
  text(ctx, state.mission.name + '   ·   Turn ' + state.turn + ' (par ' + state.mission.par + ')   ·   Score ' + state.score,
    24, 56, 19, COLORS.muted, 'left', 600);
  const phaseLabel = state.phase === 'player' ? 'YOUR TURN' : state.phase === 'enemy' ? 'ENEMY TURN' : state.phase === 'won' ? 'MISSION WON' : 'MISSION LOST';
  ctx.fillStyle = state.phase === 'player' ? '#173d2a' : state.phase === 'enemy' ? '#4c1626' : '#2c3a66';
  rr(ctx, PANEL_X, 14, 208, 44, 10);
  ctx.fill();
  text(ctx, phaseLabel, PANEL_X + 104, 37, 22, state.phase === 'player' ? COLORS.good : COLORS.bad, 'center', 900);
  text(ctx, 'Posts ' + state.posts.length + '/' + MAX_POSTS + '   ·   [H] help   [M] sound', PANEL_X + PANEL_W, 37, 18, COLORS.muted, 'right', 600);
  // Initiative bar: fastest first, allies blue-ringed, enemies red-ringed.
  let ix = 24;
  text(ctx, 'INITIATIVE', ix, 82 - 14, 0, COLORS.muted, 'left', 700); // spacer (label drawn in panel instead)
  for (const u of initiative(state)) {
    ctx.fillStyle = u.side === 'ally' ? '#123a5c' : '#4c1626';
    ctx.beginPath();
    ctx.arc(ix + 13, BOARD_Y - 16, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = u.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text(ctx, u.glyph, ix + 13, BOARD_Y - 15, 15, u.color, 'center', 900);
    ix += 32;
  }
}

function drawPanel(ctx, game) {
  const state = game.state;
  const sel = game.selected;
  ctx.fillStyle = COLORS.panel;
  rr(ctx, PANEL_X, BOARD_Y, PANEL_W, 484, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = PANEL_X + 20;
  let y = BOARD_Y + 30;

  if (sel) {
    text(ctx, sel.name.toUpperCase(), x, y, 28, sel.color, 'left', 900);
    text(ctx, 'HP ' + sel.hp + '/' + sel.maxHp + '   Move ' + sel.movePts + '   Dmg ' + sel.dmg + '   Range ' + effectiveRange(state, sel),
      PANEL_X + PANEL_W - 20, y, 19, COLORS.ink, 'right', 700);
    y += 30;
    y = wrap(ctx, sel.blurb + '  ' + (sel.acted ? 'Done for this turn.' : sel.moved ? 'Moved — now attack, plant a post, or wait.' : 'Click a blue tile to move, a red-ringed enemy to attack.'),
      x, y, PANEL_W - 40, 18, COLORS.muted, 24);
  } else {
    text(ctx, 'SELECT A SURVEYOR', x, y, 26, COLORS.ink, 'left', 900);
    y += 32;
    y = wrap(ctx, 'Click a unit (or press Tab). Blue tiles are movement; red rings are enemies in range.', x, y, PANEL_W - 40, 18, COLORS.muted, 24);
  }
  y += 8;

  // Forecast box.
  const target = game.forecastTarget;
  ctx.fillStyle = '#0e152c';
  rr(ctx, x, y, PANEL_W - 40, 118, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (sel && target && target.alive) {
    const f = forecast(state, sel, target);
    text(ctx, 'FORECAST → ' + target.name + ' (' + target.hp + ' HP)', x + 16, y + 24, 20, COLORS.ink, 'left', 900);
    text(ctx, 'Lone shot: ' + f.plainDamage + ' dmg', x + 16, y + 52, 20, COLORS.muted, 'left', 700);
    text(ctx, 'Triangulated: ' + f.triangulatedDamage + ' dmg', x + 16, y + 78, 20, f.isTriangulated ? COLORS.tri : COLORS.muted, 'left', 900);
    if (f.isTriangulated) {
      text(ctx, '×3 TRIANGULATED', x + (PANEL_W - 40) / 2, y + 103, 23, COLORS.tri, 'center', 900);
    } else {
      text(ctx, 'no triangle yet — reposition or plant a post', x + (PANEL_W - 40) / 2, y + 103, 17, COLORS.muted, 'center', 700);
    }
    if (f.cover) text(ctx, 'forest cover −' + f.cover, PANEL_X + PANEL_W - 36, y + 24, 16, COLORS.good, 'right', 700);
    if (!f.inRange) text(ctx, 'OUT OF RANGE', PANEL_X + PANEL_W - 36, y + 56, 16, COLORS.bad, 'right', 900);
    else if (f.kills) text(ctx, 'LETHAL', PANEL_X + PANEL_W - 36, y + 56, 16, COLORS.good, 'right', 900);
  } else {
    text(ctx, 'FORECAST', x + 16, y + 24, 20, COLORS.ink, 'left', 900);
    wrap(ctx, 'Hover or click an enemy to preview damage. Inside your triangle it triples: ×3. Outside, a lone shot barely scratches.',
      x + 16, y + 56, PANEL_W - 72, 18, COLORS.muted, 24);
  }
  y += 134;

  // Objective + terrain legend.
  text(ctx, 'OBJECTIVE', x, y, 18, COLORS.accent, 'left', 900);
  y += 24;
  y = wrap(ctx, 'Defeat every enemy, or stand on the ★ relay. Lose if all surveyors fall. Forest: cover −2. Hill: +1 range. Water & ruins block.',
    x, y, PANEL_W - 40, 17, COLORS.muted, 23);
  y += 6;

  // Battle log (latest lines).
  text(ctx, 'BATTLE LOG', x, y, 18, COLORS.accent, 'left', 900);
  y += 24;
  const lines = state.log.slice(-5);
  for (const line of lines) {
    const hot = line.includes('TRIANGULATED');
    text(ctx, '· ' + line, x, y, 16.5, hot ? COLORS.tri : COLORS.muted, 'left', hot ? 900 : 600);
    y += 22;
  }

  // Buttons.
  for (const b of buttonRects()) {
    const active = (b.id === 'post' && game.mode === 'post');
    const enabled = state.phase === 'player' && (b.id === 'end' || (sel && !sel.acted));
    ctx.fillStyle = active ? '#5c4a12' : enabled ? '#1d2a52' : '#141b33';
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? COLORS.tri : enabled ? COLORS.ally : COLORS.panelEdge;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 20, enabled || active ? COLORS.ink : COLORS.muted, 'center', 900);
  }
  text(ctx, 'Tab select · Arrows+Enter aim · Esc cancel · Space end turn · R restart',
    PANEL_X + PANEL_W / 2, 676, 15.5, COLORS.muted, 'center', 600);
}

function drawTitle(ctx, game, now) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  // Backdrop board, dimmed, with its triangle glowing.
  ctx.save();
  ctx.globalAlpha = 0.55;
  drawBoard(ctx, game.state, { ox: 280, oy: 196, tile: 72, now, showHighlights: false, previewTriangle: game.demoTriangle });
  ctx.restore();
  ctx.fillStyle = 'rgba(11,16,32,0.55)';
  ctx.fillRect(0, 0, W, 210);
  ctx.font = '900 84px system-ui, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#0b1020';
  ctx.strokeText('TRIANGULATION POST', W / 2, 82);
  ctx.fillStyle = COLORS.tri;
  ctx.fillText('TRIANGULATION POST', W / 2, 82);
  text(ctx, 'Turn-based tactics where geometry is the weapon', W / 2, 152, 28, COLORS.ink, 'center', 700);
  // Tutorial strip.
  ctx.fillStyle = 'rgba(20,27,51,0.94)';
  rr(ctx, 190, 566, 900, 128, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'HOW TO TRIANGULATE', W / 2, 594, 24, COLORS.accent, 'center', 900);
  text(ctx, 'Attacker + 2 allies — or attacker + ally + survey post — form a triangle.', W / 2, 628, 22, COLORS.ink, 'center', 700);
  text(ctx, 'An enemy inside it takes ×3 damage. Plant posts to make corners anywhere.', W / 2, 660, 22, COLORS.ink, 'center', 700);
  const blink = Math.sin(now / 380) > -0.25;
  if (blink) text(ctx, 'CLICK OR PRESS ENTER TO START', W / 2, 540, 26, COLORS.good, 'center', 900);
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(7,10,22,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COLORS.panel;
  rr(ctx, 290, 150, 700, 420, 18);
  ctx.fill();
  ctx.strokeStyle = accent || COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, title, W / 2, 212, 52, accent || COLORS.ink, 'center', 900);
  let y = 278;
  for (const line of lines) {
    if (line === '') { y += 16; continue; }
    text(ctx, line, W / 2, y, 24, COLORS.ink, 'center', 700);
    y += 38;
  }
}

export function draw(ctx, game, now) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  if (game.screen === 'title') {
    drawTitle(ctx, game, now);
    return;
  }
  drawHeader(ctx, game);
  const sel = game.selected;
  let preview = null;
  if (sel && game.forecastTarget && game.forecastTarget.alive && game.state.phase === 'player') {
    preview = forecast(game.state, sel, game.forecastTarget).triangle;
  }
  drawBoard(ctx, game.state, {
    now,
    selected: sel,
    mode: game.mode,
    cursor: game.cursor,
    showHighlights: true,
    previewTriangle: preview,
  });
  drawPanel(ctx, game);
  // Enemies remaining strip under the board.
  text(ctx, 'Enemies left: ' + enemies(game.state).length + '    Surveyors standing: ' + allies(game.state).length +
    '    Triangulated hits: ' + game.state.triHits,
    24, BOARD_Y + ROWS * TILE + 34, 19, COLORS.muted, 'left', 700);

  if (game.help) {
    drawOverlay(ctx, 'HOW TO PLAY', [
      'Each surveyor: move (blue tiles), then ONE action —',
      'attack, plant/move a survey post (max ' + MAX_POSTS + '), or wait.',
      '',
      'TRIANGULATION: attacker + 2 allies, or attacker +',
      'ally + post, make a triangle. Enemies inside take ×3.',
      'The forecast panel previews both damages before you fire.',
      '',
      'Forest −2 damage taken · Hill +1 range · ★ relay = instant win',
      'Keys: Tab select · Arrows+Enter aim · Esc cancel ·',
      'Space end turn · P pause · H help · M mute · R restart',
      '',
      'Press H or Esc to close',
    ], COLORS.accent);
  } else if (game.paused) {
    drawOverlay(ctx, 'PAUSED', ['', 'Press P or Esc to resume', 'R restarts the mission'], COLORS.ally);
  } else if (game.state.phase === 'won') {
    const s = game.state;
    const last = s.missionIndex >= 2;
    drawOverlay(ctx, last ? 'CAMPAIGN WON!' : 'MISSION WON!', [
      s.captured ? 'The relay is yours.' : 'Every enemy is down.',
      'Turns: ' + s.turn + ' (par ' + s.mission.par + ')   ·   Triangulated kills: ' + s.triKills,
      'Mission bonus: +' + (s.missionBonus || 0),
      'TOTAL SCORE: ' + s.score,
      '',
      last ? 'Press Enter to play again from Mission 1' : 'Press Enter for the next mission',
    ], COLORS.good);
  } else if (game.state.phase === 'lost') {
    drawOverlay(ctx, 'SURVEY LOST', [
      'The triangle collapsed on turn ' + game.state.turn + '.',
      'Score kept: ' + game.state.score,
      '',
      'Press Enter or R to retry this mission',
    ], COLORS.enemy);
  }
}
