// Triangulation Post — static configuration: board, terrain, unit roster, missions.
// No network, no library. All numbers that balance the game live here.

export const W = 1280;
export const H = 720;
export const COLS = 10;
export const ROWS = 7;
export const TILE = 72;
export const BOARD_X = 24;
export const BOARD_Y = 100;
export const PANEL_X = 768;
export const PANEL_W = 488;
export const MAX_POSTS = 2;
export const TRIANGLE_MULTIPLIER = 3;

// Terrain codes used in mission maps:
//   .  plain      f  forest (cover: -2 damage taken, costs 2 to enter)
//   ^  hill       (+1 attack range for a unit standing on it)
//   ~  water      (impassable)        #  ruin (impassable, blocks nothing else)
//   R  enemy relay (stand on it to capture and win the mission at once)
export const TERRAIN = {
  '.': { name: 'Plain', moveCost: 1, cover: 0, rangeBonus: 0, passable: true },
  f: { name: 'Forest', moveCost: 2, cover: 2, rangeBonus: 0, passable: true },
  '^': { name: 'Hill', moveCost: 2, cover: 0, rangeBonus: 1, passable: true },
  '~': { name: 'Water', moveCost: 99, cover: 0, rangeBonus: 0, passable: false },
  '#': { name: 'Ruin', moveCost: 99, cover: 0, rangeBonus: 0, passable: false },
  R: { name: 'Enemy relay', moveCost: 1, cover: 0, rangeBonus: 0, passable: true },
};

// The four surveyors. A lone shot is deliberately weak: geometry is the weapon.
//   hp    hit points          move  movement points per turn
//   dmg   base damage         range Manhattan attack range
//   speed initiative order    glyph drawn on the token
export const ALLY_TYPES = {
  surveyor: { name: 'Surveyor', hp: 14, move: 4, dmg: 3, range: 3, speed: 9, glyph: 'S', color: '#ffd166', blurb: 'Long sight lines. Plants posts far.' },
  lancer: { name: 'Lancer', hp: 16, move: 5, dmg: 4, range: 2, speed: 7, glyph: 'L', color: '#7ee0a3', blurb: 'Fast flanker. Closes the triangle.' },
  prism: { name: 'Prism', hp: 12, move: 4, dmg: 3, range: 3, speed: 8, glyph: 'P', color: '#8ecbff', blurb: 'Glass cannon behind the lines.' },
  anchor: { name: 'Anchor', hp: 22, move: 3, dmg: 5, range: 1, speed: 4, glyph: 'A', color: '#ffb08a', blurb: 'Slow, tough corner of the triangle.' },
};

export const ENEMY_TYPES = {
  husk: { name: 'Husk', hp: 10, move: 4, dmg: 3, range: 1, speed: 5, glyph: 'h', color: '#c9a7eb', blurb: 'Shambles straight at the nearest surveyor.' },
  stinger: { name: 'Stinger', hp: 9, move: 5, dmg: 3, range: 2, speed: 10, glyph: 's', color: '#ff8fa3', blurb: 'Quick, fragile, strikes from two tiles.' },
  bulwark: { name: 'Bulwark', hp: 18, move: 3, dmg: 4, range: 1, speed: 3, glyph: 'B', color: '#e07a5f', blurb: 'A wall of scrap. Only triangulation cracks it fast.' },
  wraith: { name: 'Wraith', hp: 12, move: 4, dmg: 4, range: 3, speed: 8, glyph: 'w', color: '#b8f1ff', blurb: 'Keeps its distance and shoots.' },
};

// Three missions. `map` rows are COLS wide; spawns are [type, x, y].
export const MISSIONS = [
  {
    name: 'Mission 1 — First Survey',
    brief: 'Two husks and a bulwark hold the ford. Triangulate the bulwark, or slip a unit onto the relay.',
    par: 6,
    map: [
      '..f....f..',
      '..f..~~...',
      '....~~.^..',
      '.^..~~...R',
      '....~~....',
      '..f....f..',
      '.....#....',
    ],
    allies: [
      ['surveyor', 0, 3],
      ['lancer', 1, 1],
      ['prism', 0, 5],
      ['anchor', 1, 3],
    ],
    enemies: [
      ['husk', 7, 1],
      ['bulwark', 7, 3],
      ['husk', 7, 5],
    ],
    posts: [[2, 3]],
  },
  {
    name: 'Mission 2 — Broken Causeway',
    brief: 'Stingers race the causeway while a wraith covers them. Posts make corners where no unit can stand.',
    par: 7,
    map: [
      '.f..#...f.',
      '....#..^..',
      '..f....~~.',
      '.......~~R',
      '..^....~~.',
      '....#.....',
      '.f..#..f..',
    ],
    allies: [
      ['surveyor', 0, 2],
      ['lancer', 1, 3],
      ['prism', 0, 4],
      ['anchor', 1, 5],
    ],
    enemies: [
      ['stinger', 8, 1],
      ['wraith', 9, 3],
      ['stinger', 8, 5],
      ['husk', 6, 3],
    ],
    posts: [[3, 3]],
  },
  {
    name: 'Mission 3 — The Last Meridian',
    brief: 'Everything the waste can field, around one relay. Hold the geometry or fall.',
    par: 8,
    map: [
      '..f.^..f..',
      '.#....#...',
      '..~~..~~..',
      '.^......^R',
      '..~~..~~..',
      '.#..ff..#.',
      '..f....f..',
    ],
    allies: [
      ['surveyor', 0, 1],
      ['lancer', 1, 3],
      ['prism', 0, 5],
      ['anchor', 0, 3],
    ],
    enemies: [
      ['bulwark', 7, 3],
      ['wraith', 9, 1],
      ['stinger', 8, 5],
      ['husk', 6, 1],
      ['husk', 6, 5],
    ],
    posts: [],
  },
];

export const COLORS = {
  bg: '#0b1020',
  panel: '#141b33',
  panelEdge: '#2c3a66',
  ink: '#f4f6ff',
  muted: '#a9b4d8',
  accent: '#ffd166',
  tri: '#ffe45e',
  triGlow: 'rgba(255,228,94,0.85)',
  ally: '#57c7ff',
  enemy: '#ff5d73',
  moveHi: 'rgba(87,199,255,0.38)',
  rangeHi: 'rgba(255,93,115,0.40)',
  postHi: 'rgba(255,209,102,0.45)',
  good: '#7ee0a3',
  bad: '#ff8fa3',
  plainA: '#22304f',
  plainB: '#1d2945',
  forest: '#1e4634',
  hill: '#4a3d2a',
  water: '#173d5e',
  ruin: '#3a3f52',
  relay: '#5e2a3d',
};
