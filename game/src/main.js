// Triangulation Post — entry point: game state, turn flow, input handling.
// Rules live in world.js, drawing in render.js, sound in audio.js.

import { W, H, COLS, ROWS, MISSIONS } from './config.js';
import {
  newMission, unitAt, allies, enemies, reachableTiles, postTiles, plantPost,
  moveUnit, attack, forecast, effectiveRange, manhattan, endPlayerTurn,
  startPlayerTurn, enemyAct, initiative, allAlliesDone, pushLog,
} from './world.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { sfx, ensureAudio, toggleMute } from './audio.js';
import { setupShot, drawCover } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const game = {
  screen: 'title', // 'title' | 'play' | 'cover'
  state: newMission(0, 0),
  selected: null,
  forecastTarget: null,
  mode: 'move', // 'move' | 'post'
  cursor: { x: 0, y: 3 },
  help: false,
  paused: false,
  demoTriangle: null,
  enemyTimer: null,
};

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function select(unit) {
  game.selected = unit;
  game.mode = 'move';
  if (unit) {
    game.cursor = { x: unit.x, y: unit.y };
    announce(unit.name + ' selected. HP ' + unit.hp + ' of ' + unit.maxHp + '.');
    sfx.select();
  }
}

function firstReadyAlly() {
  return allies(game.state).find((u) => !u.acted) || allies(game.state)[0] || null;
}

function startCampaign() {
  game.state = newMission(0, 0);
  game.screen = 'play';
  game.help = false;
  game.paused = false;
  game.forecastTarget = null;
  select(firstReadyAlly());
  announce(game.state.mission.name + '. ' + game.state.mission.brief);
}

function restartMission() {
  const keepScore = game.state.score - (game.state.missionBonus || 0);
  game.state = newMission(game.state.missionIndex, Math.max(0, keepScore));
  game.screen = 'play';
  game.paused = false;
  game.help = false;
  game.forecastTarget = null;
  select(firstReadyAlly());
}

function nextMission() {
  const idx = game.state.missionIndex + 1;
  if (idx >= MISSIONS.length) {
    startCampaign();
    return;
  }
  game.state = newMission(idx, game.state.score);
  game.screen = 'play';
  game.forecastTarget = null;
  select(firstReadyAlly());
  announce(game.state.mission.name + '. ' + game.state.mission.brief);
  sfx.turn();
}

function afterAllyAction(unit) {
  game.mode = 'move';
  if (game.state.phase === 'won') {
    sfx.win();
    announce('Mission won. Score ' + game.state.score + '.');
    return;
  }
  if (game.state.phase === 'lost') {
    sfx.lose();
    return;
  }
  if (allAlliesDone(game.state)) {
    runEnemyTurn();
    return;
  }
  const next = allies(game.state).find((u) => !u.acted && u.id !== (unit && unit.id));
  if (next) select(next);
  else if (unit && !unit.acted) select(unit);
}

function doAttack(attacker, target) {
  const f = forecast(game.state, attacker, target);
  if (!f.inRange) {
    sfx.denied();
    announce(target.name + ' is out of range.');
    return;
  }
  const report = attack(game.state, attacker, target, performance.now());
  if (report.triangulated) sfx.triShot();
  else sfx.shot();
  if (report.killed) setTimeout(() => sfx.down(), 180);
  announce(attacker.name + ' hit ' + target.name + ' for ' + report.damage +
    (report.triangulated ? ', triangulated triple damage.' : '.'));
  game.forecastTarget = target.alive ? target : null;
  afterAllyAction(attacker);
}

function doMove(unit, tile) {
  const { dist } = reachableTiles(game.state, unit);
  if (!dist.has(tile.x + ',' + tile.y)) {
    sfx.denied();
    return false;
  }
  const result = moveUnit(game.state, unit, tile.x, tile.y);
  sfx.move();
  game.cursor = { x: tile.x, y: tile.y };
  if (result === 'captured') {
    sfx.win();
    announce(unit.name + ' seized the relay. Mission won.');
    return true;
  }
  announce(unit.name + ' moved. Now attack, plant a post, or wait.');
  return true;
}

