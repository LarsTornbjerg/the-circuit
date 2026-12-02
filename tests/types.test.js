// Checks typed connectors: every connection point has a type ('slide',
// 'swap' or 'rotate'), a connection only joins points of the same type, and a
// tile takes the type of the points its puzzle joins.
// Run from the project folder: node tests/types.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
const C = window.Circuit;

const { check, finish } = require('./check');

const ROW = [0, 1, 2, 3, 4].map((col) => ({ at: [2, col], piece: 'straight-h' })); // joins left + right
const COLUMN = [0, 1, 2, 3, 4].map((row) => ({ at: [row, 2], piece: 'straight-v' })); // joins top + bottom

// An overview holding one tile (already visited) whose puzzle is `inner`.
function tileWith(inner) {
  const overview = C.createPuzzle({ points: ['left', 'right'], cells: [{ at: [0, 0], id: 'x', puzzle: inner }] });
  const tile = overview.cells[0][0];
  tile.visited = true;
  return { overview, tile };
}

// --- Point types in the level data ---
let p = C.createPuzzle({ points: ['left', 'right', 'top'], types: { top: 'swap' }, cells: [] });
check('a point left out of types is a slide point', p.pointTypes, { left: 'slide', right: 'slide', top: 'swap' });
check('a piece without a type slides', C.createPuzzle({ cells: ROW }).pieces.every((x) => x.type === 'slide'), true);
check('a piece can be a swap or rotate piece',
  C.createPuzzle({ cells: [{ at: [0, 0], piece: 'straight-h', type: 'swap' }, { at: [0, 1], piece: 'straight-h', type: 'rotate' }] })
    .pieces.map((x) => x.type), ['swap', 'rotate']);

function errorOf(data) {
  try { C.createPuzzle(data, 'test'); } catch (e) { return e.message; }
  return '';
}
check('an unknown point type is an error', errorOf({ points: ['left'], types: { left: 'jump' }, cells: [] }).includes('unknown type "jump"'), true);
check('a type for an inactive point is an error', errorOf({ points: ['left'], types: { top: 'swap' }, cells: [] }).includes('not one of its points'), true);
check('an unknown piece type is an error', errorOf({ cells: [{ at: [0, 0], piece: 'straight-h', type: 'fly' }] }).includes('unknown type "fly"'), true);
check('a tile with a type is an error',
  errorOf({ cells: [{ at: [0, 0], id: 'x', type: 'swap', puzzle: { cells: [] } }] }).includes('takes its type from the points'), true);
check('the old swap flag is an error', errorOf({ cells: [{ at: [0, 0], piece: 'straight-h', swap: true }] }).includes('"swap", which is gone'), true);

// --- Only points of the same type connect ---
p = C.createPuzzle({ points: ['left', 'right'], types: { left: 'swap', right: 'swap' }, cells: ROW });
check('two swap points connect', C.getConnections(p).solved, true);
check('the connection is a swap connection', C.getConnections(p).valid[0].type, 'swap');
p = C.createPuzzle({ points: ['left', 'right'], types: { left: 'swap' }, cells: ROW });
check('a slide point and a swap point never connect', C.getConnections(p).solved, false);
check('so nothing is joined', C.getConnections(p).joinedPoints, []);
p = C.createPuzzle({ points: ['left', 'right'], types: { left: 'rotate', right: 'rotate' }, cells: ROW });
check('two rotate points connect', C.getConnections(p).valid.map((n) => n.type), ['rotate']);

// --- A tile takes the type of the points its puzzle joins ---
let { overview, tile } = tileWith({ points: ['left', 'right'], cells: ROW });
check('joining slide points makes a sliding tile', C.moveTypeOf(tile), 'slide');
check('a sliding tile can slide', C.canMove(overview, tile, 'right'), true);
({ overview, tile } = tileWith({ points: ['left', 'right'], types: { left: 'swap', right: 'swap' }, cells: ROW }));
check('joining swap points makes a swap tile', C.moveTypeOf(tile), 'swap');
check('a swap tile cannot slide', C.canMove(overview, tile, 'right'), false);
({ overview, tile } = tileWith({ points: ['left', 'right'], types: { left: 'rotate', right: 'rotate' }, cells: ROW }));
check('joining rotate points makes a rotation tile', C.moveTypeOf(tile), 'rotate');
check('a rotation tile neither slides nor swaps', [C.canMove(overview, tile, 'right'), C.swapTargets(overview, tile).length], [false, 0]);

// The same tile can change type when it is re-solved (the type is live).
const inner = {
  points: ['left', 'right', 'top', 'bottom'],
  types: { top: 'swap', bottom: 'swap' },
  cells: [...ROW.filter((c) => c.at[1] !== 2), { at: [2, 2], piece: 'straight-h' }, ...COLUMN.filter((c) => c.at[0] !== 2)],
};
({ overview, tile } = tileWith(inner));
check('joined left + right: a sliding tile', C.moveTypeOf(tile), 'slide');
const middle = tile.puzzle.cells[2][2];
middle.shape = 'straight-v'; // as if the middle piece had been replaced by a vertical one
check('re-solved as top + bottom: now a swap tile', C.moveTypeOf(tile), 'swap');

// Two separate connections of different types: the tile stays sliding.
({ overview, tile } = tileWith({
  points: ['left', 'right', 'top', 'bottom'],
  types: { left: 'swap', top: 'swap' }, // left + top swap, right + bottom slide
  cells: [
    // left -> up -> along row 1 -> up to the top point
    { at: [2, 0], piece: 'corner-left-top' }, { at: [1, 0], piece: 'corner-right-bottom' },
    { at: [1, 1], piece: 'straight-h' }, { at: [1, 2], piece: 'corner-left-top' }, { at: [0, 2], piece: 'straight-v' },
    // right -> down -> along row 3 -> down to the bottom point
    { at: [2, 4], piece: 'corner-right-bottom' }, { at: [3, 4], piece: 'corner-left-top' },
    { at: [3, 3], piece: 'straight-h' }, { at: [3, 2], piece: 'corner-right-bottom' }, { at: [4, 2], piece: 'straight-v' },
  ],
}));
check('two connections of different types', C.getConnections(tile.puzzle).valid.map((n) => n.type).sort(), ['slide', 'swap']);
// liveWires: each lit wire group lights up in the colour of its own connection.
const wireTypes = C.getConnections(tile.puzzle).liveWires;
const typeAt = (r, c) => wireTypes.get(tile.puzzle.cells[r][c].id + ':0');
check('a wire in the swap connection lights up as swap', [typeAt(2, 0), typeAt(0, 2)], ['swap', 'swap']);
check('a wire in the slide connection lights up as slide', [typeAt(2, 4), typeAt(4, 2)], ['slide', 'slide']);
check('every lit wire is listed once', wireTypes.size, 10);
check('a tile joining two types stays a sliding tile', C.moveTypeOf(tile), 'slide');

// A tile with no connection has no type.
({ overview, tile } = tileWith({ points: ['left', 'right'], cells: [{ at: [2, 0], piece: 'straight-h' }] }));
check('an unpowered tile has no type', C.moveTypeOf(tile), null);
tile.visited = false;
check('an unvisited tile has no type', C.moveTypeOf(tile), null);

finish();
