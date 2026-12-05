// Checks the design of the redesigned Mini level "mini-basics" (2026-12-04):
// sliding only up to layer 3, three 3x3 layers, then a 5x5 layer 4 that
// introduces the swap tile `swap-3`, whose inside (so-1, so-2, s1-s5) swaps
// all the way down. Fewest moves per puzzle, the shape-changing twists (b, x1,
// h, and the swap twist s3), that layer 3 needs mini-2 as a corner and that
// layer 4 needs the swap tile solved from layer 1 up. Run from the project folder: node tests/level-basics.test.js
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
  check('layers 1-3 are 3x3 (except the 5x5 slide tile blockade)', all.filter((p) => level.layerOf.get(p) < 4 && p !== level.puzzles.blockade).every((p) => p.size === 3), true);
  check('layer 4 is 5x5', level.root.size, 5);
  // The swap branch inside `swap-3` has only swap points.
  const isSwapBranch = (p) => Object.values(p.pointTypes).length > 0 && Object.values(p.pointTypes).every((t) => t === 'swap');
  const perLayer = [1, 2, 3, 4].map((n) => all.filter((p) => level.layerOf.get(p) === n).length);
  // Two Ways (the swap tile `two-ways`) sits right under the top, so its x1-x3 count as layer 2.
  check('17 layer-1 puzzles, 10 layer-2 puzzles (7 overviews, x1-x3), 4 layer-3 puzzles (layer-3, blockade, two-ways, swap-3), 1 layer 4', perLayer, [17, 10, 4, 1]);
  // The swap branch: every puzzle in it swaps, as deep as the slide branch.
  const swapIds = ['s1', 's2', 's3', 's4', 's5', 'so-1', 'so-2', 'swap-3', 'x1', 'x2', 'x3', 'two-ways'];
  check('the swap branch is all swap points and swap pieces', swapIds.every((id) => isSwapBranch(level.puzzles[id]) && level.puzzles[id].pieces.every((x) => x.puzzle || x.type === 'swap')), true);
  check('the swap tower is as deep as the slide branch (layers 1, 2, 3)', [level.layerOf.get(level.puzzles.s1), level.layerOf.get(level.puzzles['so-1']), level.layerOf.get(level.puzzles['swap-3'])], [1, 2, 3]);
  check('the swap branch uses only straights and corners', swapIds.every((id) => level.puzzles[id].pieces.every((x) => x.puzzle || /^(straight|corner)/.test(x.shape))), true);
  // Up to layer 3 nothing swaps or turns: every point and piece slides.
  // (the swap branch inside `swap-3` is all swap points, so it is left out here)
  const below4 = all.filter((p) => level.layerOf.get(p) < 4 && !isSwapBranch(p));
  check('layers 1-3 have only slide points', below4.every((p) => Object.values(p.pointTypes).every((t) => t === 'slide')), true);
  check('layers 1-3 have only slide pieces', below4.every((p) => p.pieces.every((x) => x.puzzle || x.type === 'slide')), true);
  check('layers 1-3 use only straights and corners', below4.every((p) => p.pieces.every((x) => x.puzzle || /^(straight|corner)/.test(x.shape))), true);
  const swapPieces = level.root.pieces.filter((p) => !p.puzzle && p.type === 'swap').length;
  check('layer 4 has no plain swap piece, only the swap tiles swap-3 and two-ways', [swapPieces, level.root.pieces.filter((p) => p.tileId === 'swap-3' || p.tileId === 'two-ways').length], [0, 2]);
  check('layer 3 (Mini Level 1) has only sliding tiles, so mini-2 is a slide tile again', [level.puzzles['mini-2'], level.puzzles['layer-3']].every((p) => Object.values(p.pointTypes).every((t) => t === 'slide')), true);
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
  g: { 'top+bottom': 3 },
  h: { 'right+left': 2, 'top+bottom': 4 },
  'mini-1': { 'right+left': 2 },
  'mini-2': { 'top+left': 1 },
  d: { 'right+left': 2 },
  e: { 'right+left': 2, 'top+left': 4 },
  f: { 'right+left': 3 },
  // Two Ways, the swap tile on the top: x1-x3 are completed as straights first (the debug solutions).
  // Blockade and its nested sliding levels (all walled in).
  blockade: { 'right+left': 7 },
  k1: { 'top+left': 3 },
  k2: { 'bottom+left': 4 },
  a1: { 'top+left': 3 },
  a2: { 'top+left': 3 },
  a3: { 'right+left': 4 },
  a4: { 'top+bottom': 4 },
  'two-ways': { 'right+left': 1, 'top+left': 3, 'top+right': 4 },
  x1: { 'right+left': 1, 'top+left': 2, 'bottom+left': 2, 'top+right': 3, 'right+bottom': 4 },
  x2: { 'top+left': 3 },
  x3: { 'right+left': 3 },
  'mini-3': { 'top+bottom': 2 },
  'layer-3': { 'top+left': 3 },
  top: { 'top+left': 2 },
  // The swap branch (all swaps, bendy routes; redesigned 2026-12-05). s3 is the twist: left + right is its easy shape.
  s1: { 'top+right': 2 },
  s2: { 'top+right': 3 },
  s3: { 'right+left': 1, 'right+bottom': 2, 'top+right': 2, 'bottom+left': 3, 'top+left': 4 },
  s4: { 'right+bottom': 3 },
  s5: { 'right+left': 3 },
  'so-1': { 'top+right': 2 },
  'so-2': { 'right+left': 1, 'bottom+left': 3, 'right+bottom': 3 },
  'swap-3': { 'top+bottom': 3 },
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
// The swap twist: s3 solved the easy way (left + right, 1 swap) can't make so-2 a right + bottom corner.
checkTwist('s3', [[1, 1, 0, 0]], 'so-2', 'right+bottom');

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
  const withSwap = search(level.root, { maxMoves: 4 });
  check('layer 4 connects with the swap', 'top+left' in withSwap, true);
  const noSwap = search(level.root, { maxMoves: 10, allowSwap: () => false });
  check('layer 4 never connects (10 moves) without a swap', 'top+left' in noSwap, false);
}