function doPlantPost(unit, tile) {
  const ok = postTiles(game.state, unit).some((t) => t.x === tile.x && t.y === tile.y);
  if (!ok) {
    sfx.denied();
    return;
  }
  plantPost(game.state, unit, tile.x, tile.y);
  sfx.post();
  announce(unit.name + ' planted a survey post.');
  afterAllyAction(unit);
}

function doWait(unit) {
  if (!unit || unit.acted) return;
  unit.acted = true;
  pushLog(game.state, unit.name + ' waits, holding the line.');
  sfx.select();
  afterAllyAction(unit);
}

// Enemy phase, stepped with delays so the player can watch each enemy move.
function runEnemyTurn() {
  const state = game.state;
  if (state.phase !== 'player') return;
  endPlayerTurn(state);
  game.forecastTarget = null;
  sfx.turn();
  announce('Enemy turn.');
  const order = initiative(state).filter((u) => u.side === 'enemy');
  let i = 0;
  const step = () => {
    if (game.state !== state) return; // restarted mid-phase
    if (state.phase !== 'enemy') return;
    if (i >= order.length) {
      startPlayerTurn(state);
      select(firstReadyAlly());
      sfx.turn();
      announce('Turn ' + state.turn + '. Your move.');
      return;
    }
    const enemy = order[i++];
    if (enemy.alive) {
      const before = allies(state).length;
      const r = enemyAct(state, enemy, performance.now());
      if (r && r.report) {
        sfx.hurt();
        if (r.report.killed) setTimeout(() => sfx.down(), 160);
      } else {
        sfx.move();
      }
      if (allies(state).length < before) announce('A surveyor has fallen.');
    }
    if (state.phase === 'lost') {
      sfx.lose();
      announce('The survey party has fallen.');
      return;
    }
    game.enemyTimer = setTimeout(step, 620);
  };
  game.enemyTimer = setTimeout(step, 520);
}

function clickTile(tile) {
  const state = game.state;
  if (!tile || state.phase !== 'player') return;
  game.cursor = { x: tile.x, y: tile.y };
  const clicked = unitAt(state, tile.x, tile.y);
  const sel = game.selected;

  if (clicked && clicked.side === 'ally') {
    select(clicked);
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    game.forecastTarget = clicked;
    if (sel && !sel.acted && manhattan(sel, clicked) <= effectiveRange(state, sel)) {
      doAttack(sel, clicked);
    } else {
      sfx.select();
      announce('Forecast: ' + clicked.name + ', ' + clicked.hp + ' HP.');
    }
    return;
  }
  if (!sel || sel.acted) return;
  if (game.mode === 'post') {
    doPlantPost(sel, tile);
    return;
  }
  if (!sel.moved) doMove(sel, tile);
  else sfx.denied();
}

function clickButton(id) {
  const state = game.state;
  if (state.phase !== 'player') return;
  if (id === 'end') {
    runEnemyTurn();
  } else if (id === 'wait') {
    doWait(game.selected);
  } else if (id === 'post') {
    if (game.selected && !game.selected.acted) {
      game.mode = game.mode === 'post' ? 'move' : 'post';
      sfx.select();
      announce(game.mode === 'post' ? 'Choose a highlighted tile for the survey post.' : 'Post planting cancelled.');
    } else sfx.denied();
  }
}

function cycleSelection(dir) {
  const list = allies(game.state);
  if (!list.length) return;
  const idx = game.selected ? list.findIndex((u) => u.id === game.selected.id) : -1;
  const next = list[(idx + dir + list.length) % list.length];
  select(next);
}

function confirmCursor() {
  clickTile({ x: game.cursor.x, y: game.cursor.y });
}

