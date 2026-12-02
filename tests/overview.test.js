// Checks the overview layer: tile wiring, tile states and connections through tiles.
// Run from the project folder: node tests/overview.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
const LEVELS = require('./load-levels');
const C = window.Circuit;

const { check, finish } = require('./check');

// Sub-puzzles to put inside tiles.
const LEFT_RIGHT = { // joins left + right
  points: ['left', 'right', 'top'],
  cells: [0, 1, 2, 3, 4].map((col) => ({ at: [2, col], piece: 'straight-h' })),
};
const UNSOLVED = { points: ['left', 'right'], cells: [{ at: [2, 0], piece: 'straight-h' }] };
const TWO_CORNERS = { // top + left, and separately right + bottom
  points: ['top', 'right', 'bottom', 'left'],
  cells: [
    { at: [0, 2], piece: 'straight-v' },
    { at: [1, 2], piece: 'straight-v' },
    { at: [2, 2], piece: 'corner-left-top' },
    { at: [2, 1], piece: 'straight-h' },
    { at: [2, 0], piece: 'straight-h' },
    // right point -> down, left, down -> bottom point
    { at: [2, 4], piece: 'corner-right-bottom' },
    { at: [3, 4], piece: 'corner-left-top' },
    { at: [3, 3], piece: 'straight-h' },
    { at: [3, 2], piece: 'corner-right-bottom' },
    { at: [4, 2], piece: 'straight-v' },
  ],
};

// An overview with tiles in the given cells, every tile already visited.
function overview(points, cells) {
  const puzzle = C.createPuzzle({ points, cells });
  puzzle.pieces.forEach((p) => { if (p.puzzle) p.visited = true; });
  return puzzle;
}

// --- Tile wiring ---
let o = overview(['left', 'right'], [{ at: [2, 0], id: 't', puzzle: LEFT_RIGHT }]);
const t = o.cells[2][0];
check('a tile opens to the points its sub-puzzle joins', C.openingsOf(t), ['right', 'left']);
check('a solved tile is powered', C.tileState(t), 'powered');

t.visited = false;
check('an unvisited tile has no openings', C.openingsOf(t), []);
check('an unvisited tile is unvisited', C.tileState(t), 'unvisited');
check('an unvisited tile cannot move', C.canMove(o, t, 'down'), false);
t.visited = true;
check('a powered tile can move', C.canMove(o, t, 'down'), true);

o = overview(['left'], [{ at: [0, 0], id: 'u', puzzle: UNSOLVED }]);
check('an unsolved tile is unpowered', C.tileState(o.cells[0][0]), 'unpowered');
check('an unpowered tile has no openings', C.openingsOf(o.cells[0][0]), []);
check('an unpowered tile cannot move', C.canMove(o, o.cells[0][0], 'right'), false);

// --- Tiles carry their inner wiring up one layer ---
o = overview(['left', 'right'], [0, 1, 2, 3, 4].map((col) => ({ at: [2, col], id: 'h' + col, puzzle: LEFT_RIGHT })));
check('a row of left-right tiles joins the overview points', C.getConnections(o).joinedPoints, ['right', 'left']);

o = overview(['top', 'right'], [{ at: [0, 0], id: 'x', puzzle: TWO_CORNERS }]);
check('two separate paths give two groups, not a cross',
  C.wiringOf(o.cells[0][0]), [['top', 'left'], ['right', 'bottom']]);

// The overview's top point -> straight down -> into the two-corner tile from the top.
// Its top+left corner turns away, so the current must NOT reach the right point
// through the other corner.
o = overview(['top', 'right'], [
  { at: [0, 2], piece: 'straight-v' },
  { at: [1, 2], piece: 'straight-v' },
  { at: [2, 2], id: 'x', puzzle: TWO_CORNERS },
  { at: [2, 3], piece: 'straight-h' },
  { at: [2, 4], piece: 'straight-h' },
]);
check('current does not jump between separate paths in a tile', C.getConnections(o).solved, false);

// Same overview, but the tile joins top + right in one network: now it connects.
const TOP_RIGHT = {
  points: ['top', 'right'],
  cells: [
    { at: [0, 2], piece: 'straight-v' },
    { at: [1, 2], piece: 'straight-v' },
    { at: [2, 2], piece: 'corner-top-right' },
    { at: [2, 3], piece: 'straight-h' },
    { at: [2, 4], piece: 'straight-h' },
  ],
};
o = overview(['top', 'right'], [
  { at: [0, 2], piece: 'straight-v' },
  { at: [1, 2], piece: 'straight-v' },
  { at: [2, 2], id: 'y', puzzle: TOP_RIGHT },
  { at: [2, 3], piece: 'straight-h' },
  { at: [2, 4], piece: 'straight-h' },
]);
check('a corner tile links the overview like a corner piece', C.getConnections(o).joinedPoints, ['top', 'right']);

// --- Live: moving a piece inside changes the tile one layer up ---
const tile = o.cells[2][2];
const inner = tile.puzzle;
C.movePiece(inner, inner.cells[2][3], 'down'); // break the inner path
check('breaking the inner path closes the tile', C.openingsOf(tile), []);
check('...and breaks the overview connection', C.getConnections(o).solved, false);
C.movePiece(inner, inner.cells[3][3], 'up'); // put it back
check('repairing it opens the tile again', C.openingsOf(tile), ['top', 'right']);

