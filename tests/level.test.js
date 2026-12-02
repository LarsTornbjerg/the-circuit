// Checks the design of level 1's swap overviews, second overview and layer 3
// (milestone 11): the move counts in the comments in js/levels.js, the
// twists (a tile that must be re-solved into its harder shape), and that
// layer 3 needs a swap overview to swap places with overview-1.
// Run from the project folder: node tests/level.test.js  (about 30 s)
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

const fresh = () => C.loadLevel(LEVELS[0]);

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
// (p and t take minutes to search, so only their debug solutions are checked,
// in tests/debug.test.js.)
const EXPECTED = {
  h: [{ 'right+left': 1, 'bottom+left': 3 }, 4],
  i: [{ 'top+left': 2 }, 3],
  j: [{ 'right+bottom': 3 }, 4],
  k: [{ 'top+bottom': 3 }, 4],
  l: [{ 'right+left': 5 }, 5],
  m: [{ 'top+bottom': 3, 'top+right': 6 }, 6],
  n: [{ 'right+left': 5 }, 5],
  o: [{ 'right+left': 6 }, 6],
  q: [{ 'right+left': 3, 'right+bottom': 4 }, 4],
  r: [{ 'right+left': 3 }, 3],
  s: [{ 'top+bottom': 4 }, 4],
  'overview-2': [{ 'bottom+left': 4 }, 4],
  'overview-3': [{ 'top+right': 5 }, 5],
  'overview-4': [{ 'right+bottom': 3 }, 3],
  top: [{ 'right+left': 5 }, 5],
};
Object.entries(EXPECTED).forEach(([id, [shapes, maxMoves]]) => {
  check(id + ': fewest moves', fewest(id, maxMoves), shapes);
});

// --- The twists ---
// Each new overview has one tile whose easiest shape is a straight. With that
// straight, no arrangement of the overview's pieces can ever connect it, so
// the player has to go back and re-solve the tile into its harder corner.
//   tile    - the twist tile
//   easy    - its moves to the straight
//   overview - the overview it sits in
//   corner  - the shape the overview needs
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
  const backup = C.DEBUG_SOLUTIONS['level-1'][tile];
  C.DEBUG_SOLUTIONS['level-1'][tile] = easy;
  C.debugSolve(level, twist, starts);
  C.DEBUG_SOLUTIONS['level-1'][tile] = backup;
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
  const again = search(twist, { maxMoves: 8 });
  check(tile + ': from the straight it re-solves into ' + corner, corner in again, true);
}
checkTwist('h', [[2, 2, 3, 2]], 'overview-2', 'bottom+left');
checkTwist('m', [[2, 1, 'right'], [3, 1, 'right'], [4, 3, 'left']], 'overview-3', 'top+right');
checkTwist('q', [[2, 0, 3, 2], [2, 1, 4, 2], [2, 3, 0, 4]], 'overview-4', 'right+bottom');

// --- Layer 3 needs a swap with overview-1 ---
const level = fresh();
const top = level.root;
const ov1 = level.tileOf.get(level.puzzles['overview-1']);
check('overview-1 starts at [0, 0], walled in by blocked cells', [ov1.row, ov1.col, C.isBlocked(top, 0, 1), C.isBlocked(top, 1, 0)], [0, 0, true, true]);
C.debugSolve(level, top, C.recordStarts(level)); // completes every overview, then plays layer 3
check('the debug solution connects layer 3', C.getConnections(top).joinedPoints, ['right', 'left']);
check('overview-1 ends on the path at [3, 2]', [ov1.row, ov1.col], [3, 2]);

// Without overview-1, and with nothing able to use the pocket, no arrangement
// of the other pieces connects layer 3. overview-1 can't slide out of the
// pocket, so only a swap with a swap overview can bring it to the path.
const others = top.pieces.filter((p) => p !== ov1);
const notPocket = [];
for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (!C.isBlocked(top, r, c) && r + c > 0) notPocket.push([r, c]);
check('layer 3 can never connect without overview-1', couldEverConnect(top, others, notPocket), false);
check('...but can with it', couldEverConnect(top, top.pieces, notPocket), true);

// The swap overview can only start the swap once it is powered.
const l2 = fresh();
const ov2 = l2.tileOf.get(l2.puzzles['overview-2']);
const firstOverview = l2.tileOf.get(l2.puzzles['overview-1']);
C.debugSolve(l2, l2.puzzles['overview-1'], C.recordStarts(l2));
check('an unvisited swap overview cannot swap with overview-1', C.canSwap(l2.root, ov2, firstOverview), false);
C.debugSolve(l2, l2.puzzles['overview-2'], C.recordStarts(l2));
ov2.visited = true;
check('once connected it can', C.canSwap(l2.root, ov2, firstOverview), true);

finish();
