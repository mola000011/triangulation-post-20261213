// Triangulation Post — pure game logic. No DOM, no canvas: importable by tests.
// The core rule: an attack is weak alone. If the target stands inside the
// triangle whose corners are the attacker plus two other anchors — two living
// allies, or one living ally and a survey post — damage is tripled.

import { COLS, ROWS, TERRAIN, ALLY_TYPES, ENEMY_TYPES, MISSIONS, MAX_POSTS, TRIANGLE_MULTIPLIER } from './config.js';

let nextId = 1;

export function key(x, y) {
  return x + ',' + y;
}

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function makeUnit(side, type, x, y) {
  const t = side === 'ally' ? ALLY_TYPES[type] : ENEMY_TYPES[type];
  return {
    id: nextId++,
    side,
    type,
    name: t.name,
    glyph: t.glyph,
    color: t.color,
    blurb: t.blurb,
    x,
    y,
    hp: t.hp,
    maxHp: t.hp,
    movePts: t.move,
    dmg: t.dmg,
    range: t.range,
    speed: t.speed,
    moved: false,
    acted: false,
    alive: true,
  };
}

export function newMission(index, carryScore) {
  const m = MISSIONS[index];
  const state = {
    missionIndex: index,
    mission: m,
    terrain: m.map.map((row) => row.split('')),
    units: [],
    posts: m.posts.map(([x, y]) => ({ x, y })),
    turn: 1,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    log: [],
    score: carryScore || 0,
    kills: 0,
    triKills: 0,
    triHits: 0,
    captured: false,
    lastTriangle: null, // {points:[{x,y}x3], targetId, at} for the render flash
    lastHit: null, // {x, y, amount, triangulated, at}
  };
  for (const [type, x, y] of m.allies) state.units.push(makeUnit('ally', type, x, y));
  for (const [type, x, y] of m.enemies) state.units.push(makeUnit('enemy', type, x, y));
  pushLog(state, m.name + ' — your move.');
  pushLog(state, 'Surround an enemy in a triangle to deal ×' + TRIANGLE_MULTIPLIER + ' damage.');
  return state;
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function terrainAt(state, x, y) {
  if (!inBounds(x, y)) return TERRAIN['#'];
  return TERRAIN[state.terrain[y][x]] || TERRAIN['.'];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function postAt(state, x, y) {
  return state.posts.find((p) => p.x === x && p.y === y) || null;
}

export function allies(state) {
  return state.units.filter((u) => u.alive && u.side === 'ally');
}

export function enemies(state) {
  return state.units.filter((u) => u.alive && u.side === 'enemy');
}

export function initiative(state) {
  return state.units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
}

export function effectiveRange(state, unit) {
  return unit.range + terrainAt(state, unit.x, unit.y).rangeBonus;
}

// --- Geometry ---------------------------------------------------------------

// Signed doubled area of triangle abc. Zero means the corners are collinear:
// a flat "triangle" triangulates nothing.
export function triangleArea2(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
}

// Barycentric point-in-triangle test, edges included. Points are tile centres,
// so integer coordinates are exact; a tiny epsilon guards float dust.
export function pointInTriangle(p, a, b, c) {
  const area2 = triangleArea2(a, b, c);
  if (Math.abs(area2) < 1) return false; // degenerate: collinear or coincident corners
  const s1 = triangleArea2(p, a, b);
  const s2 = triangleArea2(p, b, c);
  const s3 = triangleArea2(p, c, a);
  const eps = -0.001;
  const insidePos = s1 >= eps && s2 >= eps && s3 >= eps;
  const insideNeg = s1 <= -eps && s2 <= -eps && s3 <= -eps;
  return insidePos || insideNeg;
}

// Every anchor that can serve as a triangle corner beside the attacker:
// living allies (kind 'unit') and survey posts (kind 'post').
export function anchorsFor(state, attacker) {
  const anchors = [];
  for (const u of allies(state)) {
    if (u.id !== attacker.id) anchors.push({ x: u.x, y: u.y, kind: 'unit', unit: u });
  }
  for (const p of state.posts) anchors.push({ x: p.x, y: p.y, kind: 'post', unit: null });
  return anchors;
}

// Is `target` triangulated for an attack by `attacker` right now?
// Corners: the attacker plus two anchors, at least one of them a living ally
// (three allies, or two allies + one post). Returns the corner triple of the
// largest containing triangle, or null. Largest reads best on screen.
export function triangulationFor(state, attacker, target) {
  if (attacker.side !== 'ally') return null; // geometry is the surveyors' edge
  const anchors = anchorsFor(state, attacker);
  let best = null;
  let bestArea = 0;
  for (let i = 0; i < anchors.length; i++) {
    for (let j = i + 1; j < anchors.length; j++) {
      const a = anchors[i];
      const b = anchors[j];
      if (a.kind === 'post' && b.kind === 'post') continue; // need a second ally
      if (!pointInTriangle(target, attacker, a, b)) continue;
      const area = Math.abs(triangleArea2(attacker, a, b));
      if (area > bestArea) {
        bestArea = area;
        best = [
          { x: attacker.x, y: attacker.y, kind: 'unit' },
          { x: a.x, y: a.y, kind: a.kind },
          { x: b.x, y: b.y, kind: b.kind },
        ];
      }
    }
  }
  return best;
}

// Damage preview: what the forecast panel shows before the player commits.
export function forecast(state, attacker, target) {
  const cover = terrainAt(state, target.x, target.y).cover;
  const triangle = triangulationFor(state, attacker, target);
  const plain = Math.max(1, attacker.dmg - cover);
  const triangulated = Math.max(1, attacker.dmg * TRIANGLE_MULTIPLIER - cover);
  return {
    cover,
    triangle,
    isTriangulated: !!triangle,
    plainDamage: plain,
    triangulatedDamage: triangulated,
    damage: triangle ? triangulated : plain,
    kills: (triangle ? triangulated : plain) >= target.hp,
    inRange: manhattan(attacker, target) <= effectiveRange(state, attacker),
  };
}

// --- Movement ---------------------------------------------------------------

// Dijkstra over terrain costs. Units block their tile; posts do not (a post is
// a tripod you can stand beside, and stepping onto its tile is allowed).
export function reachableTiles(state, unit) {
  const dist = new Map();
  const prev = new Map();
  const start = key(unit.x, unit.y);
  dist.set(start, 0);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      if (!t.passable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.id !== unit.id) continue;
      const cost = cur.cost + t.moveCost;
      if (cost > unit.movePts) continue;
      const k = key(nx, ny);
      if (dist.has(k) && dist.get(k) <= cost) continue;
      dist.set(k, cost);
      prev.set(k, key(cur.x, cur.y));
      queue.push({ x: nx, y: ny, cost });
    }
  }
  dist.delete(start);
  return { dist, prev };
}