// --- Blockade: a slide tile with nested sliding levels, and lots of walls ---
{
  const level = fresh();
  const b = level.puzzles.blockade;
  const ids = ['blockade', 'k1', 'k2', 'a1', 'a2', 'a3', 'a4'];
  const tilesOf = (p) => p.pieces.filter((x) => x.puzzle).map((x) => x.tileId).sort();
  check('blockade holds the overviews k1 and k2, which hold a1, a2 and a3, a4 (three layers)',
    [tilesOf(b), tilesOf(level.puzzles.k1), tilesOf(level.puzzles.k2), level.layerOf.get(b), level.layerOf.get(level.puzzles.k1), level.layerOf.get(level.puzzles.a1)],
    [['k1', 'k2'], ['a1', 'a2'], ['a3', 'a4'], 3, 2, 1]);
  check('everything in blockade slides: slide points and slide pieces only', ids.every((id) => {
    const p = level.puzzles[id];
    return Object.values(p.pointTypes).every((t) => t === 'slide') && p.pieces.every((x) => x.puzzle || (x.type === 'slide' && /^(straight|corner)/.test(x.shape)));
  }), true);
  check('blockade is 5x5 with 12 blocked cells, every overview and sub-puzzle is 3x3 with 3', ids.map((id) => [level.puzzles[id].size, level.puzzles[id].blocked.size]), [[5, 12], [3, 3], [3, 3], [3, 3], [3, 3], [3, 3], [3, 3]]);
  check('blockade joins only left and right', b.points.slice().sort(), ['left', 'right']);
  check('blockade needs a bend: its plain straights alone can never cross row 2', couldEverConnect(b, b.pieces.filter((p) => !p.puzzle && p.shape.startsWith('straight')), [[2, 0], [2, 1], [2, 3], [2, 4]]), false);
  // k1 and k2 only slide once solved, so blockade needs the player down in them.
  check('blockade never connects while k1 and k2 are unsolved (7 moves)', 'right+left' in search(b, { maxMoves: 7 }), false);
}

// --- The swap tile needs the player all the way down ---
{
  // swap-3 with so-1 and so-2 left unsolved: they can't swap, so it never connects.
  const level = fresh();
  const swap3 = level.puzzles['swap-3'];
  check('swap-3 never connects while its tiles are unsolved (8 moves)', 'top+bottom' in search(swap3, { maxMoves: 8 }), false);
  // so-2 with s3, s4, s5 unsolved can't connect either.
  check('so-2 never connects while its tiles are unsolved (8 moves)', 'top+bottom' in search(level.puzzles['so-2'], { maxMoves: 8 }), false);
  // The top layer with one of the swap tiles unsolved can't swap it, so it never connects.
  ['swap-3', 'two-ways', 'blockade'].forEach((unsolved) => {
    const lv = fresh();
    const st = C.recordStarts(lv);
    lv.root.pieces.forEach((p) => {
      if (!p.puzzle || p.tileId === unsolved) return;
      C.debugSolve(lv, p.puzzle, st);
      p.visited = true;
    });
    check('layer 4 never connects while ' + unsolved + ' is unsolved (6 moves)', 'top+left' in search(lv.root, { maxMoves: 6 }), false);
  });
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
