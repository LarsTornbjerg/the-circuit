// Six Ways (menu button Trophies, set 'six'): three layers made for the six trophies.
// The top is 5x5 with a point on every side and eight tiles; each tile is a 5x5 board holding
// only tiles, 7 or 8 of them, each a 3x3 puzzle. Every puzzle below the top can be solved into two different tiles.
// Run from the project folder: node tests/level-six.test.js (under a minute)
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/flow.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;
const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'six-ways');
const level = C.loadLevel(DATA);
const starts = C.recordStarts(level);
const solutions = C.DEBUG_SOLUTIONS['six-ways'];
const all = [['top', level.root], ...Object.entries(level.puzzles)];
const tiles = (p) => p.pieces.filter((x) => x.puzzle);
const leaves = all.filter(([, p]) => !tiles(p).length);
const overviews = all.filter(([id, p]) => tiles(p).length && id !== 'top');

check('three layers', level.layers, 3);
check('67 puzzles: the top, 8 overviews and 58 small puzzles', [all.length, overviews.length, leaves.length], [67, 8, 58]);
check('the top is 5x5 with a point on every side, all blue', [level.root.size, level.root.points.length, Object.values(level.root.pointTypes)], [5, 4, ['slide', 'slide', 'slide', 'slide']]);
check('the top earns trophies', level.root.goal, true);
check('the top has 8 tiles and no plain pieces', [tiles(level.root).length, level.root.pieces.length], [8, 8]);
check('every overview is 5x5, with 7 or 8 tiles and no plain pieces',
  overviews.every(([, p]) => p.size === 5 && p.pieces.every((x) => x.puzzle) && (p.pieces.length === 7 || p.pieces.length === 8)), true);
check('every small puzzle is 3x3', leaves.every(([, p]) => p.size === 3), true);
check('straights and corners only', all.every(([, p]) => p.pieces.every((x) => x.puzzle || C.SHAPES[x.shape].length === 2)), true);
// Colour locks: only on the top. Junction, Lower Road, Trade Winds and Whirl are open and are the
// only boards that count; each mixed board needs the colours it uses.
const unlocks = Object.fromEntries(tiles(level.root).filter((x) => x.unlock).map((x) => [x.tileId, x.unlock]));
check('the colour locks on the top', unlocks, {
  'amber-yard': ['slide', 'swap'], turntable: ['slide', 'rotate'], gearworks: ['rotate', 'swap'], spectrum: ['slide', 'swap', 'rotate'],
});
check('only the four mixed boards do not count towards a lock', tiles(level.root).filter((x) => !x.counts).map((x) => x.tileId).sort(), ['amber-yard', 'gearworks', 'spectrum', 'turntable']);
check('no locks below the top', all.filter(([id]) => id !== 'top').every(([, p]) => p.pieces.every((x) => !x.lock)), true);
check('the game starts in a tile that is open', C.isLocked(level.tileOf.get(level.parentOf.get(level.first))), false);

// Three boards are one type all the way down: every piece and every point inside them.
[['junction', 'slide'], ['trade-winds', 'swap'], ['whirl', 'rotate']].forEach(([id, type]) => {
  const odd = [level.puzzles[id], ...tiles(level.puzzles[id]).map((t) => t.puzzle)].filter((p) =>
    p.pieces.some((x) => !x.puzzle && x.type !== type) || Object.values(p.pointTypes).some((t) => t !== type));
  check(id + ' and everything in it is ' + type + ' only', odd.map((p) => p.name), []);
});

// The tile a puzzle makes: what it joins, and in which colour, e.g. 'top+left slide'.
const made = (puzzle) => C.getConnections(puzzle).valid.map((n) => n.points.join('+') + ' ' + n.type).join(', ');

// Both stored ways of every puzzle below the top work and give different tiles.
const bad = [];
all.filter(([id]) => id !== 'top').forEach(([id, puzzle]) => {
  const second = Object.keys(solutions).find((k) => k.startsWith(id + '@'));
  if (!second) { bad.push(id + ': one solution only'); return; }
  try {
    const ways = [undefined, second.split('@')[1]].map((key) => {
      C.debugSolve(level, puzzle, starts, key);
      return made(puzzle);
    });
    if (ways[0] === ways[1] || !ways[0] || ways.join().includes(', ')) bad.push(id + ': ' + ways.join(' / '));
    if (!ways[1].startsWith(second.split('@')[1] + ' ')) bad.push(id + ': ' + second + ' gives ' + ways[1]);
  } catch (e) {
    bad.push(e.message);
  }
});
check('every puzzle below the top can be solved into two different tiles', bad, []);