// Tiles where `unit` may plant (or move) a survey post: within 2 tiles,
// passable, empty of units and posts. The Surveyor reaches 3.
export function postTiles(state, unit) {
  const reach = unit.type === 'surveyor' ? 3 : 2;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - unit.x) + Math.abs(y - unit.y) > reach) continue;
      if (x === unit.x && y === unit.y) continue;
      if (!terrainAt(state, x, y).passable) continue;
      if (unitAt(state, x, y) || postAt(state, x, y)) continue;
      tiles.push({ x, y });
    }
  }
  return tiles;
}

// --- Actions ----------------------------------------------------------------

export function moveUnit(state, unit, x, y) {
  unit.x = x;
  unit.y = y;
  unit.moved = true;
  const t = state.terrain[y][x];
  if (unit.side === 'ally' && t === 'R') {
    state.captured = true;
    pushLog(state, unit.name + ' seized the enemy relay!');
    finishMission(state, true);
    return 'captured';
  }
  return 'moved';
}

export function plantPost(state, unit, x, y) {
  let movedOldest = false;
  if (state.posts.length >= MAX_POSTS) {
    state.posts.shift(); // the oldest post is packed up and replanted
    movedOldest = true;
  }
  state.posts.push({ x, y });
  unit.acted = true;
  pushLog(state, unit.name + (movedOldest ? ' moved a survey post to ' : ' planted a survey post at ') + '(' + x + ',' + y + ').');
  return movedOldest;
}

// Resolve one attack. Returns a report the UI animates and logs.
export function attack(state, attacker, target, now) {
  const f = forecast(state, attacker, target);
  target.hp -= f.damage;
  attacker.acted = true;
  const report = {
    attacker,
    target,
    damage: f.damage,
    triangulated: f.isTriangulated,
    triangle: f.triangle,
    killed: target.hp <= 0,
  };
  if (f.isTriangulated) {
    state.lastTriangle = { points: f.triangle, targetId: target.id, at: now || 0 };
    if (attacker.side === 'ally') state.triHits++;
  }
  state.lastHit = { x: target.x, y: target.y, amount: f.damage, triangulated: f.isTriangulated, at: now || 0 };
  pushLog(
    state,
    attacker.name + ' hit ' + target.name + ' for ' + f.damage +
      (f.isTriangulated ? ' — TRIANGULATED ×' + TRIANGLE_MULTIPLIER + '!' : '.') +
      (report.killed ? ' ' + target.name + ' is down.' : ' (' + Math.max(0, target.hp) + ' HP left)'),
  );
  if (report.killed) {
    target.alive = false;
    target.hp = 0;
    if (attacker.side === 'ally') {
      state.kills++;
      if (f.isTriangulated) state.triKills++;
      state.score += 100 + (f.isTriangulated ? 150 : 0);
    }
  }
  checkEnd(state);
  return report;
}