function onKey(key) {
  ensureAudio();
  const k = key.toLowerCase();
  if (game.screen === 'title') {
    if (key === 'Enter' || key === ' ') {
      startCampaign();
      return true;
    }
    return false;
  }
  if (game.screen !== 'play') return false;
  if (game.state.phase === 'won') {
    if (key === 'Enter' || key === ' ') { nextMission(); return true; }
    if (k === 'r') { restartMission(); return true; }
    return false;
  }
  if (game.state.phase === 'lost') {
    if (key === 'Enter' || k === 'r') { restartMission(); return true; }
    return false;
  }
  if (k === 'h') { game.help = !game.help; return true; }
  if (k === 'm') { announce(toggleMute() ? 'Sound off.' : 'Sound on.'); return true; }
  if (k === 'p') { game.paused = !game.paused; return true; }
  if (k === 'r') { restartMission(); return true; }
  if (game.help || game.paused) {
    if (key === 'Escape') { game.help = false; game.paused = false; return true; }
    return false;
  }
  switch (key) {
    case 'Tab':
      cycleSelection(1);
      return true;
    case 'ArrowLeft':
      game.cursor.x = Math.max(0, game.cursor.x - 1);
      hoverTile(game.cursor);
      return true;
    case 'ArrowRight':
      game.cursor.x = Math.min(COLS - 1, game.cursor.x + 1);
      hoverTile(game.cursor);
      return true;
    case 'ArrowUp':
      game.cursor.y = Math.max(0, game.cursor.y - 1);
      hoverTile(game.cursor);
      return true;
    case 'ArrowDown':
      game.cursor.y = Math.min(ROWS - 1, game.cursor.y + 1);
      hoverTile(game.cursor);
      return true;
    case 'Enter':
      confirmCursor();
      return true;
    case 'Escape':
      if (game.mode === 'post') game.mode = 'move';
      else game.forecastTarget = null;
      return true;
    case ' ':
      runEnemyTurn();
      return true;
    default:
      break;
  }
  if (k === 'q') { cycleSelection(-1); return true; }
  if (k === 'e') { clickButton('post'); return true; }
  if (k === 'w') { doWait(game.selected); return true; }
  return false;
}

function hoverTile(tile) {
  if (!tile || game.screen !== 'play') return;
  const u = unitAt(game.state, tile.x, tile.y);
  if (u && u.side === 'enemy') game.forecastTarget = u;
}

attachInput(canvas, {
  onHover(tile) {
    hoverTile(tile);
  },
  onClick(tile, buttonId) {
    ensureAudio();
    if (game.screen === 'title') {
      startCampaign();
      return;
    }
    if (game.screen !== 'play' || game.help || game.paused) return;
    if (game.state.phase === 'won') { nextMission(); return; }
    if (game.state.phase === 'lost') { restartMission(); return; }
    if (buttonId) clickButton(buttonId);
    else clickTile(tile);
  },
  onKey,
});

// Fit the 1280x720 design into the window, letterboxed, crisp on retina.
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function frame(now) {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  const offsetX = (canvas.width - W * scale) / 2;
  const offsetY = (canvas.height - H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#070a16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  if (game.screen === 'cover') drawCover(ctx, game, now);
  else draw(ctx, game, now);
  requestAnimationFrame(frame);
}

// Deterministic screenshot scenes; otherwise the title screen over mission 1.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot && setupShot(game, shot, performance.now())) {
  // keep lastHit/lastTriangle fresh for the capture
  const refresh = () => {
    if (game.state.lastTriangle) game.state.lastTriangle.at = performance.now();
    if (game.state.lastHit) game.state.lastHit.at = performance.now();
  };
  refresh();
  setInterval(refresh, 400);
} else {
  const demo = setupShot(game, 'title', performance.now());
  if (!demo) game.screen = 'title';
}
requestAnimationFrame(frame);

// Exposed for headless smoke tests; harmless in play.
window.__triangulationPost = { game, enemies: () => enemies(game.state).length };