// All six trophies, each made by its own stored solution.
const earned = new Set();
const trophyErrors = [];
Object.keys(solutions).filter((k) => k === 'top' || k.startsWith('top@')).forEach((key) => {
  try {
    C.debugSolve(level, level.root, starts, key.split('@')[1]);
  } catch (e) {
    trophyErrors.push(e.message);
  }
  C.newTrophies(earned, C.getConnections(level.root).valid).forEach((shape) => earned.add(shape));
});
check('the stored solutions of the top earn all six trophies', [trophyErrors, earned.size], [[], 6]);

// Nothing is connected at the start, however each tile inside happens to be solved.
const startsConnected = [];
all.forEach(([id]) => {
  // A fresh copy each time, so the puzzle's own pieces are in their start places.
  const fresh = C.loadLevel(DATA);
  const freshStarts = C.recordStarts(fresh);
  const puzzle = id === 'top' ? fresh.root : fresh.puzzles[id];
  const inside = tiles(puzzle);
  const keys = inside.map((tile) => Object.keys(solutions).find((k) => k.startsWith(tile.tileId + '@')).split('@')[1]);
  // Every mix of the two ways for every tile (at most 8 tiles: 256 mixes).
  const ways = inside.map((tile, i) => [undefined, keys[i]].map((key) => {
    C.debugSolve(fresh, tile.puzzle, freshStarts, key);
    tile.visited = true;
    return C.getConnections(tile.puzzle).valid.map((n) => n.points);
  }));
  const real = C.wiringOf;
  for (let mix = 0; mix < 2 ** inside.length; mix++) {
    C.wiringOf = (piece) => (inside.includes(piece) ? ways[inside.indexOf(piece)][(mix >> inside.indexOf(piece)) & 1] : real(piece));
    if (C.getConnections(puzzle).solved) { startsConnected.push(id); break; }
  }
  C.wiringOf = real;
});
check('no puzzle starts connected', startsConnected, []);

// The small puzzles, searched completely: exactly two tiles are possible.
const wrong = [];
const plain = C.loadLevel(DATA);
Object.entries(plain.puzzles).filter(([, p]) => !tiles(p).length).forEach(([id, puzzle]) => {
  const found = search(puzzle, { maxMoves: 30 });
  const shapes = Object.keys(found).filter((k) => k !== 'nothing joined');
  if (shapes.length !== 2) wrong.push(id + ': ' + shapes.join(' / '));
});
check('each small puzzle has exactly two possible tiles', wrong, []);

// Play the locks through with the real rules: solve a tile, update the locks, see what is still shut.
const world = C.loadLevel(DATA);
const worldStarts = C.recordStarts(world);
const tileOf = (id) => world.root.pieces.find((x) => x.tileId === id);
const lockedNow = () => world.root.pieces.filter((x) => C.isLocked(x)).map((x) => x.tileId).sort();
const solveTile = (id) => {
  const tile = tileOf(id);
  if (C.isLocked(tile)) throw new Error(id + ' is still locked');
  C.debugSolve(world, tile.puzzle, worldStarts);
  tile.visited = true;
  C.updateLocks(world.root);
};
check('the kinds of the four boards that count', ['junction', 'lower-road', 'trade-winds', 'whirl'].map((id) => C.tileKind(tileOf(id))), ['slide', 'slide', 'swap', 'rotate']);
check('at the start the four mixed boards are locked', lockedNow(), ['amber-yard', 'gearworks', 'spectrum', 'turntable']);
solveTile('junction'); // blue
check('a blue board alone opens nothing', lockedNow(), ['amber-yard', 'gearworks', 'spectrum', 'turntable']);
solveTile('trade-winds'); // amber
check('blue and amber open Amber Yard', lockedNow(), ['gearworks', 'spectrum', 'turntable']);
solveTile('whirl'); // green
check('green opens Turntable (blue + green), Gearworks (green + amber) and Spectrum (all three)', lockedNow(), []);
['amber-yard', 'lower-road', 'turntable', 'gearworks'].forEach(solveTile);
solveTile('spectrum');
check('every board can be solved in the end', world.root.pieces.filter((x) => x.solvedOnce).length, 8);

finish();