export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return state.phase;
  if (enemies(state).length === 0) finishMission(state, true);
  else if (allies(state).length === 0) finishMission(state, false);
  return state.phase;
}

export function finishMission(state, won) {
  if (state.phase === 'won' || state.phase === 'lost') return;
  state.phase = won ? 'won' : 'lost';
  if (won) {
    const hpLeft = allies(state).reduce((s, u) => s + u.hp, 0);
    const speedBonus = Math.max(0, (state.mission.par + 3 - state.turn) * 40);
    const captureBonus = state.captured ? 200 : 0;
    state.missionBonus = hpLeft * 5 + speedBonus + captureBonus;
    state.score += state.missionBonus;
    pushLog(state, 'Mission complete. Bonus +' + state.missionBonus + '.');
  } else {
    pushLog(state, 'The survey party has fallen.');
  }
}

export function endPlayerTurn(state) {
  if (state.phase !== 'player') return;
  state.phase = 'enemy';
  for (const u of enemies(state)) {
    u.moved = false;
    u.acted = false;
  }
  pushLog(state, '— Enemy turn ' + state.turn + ' —');
}

export function startPlayerTurn(state) {
  state.turn++;
  state.phase = 'player';
  for (const u of allies(state)) {
    u.moved = false;
    u.acted = false;
  }
  pushLog(state, '— Turn ' + state.turn + ': your move —');
}

// --- Enemy AI ---------------------------------------------------------------
// Each enemy: pick the ally it can hurt most (prefer a kill, then the weakest),
// walk toward a tile it can shoot from, then shoot. Wraiths keep their range;
// melee types close in. Enemies never triangulate — geometry is your edge —
// but forest cover protects your units from them too.

function bestEnemyDestination(state, enemy, target) {
  const { dist } = reachableTiles(state, enemy);
  const range = enemy.range;
  let best = { x: enemy.x, y: enemy.y, score: -Infinity };
  const candidates = [{ x: enemy.x, y: enemy.y }];
  for (const k of dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    candidates.push({ x, y });
  }
  for (const c of candidates) {
    const d = Math.abs(c.x - target.x) + Math.abs(c.y - target.y);
    const canHit = d <= range + terrainAt(state, c.x, c.y).rangeBonus;
    let score = -d * 10;
    if (canHit) score += 1000;
    if (enemy.type === 'wraith' && d < 2) score -= 60; // keep some distance
    if (state.terrain[c.y][c.x] === 'f') score += 15; // prefer cover
    if (state.terrain[c.y][c.x] === '^') score += 8;
    if (score > best.score) best = { x: c.x, y: c.y, score };
  }
  return best;
}

export function enemyAct(state, enemy, now) {
  if (!enemy.alive || state.phase !== 'enemy') return null;
  const targets = allies(state);
  if (!targets.length) return null;
  // Prefer a target already in range and killable; else the nearest, weakest first.
  const ranked = targets.slice().sort((a, b) => {
    const da = manhattan(enemy, a);
    const db = manhattan(enemy, b);
    const killA = da <= effectiveRange(state, enemy) && enemy.dmg >= a.hp ? 0 : 1;
    const killB = db <= effectiveRange(state, enemy) && enemy.dmg >= b.hp ? 0 : 1;
    return killA - killB || da - db || a.hp - b.hp;
  });
  const target = ranked[0];
  const dest = bestEnemyDestination(state, enemy, target);
  const from = { x: enemy.x, y: enemy.y };
  if (dest.x !== enemy.x || dest.y !== enemy.y) {
    enemy.x = dest.x;
    enemy.y = dest.y;
    enemy.moved = true;
  }
  let report = null;
  if (manhattan(enemy, target) <= effectiveRange(state, enemy)) {
    report = attack(state, enemy, target, now);
  } else {
    enemy.acted = true;
    pushLog(state, enemy.name + ' advances toward ' + target.name + '.');
  }
  return { enemy, from, to: { x: enemy.x, y: enemy.y }, target, report };
}

// Run a whole enemy phase at once (used by tests; the UI steps it with delays).
export function runEnemyPhase(state, now) {
  const order = initiative(state).filter((u) => u.side === 'enemy');
  const reports = [];
  for (const enemy of order) {
    if (state.phase !== 'enemy') break;
    const r = enemyAct(state, enemy, now);
    if (r) reports.push(r);
  }
  if (state.phase === 'enemy') startPlayerTurn(state);
  return reports;
}

export function allAlliesDone(state) {
  return allies(state).every((u) => u.acted);
}

export function scoreBreakdown(state) {
  return {
    score: state.score,
    kills: state.kills,
    triKills: state.triKills,
    triHits: state.triHits,
    turns: state.turn,
    par: state.mission.par,
    captured: state.captured,
    bonus: state.missionBonus || 0,
  };
}
