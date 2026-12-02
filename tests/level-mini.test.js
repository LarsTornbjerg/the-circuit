// Checks the design of the 3x3 level set (milestone 13, level "mini-1"):
// every grid is 3x3, the fewest moves in the comments in js/levels.js, the
// twist tiles (a, f, i, l), and that layer 3 needs a swap with mini-1.
// Run from the project folder: node tests/level-mini.test.js  (a few seconds)
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search, couldEverConnect } = require('./search');
const C = window.Circuit;

const { check, finish } = require('./check');

// A swap overview: every one of its points is a swap point, so its tile swaps once connected.
const isSwapPuzzle = (puzzle) => Object.values(puzzle.pointTypes).every((t) => t === 'swap');

const DATA = LEVELS.find((l) => l.id === 'mini-1');
const fresh = () => C.loadLevel(DATA);

// --- It is the 3x3 set, and every grid in it is 3x3 ---
check('mini-1 is in the 3x3 level set', DATA.set, '3x3');
{
  const level = fresh();
  const all = [level.root, ...Object.values(level.puzzles)];
  check('mini-1 has 3 layers, like level 1', level.layers, 3);
  check('every puzzle in mini-1 is 3x3 (' + all.length + ' puzzles)', all.every((p) => p.size === 3), true);
  check('mini-1 has 4 overviews and 14 sub-puzzles',
    [all.filter((p) => level.layerOf.get(p) === 2).length, all.filter((p) => level.layerOf.get(p) === 1).length], [4, 14]);
  const swaps = ['mini-2', 'mini-4'].map((id) => isSwapPuzzle(level.puzzles[id]));
  check('mini-2 and mini-4 are swap overviews', swaps, [true, true]);
}

// Fewest moves to each shape, from a fresh copy of the puzzle.
//   for puzzles with tiles, every tile is first completed with its debug solution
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

// --- Fewest moves, as the comments in js/levels.js say ---
const EXPECTED = {
  a: { 'right+left': 2, 'bottom+left': 3 },
  b: { 'top+right': 2 },
  c: { 'right+left': 3 },
  d: { 'top+left': 4 },
  e: { 'right+bottom': 5 },
  f: { 'right+left': 1, 'bottom+left': 2 },
  g: { 'top+left': 2 },
  h: { 'right+bottom': 3 },
  i: { 'top+bottom': 2, 'top+right': 4 },
  j: { 'top+bottom': 3 },
  k: { 'right+left': 4 },
  l: { 'right+left': 1, 'right+bottom': 2 },
  m: { 'right+left': 3 },
  n: { 'top+bottom': 4 },
  'mini-1': { 'right+left': 3 },
  'mini-2': { 'bottom+left': 3 },
  'mini-3': { 'top+right': 4 },
  'mini-4': { 'right+bottom': 3 },
  top: { 'right+left': 5 },
};
Object.entries(EXPECTED).forEach(([id, shapes]) => {
  // One more move than the hardest shape, to show nothing else turns up.
  check(id + ': fewest moves', fewest(id, Math.max(...Object.values(shapes)) + 1), shapes);
});

// --- The twists ---
// Each overview has one tile whose easiest shape is a straight. With that
// straight, no arrangement of the overview's pieces can ever connect it, so
// the player has to go back and re-solve the tile into its corner.
//   tile     - the twist tile
//   easy     - its moves to the straight
//   overview - the overview it sits in
//   corner   - the shape the overview needs
function checkTwist(tile, easy, overview, corner) {
  const level = fresh();
  const starts = C.recordStarts(level);
  const ov = level.puzzles[overview];
  ov.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(level, p.puzzle, starts);
    p.visited = true;
  });
  // Put the twist tile back and solve it the easy way.
  const twist = level.puzzles[tile];
  const backup = C.DEBUG_SOLUTIONS['mini-1'][tile];
  C.DEBUG_SOLUTIONS['mini-1'][tile] = easy;
  C.debugSolve(level, twist, starts);
  C.DEBUG_SOLUTIONS['mini-1'][tile] = backup;
  check(tile + ': its easy shape is a straight', C.getConnections(twist).joinedPoints.length, 2);

  // Where pieces could ever be: anywhere not blocked in a sliding overview,
  // only the occupied cells in a swap overview (swaps never fill an empty cell).
  const cells = [];
  const swaps = isSwapPuzzle(ov);
  for (let r = 0; r < ov.size; r++) {
    for (let c = 0; c < ov.size; c++) {
      if (swaps ? ov.cells[r][c] : !C.isBlocked(ov, r, c)) cells.push([r, c]);
    }
  }
  check(overview + ': can never connect while ' + tile + ' is a straight', couldEverConnect(ov, ov.pieces, cells), false);

  // From the straight, the corner can still be reached.
  check(tile + ': from the straight it re-solves into ' + corner, corner in search(twist, { maxMoves: 6 }), true);
}
checkTwist('a', [[0, 1, 'right'], [0, 2, 'down']], 'mini-1', 'bottom+left');
checkTwist('f', [[1, 1, 2, 1]], 'mini-2', 'bottom+left');
checkTwist('i', [[1, 1, 'right'], [1, 0, 'right']], 'mini-3', 'top+right');
checkTwist('l', [[1, 2, 0, 1]], 'mini-4', 'right+bottom');

// --- Layer 3 needs a swap with mini-1 ---
{
  const level = fresh();
  const top = level.root;
  const ov1 = level.tileOf.get(level.puzzles['mini-1']);
  C.debugSolve(level, top, C.recordStarts(level)); // completes every overview, then plays layer 3
  check('the debug solution connects layer 3', C.getConnections(top).joinedPoints, ['right', 'left']);
  check('mini-1 ends on the path at [0, 1]', [ov1.row, ov1.col], [0, 1]);
}
{
  // At the start mini-1 is walled in: it can't slide anywhere, even with
  // every overview completed (so every tile is powered).
  const start = fresh();
  const starts = C.recordStarts(start);
  start.root.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(start, p.puzzle, starts);
    p.visited = true;
  });
  const ov1Start = start.tileOf.get(start.puzzles['mini-1']);
  check('mini-1 starts at [0, 2] and cannot slide',
    [ov1Start.row, ov1Start.col, ['up', 'down', 'left', 'right'].some((d) => C.canMove(start.root, ov1Start, d))], [0, 2, false]);
  // Searching every position (there are few in a 3x3 grid) without ever
  // swapping mini-1 never connects layer 3.
  const noSwap = search(start.root, { maxMoves: 40, allowSwap: (a, b) => a !== ov1Start && b !== ov1Start });
  check('layer 3 never connects unless mini-1 is swapped', 'right+left' in noSwap, false);
}

// The swap overview can only start the swap once it is powered.
{
  const l2 = fresh();
  const starts = C.recordStarts(l2);
  const ov2 = l2.tileOf.get(l2.puzzles['mini-2']);
  const first = l2.tileOf.get(l2.puzzles['mini-1']);
  C.debugSolve(l2, l2.puzzles['mini-1'], starts); // mini-1 is powered
  check('an unvisited swap overview cannot swap with mini-1', C.canSwap(l2.root, ov2, first), false);
  C.debugSolve(l2, l2.puzzles['mini-2'], starts);
  ov2.visited = true;
  check('once connected it can', C.canSwap(l2.root, ov2, first), true);
}

finish();
