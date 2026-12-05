// Checks the design of the redesigned Mini level "mini-basics" (2026-12-04):
// sliding only up to layer 3, three 3x3 layers, then a 5x5 layer 4 that
// introduces the swap piece. Fewest moves per puzzle, the shape-changing
// twists (b, e, h), that layer 3 needs mini-2 as a corner and that layer 4
// needs the swap. Run from the project folder: node tests/level-basics.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search, couldEverConnect } = require('./search');
const C = window.Circuit;
const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'mini-basics');
const fresh = () => C.loadLevel(DATA);

// --- Shape of the level ---
check('mini-basics is the 3x3 menu level (the first one in its set)', LEVELS.find((l) => l.set === '3x3').id, 'mini-basics');
{
  const level = fresh();
  const all = [level.root, ...Object.values(level.puzzles)];
  check('4 layers', level.layers, 4);
  check('layers 1-3 are 3x3', all.filter((p) => level.layerOf.get(p) < 4).every((p) => p.size === 3), true);
  check('layer 4 is 5x5', level.root.size, 5);
  const perLayer = [1, 2, 3, 4].map((n) => all.filter((p) => level.layerOf.get(p) === n).length);
  check('8 sub-puzzles, 3 overviews, 1 layer 3, 1 layer 4', perLayer, [8, 3, 1, 1]);
  // Up to layer 3 nothing swaps or turns: every point and piece slides.
  const below4 = all.filter((p) => level.layerOf.get(p) < 4);
  check('layers 1-3 have only slide points', below4.every((p) => Object.values(p.pointTypes).every((t) => t === 'slide')), true);
  check('layers 1-3 have only slide pieces', below4.every((p) => p.pieces.every((x) => x.puzzle || x.type === 'slide')), true);
  check('layers 1-3 use only straights and corners', below4.every((p) => p.pieces.every((x) => x.puzzle || /^(straight|corner)/.test(x.shape))), true);
  const swaps = level.root.pieces.filter((p) => !p.puzzle && p.type === 'swap').length;
  check('layer 4 has exactly one swap piece', swaps, 1);
  check('the game opens on a', level.first, level.puzzles.a);
}

// Fewest moves to each shape, from a fresh copy (tiles first completed with their debug solutions).
function fewest(id, maxMoves) {
  const level = fresh();
  const puzzle = id === 'top' ? level.root : level.puzzles[id];
  const starts = C.recordStarts(level);
  puzzle.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(level, p.puzzle, starts);
    p.visited = true;
  });
  const result = {};
  Object.entries(search(puzzle, { maxMoves })).forEach(([shape, r]) => { if (r.moves) result[shape] = r.moves; });
  return result;
}
const EXPECTED = {
  a: { 'right+left': 2, 'bottom+left': 3 },
  b: { 'top+bottom': 2, 'right+left': 4 },
  c: { 'right+left': 3 },
  d: { 'right+left': 2 },
  e: { 'right+left': 2, 'top+left': 4 },
  f: { 'right+left': 3 },
  g: { 'top+bottom': 3 },
  h: { 'right+left': 2, 'top+bottom': 4 },
  'mini-1': { 'right+left': 2 },
  'mini-2': { 'top+left': 1 },
  'mini-3': { 'top+bottom': 2 },
  'layer-3': { 'top+left': 3 },
  top: { 'top+left': 2 },
};
Object.entries(EXPECTED).forEach(([id, shapes]) => {
  check(id + ': fewest moves', fewest(id, Math.max(...Object.values(shapes)) + 1), shapes);
});

// Completes every tile inside a puzzle with its debug solution.
function completeTiles(level, puzzle, starts) {
  starts = starts || C.recordStarts(level);
  puzzle.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(level, p.puzzle, starts);
    p.visited = true;
  });
}

// --- The twists: with the easy shape, the overview can never connect ---
//   tile / easy / overview / shape: the tile, its easy-shape debug moves, the
//   overview it sits in and the shape that overview must reach
function checkTwist(tile, easy, overview, shape) {
  const level = fresh();
  const starts = C.recordStarts(level); // before anything moves
  completeTiles(level, level.puzzles[overview], starts);
  const backup = C.DEBUG_SOLUTIONS['mini-basics'][tile];
  C.DEBUG_SOLUTIONS['mini-basics'][tile] = easy;
  C.debugSolve(level, level.puzzles[tile], starts);
  C.DEBUG_SOLUTIONS['mini-basics'][tile] = backup;
  check(tile + ': its easy shape is a straight', C.getConnections(level.puzzles[tile]).joinedPoints.length, 2);
  const ov = level.puzzles[overview];
  check(overview + ': ' + shape + ' is out of reach while ' + tile + ' is the easy shape', shape in search(ov, { maxMoves: 12 }), false);
  check(tile + ': from the easy shape it re-solves to the right one', Object.keys(search(level.puzzles[tile], { maxMoves: 6 })).length >= 3, true);
}
checkTwist('b', [[0, 1, 'left'], [0, 2, 'left']], 'mini-1', 'right+left');
checkTwist('e', [[2, 1, 'up'], [2, 2, 'up']], 'mini-2', 'top+left');
checkTwist('h', [[0, 2, 'down'], [2, 1, 'up']], 'mini-3', 'top+bottom');

// --- mini-2 comes in two shapes, so layer 3 can't use it as a straight ---
{
  const level = fresh();
  const starts = C.recordStarts(level);
  completeTiles(level, level.puzzles['layer-3'], starts);
  const l3 = level.puzzles['layer-3'];
  const ov2 = level.puzzles['mini-2'];
  // Solve mini-2 as a straight instead: e's easy shape.
  const backup = C.DEBUG_SOLUTIONS['mini-basics'].e;
  C.DEBUG_SOLUTIONS['mini-basics'].e = [[2, 1, 'up'], [2, 2, 'up']];
  C.debugSolve(level, level.puzzles.e, starts);
  C.DEBUG_SOLUTIONS['mini-basics'].e = backup;
  check('mini-2 with e as a straight joins left + right', C.getConnections(ov2).joinedPoints.slice().sort(), ['left', 'right']);
  check('layer 3 can never connect with mini-2 straight', 'top+left' in search(l3, { maxMoves: 14 }), false);
}

// --- Layer 4 needs the swap ---
{
  const level = fresh();
  completeTiles(level, level.root);
  const withSwap = search(level.root, { maxMoves: 6 });
  check('layer 4 connects with the swap', 'top+left' in withSwap, true);
  const noSwap = search(level.root, { maxMoves: 10, allowSwap: () => false });
  check('layer 4 never connects (10 moves) without a swap', 'top+left' in noSwap, false);
}

// --- Pressing C solves the whole level ---
{
  const level = fresh();
  const starts = C.recordStarts(level);
  let error = '';
  try { C.debugSolve(level, level.root, starts); } catch (e) { error = e.message; }
  check('C solves the whole level', [error, C.getConnections(level.root).solved], ['', true]);
}

finish();