// --- Level 1 ---
const level = C.loadLevel(LEVELS[0]);
check('the first puzzle starts visited', level.tileOf.get(level.first).visited, true);
check('other tiles start unvisited', ['b', 'c'].map((id) => C.tileState(level.tileOf.get(level.puzzles[id]))), ['unvisited', 'unvisited']);
const ov1 = level.puzzles['overview-1'];
check('every tile of the first overview knows its parent', ['a', 'b', 'c', 'd', 'e', 'f', 'g'].every((id) => level.parentOf.get(level.puzzles[id]) === ov1), true);
check('all four overviews sit in layer 3', ['overview-1', 'overview-2', 'overview-3', 'overview-4'].every((id) => level.parentOf.get(level.puzzles[id]) === level.root), true);

// The first puzzle solves the way its comment in js/levels.js says.
const a = level.puzzles.a;
C.movePiece(a, a.cells[1][1], 'down');
C.movePiece(a, a.cells[1][2], 'down');
check('tile a: two straights down is not solved yet', C.getConnections(a).solved, false);
C.movePiece(a, a.cells[1][3], 'down');
check('tile a: three straights down joins left + right', C.getConnections(a).joinedPoints, ['right', 'left']);

const a2 = C.loadLevel(LEVELS[0]).puzzles.a; // a fresh copy for the harder route
C.movePiece(a2, a2.cells[1][1], 'down');
C.movePiece(a2, a2.cells[3][1], 'right');
C.movePiece(a2, a2.cells[3][2], 'up');
C.movePiece(a2, a2.cells[3][3], 'left');
check('tile a: corner and one vertical straight is not solved yet', C.getConnections(a2).solved, false);
C.movePiece(a2, a2.cells[4][3], 'left');
check('tile a: corner and two vertical straights join left + bottom', C.getConnections(a2).joinedPoints, ['bottom', 'left']);

// --- Level 1 can be won ---
// Plays the whole level the way js/levels.js describes it: solve every tile,
// slide c, d and e into row 3, and the overview joins left + right — but only
// once tile a is a left + bottom corner, not a straight.
//   moves - [row, col, direction] for each move, in order
function play(puzzle, moves) {
  moves.forEach(([row, col, dir]) => {
    if (!C.movePiece(puzzle, puzzle.cells[row][col], dir)) throw new Error('move ' + [row, col, dir] + ' failed');
  });
  return C.getConnections(puzzle).joinedPoints;
}

const win = C.loadLevel(LEVELS[0]);
const overview1 = win.puzzles['overview-1'];
check('the first overview has seven tiles', overview1.pieces.map((p) => p.tileId), ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
check('the cell right of tile a is blocked', C.isBlocked(overview1, 2, 1), true);
// Each tile's intended solution, its shape, and its fewest moves.
const SOLUTIONS = {
  a: [[[1, 1, 'down'], [1, 2, 'down'], [1, 3, 'down']], ['right', 'left']], // the straight first
  b: [[[1, 1, 'right'], [3, 2, 'up'], [3, 3, 'up']], ['top', 'right']],
  c: [[[2, 2, 'down'], [2, 3, 'left'], [1, 3, 'down'], [3, 1, 'up']], ['right', 'left']],
  d: [[[0, 0, 'down'], [0, 2, 'down'], [0, 3, 'down'], [3, 4, 'up']], ['right', 'left']],
  e: [[[4, 0, 'up'], [4, 1, 'up'], [3, 3, 'left'], [1, 2, 'down'], [1, 3, 'down']], ['right', 'left']],
  f: [[[2, 2, 'down'], [3, 1, 'up'], [2, 3, 'left'], [1, 3, 'left'], [0, 0, 'right'], [0, 1, 'right']], ['top', 'left']],
  g: [[[2, 3, 'up'], [2, 2, 'right'], [1, 1, 'right'], [1, 2, 'down'], [3, 1, 'right'], [4, 1, 'right']], ['right', 'bottom']],
};
Object.entries(SOLUTIONS).forEach(([id, [moves, shape]]) => {
  win.tileOf.get(win.puzzles[id]).visited = true;
  check('tile ' + id + ' solves into ' + shape.join(' + '), play(win.puzzles[id], moves), shape);
});
check('solved tiles, not yet in place: no win', C.getConnections(overview1).solved, false);
const overviewMoves = [[4, 1, 'up'], [2, 2, 'down'], [4, 3, 'up']];
play(overview1, overviewMoves);
check('c, d and e in row 3, but a is a straight: still no win', C.getConnections(overview1).solved, false);

// Back into tile a: from the straight, re-solve it as a left + bottom corner.
const a3 = win.puzzles.a;
check('tile a re-solves into left + bottom', play(a3, [
  [2, 3, 'up'], [2, 2, 'up'], // two straights back up (the one at [2, 1] stays)
  [3, 1, 'right'], [3, 2, 'up'], // the corner right, then up
  [3, 3, 'left'], [4, 3, 'left'], // both verticals left
]), ['bottom', 'left']);
check('with tile a as a corner the overview joins left + right', C.getConnections(overview1).joinedPoints, ['right', 'left']);
const tile1 = win.tileOf.get(overview1);
check('the connected first overview is a powered straight in layer 3',
  [C.tileState(tile1), C.openingsOf(tile1)], ['powered', ['right', 'left']]);

// (The swap overviews and layer 3 are played in tests/level.test.js.)
check('the first overview starts in a pocket in layer 3: it cannot slide',
  ['up', 'down', 'left', 'right'].some((dir) => C.canMove(win.root, tile1, dir)), false);

finish();
