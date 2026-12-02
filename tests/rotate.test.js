// Checks the rotation rules: rotation pieces and rotation tiles turn a
// quarter turn clockwise in place, and a turned tile turns everything inside it.
// Run from the project folder: node tests/rotate.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
const C = window.Circuit;
const { search } = require('./search');

const { check, finish } = require('./check');

const at = (puzzle, row, col) => puzzle.cells[row][col];
const ROTATE_POINTS = { left: 'rotate', right: 'rotate' };
const ROW = [0, 1, 2, 3, 4].map((col) => ({ at: [2, col], piece: 'straight-h' })); // joins left + right

// --- Shapes after a quarter turn ---
check('a horizontal straight turns vertical', C.turnedShape('straight-h'), 'straight-v');
check('a vertical straight turns horizontal', C.turnedShape('straight-v'), 'straight-h');
check('a corner steps through all four orientations',
  ['corner-top-right', 'corner-right-bottom', 'corner-bottom-left', 'corner-left-top'].map(C.turnedShape),
  ['corner-right-bottom', 'corner-bottom-left', 'corner-left-top', 'corner-top-right']);
check('T-junctions and the cross turn too (kept for after version 1)',
  ['t-no-top', 't-no-left', 'cross'].map(C.turnedShape), ['t-no-right', 't-no-top', 'cross']);

// --- Rotation pieces ---
let p = C.createPuzzle({
  points: ['left', 'right'],
  cells: [
    { at: [2, 0], piece: 'straight-h' }, { at: [2, 1], piece: 'straight-h' },
    { at: [2, 2], piece: 'straight-v', type: 'rotate' },
    { at: [2, 3], piece: 'straight-h' }, { at: [2, 4], piece: 'straight-h' },
    { at: [0, 0], piece: 'straight-h', type: 'swap' },
  ],
});
const r = at(p, 2, 2);
check('a rotation piece can turn', C.canRotate(p, r), true);
check('a rotation piece never slides', C.canMove(p, r, 'up'), false);
check('a rotation piece never starts a swap', C.swapTargets(p, r).length, 0);
check('a slide piece cannot turn', C.canRotate(p, at(p, 2, 0)), false);
check('a swap piece cannot turn', C.canRotate(p, at(p, 0, 0)), false);
check('the row is broken before the turn', C.getConnections(p).solved, false);
check('turning it is one move', C.rotatePiece(p, r), true);
check('it turns in place', [r.row, r.col, r.shape], [2, 2, 'straight-h']);
check('one turn connects the row, checked live', C.getConnections(p).joinedPoints, ['right', 'left']);
C.rotatePiece(p, r); C.rotatePiece(p, r); C.rotatePiece(p, r);
check('four turns bring it back to how it started', [r.shape, r.turns], ['straight-v', 0]);
check('a swap piece can swap with a rotation piece', C.canSwap(p, at(p, 0, 0), r), true);

// --- Turning a whole puzzle ---
// A sub-puzzle with a bit of everything, so we can see where it all goes.
function inner() {
  return C.createPuzzle({
    points: ['left', 'right', 'top'],
    types: { left: 'rotate', right: 'rotate' },
    blocked: [[0, 0]],
    cells: [...ROW, { at: [1, 4], piece: 'corner-top-right' }],
  }, 'inner');
}
let q = inner();
C.turnPuzzle(q);
check('points move one side clockwise', q.points, ['top', 'right', 'bottom']);
check('point types move with them', q.pointTypes, { top: 'rotate', bottom: 'rotate', right: 'slide' });
check('blocked cells move: [0, 0] -> [0, 4]', [...q.blocked], ['0,4']);
check('a piece moves: [1, 4] -> [4, 3]', at(q, 4, 3) && at(q, 4, 3).shape, 'corner-right-bottom');
check('the row of straights becomes a column', [0, 1, 2, 3, 4].every((row) => at(q, row, 2).shape === 'straight-v'), true);
check('so it now joins top + bottom', C.getConnections(q).joinedPoints, ['top', 'bottom']);
check('the old cells are empty', [at(q, 2, 0), at(q, 1, 4)], [null, null]);

// A 3x3 grid turns too: [0, 0] -> [0, 2], [2, 1] -> [1, 0].
q = C.createPuzzle({ size: 3, points: ['bottom'], cells: [{ at: [0, 0], piece: 'straight-h' }, { at: [2, 1], piece: 'straight-v' }] });
C.turnPuzzle(q);
check('3x3: pieces move to the turned cells', [at(q, 0, 2).shape, at(q, 1, 0).shape], ['straight-v', 'straight-h']);
check('3x3: the bottom point moves to the left', q.points, ['left']);

// --- Rotation tiles ---
// An overview holding a rotation tile (its puzzle joins two rotate points).
function overview(innerData) {
  const o = C.createPuzzle({ points: ['left', 'right'], cells: [
    { at: [2, 2], id: 'rot', puzzle: innerData },
    { at: [0, 0], id: 'sw', puzzle: { points: ['left', 'right'], types: { left: 'swap', right: 'swap' }, cells: ROW } },
  ] });
  o.pieces.forEach((t) => (t.visited = true));
  return o;
}
let o = overview({ points: ['left', 'right'], types: ROTATE_POINTS, cells: ROW });
let tile = at(o, 2, 2);
check('a tile joining rotate points is a rotation tile', C.moveTypeOf(tile), 'rotate');
check('a rotation tile never slides', C.canMove(o, tile, 'up'), false);
check('a rotation tile never starts a swap', C.swapTargets(o, tile).length, 0);
check('a swap tile can swap with it', C.canSwap(o, at(o, 0, 0), tile), true);
check('before turning, it opens left + right', C.openingsOf(tile), ['right', 'left']);
check('turning a powered rotation tile works', C.rotatePiece(o, tile), true);
check('it stays in its cell', [tile.row, tile.col], [2, 2]);
check('its openings turn: now top + bottom', C.openingsOf(tile), ['top', 'bottom']);
check('its inside turned: the straights are vertical', tile.puzzle.pieces.every((x) => x.shape === 'straight-v'), true);
check('its points turned, with their types', tile.puzzle.pointTypes, { top: 'rotate', bottom: 'rotate' });
check('it is still powered and still a rotation tile', [C.tileState(tile), C.moveTypeOf(tile)], ['powered', 'rotate']);
C.rotatePiece(o, tile); C.rotatePiece(o, tile); C.rotatePiece(o, tile);
check('four turns bring the tile back', [C.openingsOf(tile), tile.puzzle.points, tile.turns], [['right', 'left'], ['right', 'left'], 0]);

o = overview({ points: ['left', 'right'], types: ROTATE_POINTS, cells: [{ at: [2, 0], piece: 'straight-h' }] });
tile = at(o, 2, 2);
check('an unpowered rotation tile cannot turn (it has no type yet)', C.canRotate(o, tile), false);
tile.visited = false;
check('nor can an unvisited one', C.rotatePiece(o, tile), false);

// Nesting: turning a tile turns every puzzle nested deeper, all the way down.
const deep = C.createPuzzle({ points: ['left', 'right'], cells: [{
  at: [0, 0], id: 'outer', puzzle: {
    points: ['left', 'right'], types: ROTATE_POINTS,
    cells: [{ at: [2, 0], id: 'mid', puzzle: { points: ['left', 'right'], cells: ROW } }],
  },
}] });
const outer = at(deep, 0, 0);
const mid = outer.puzzle.pieces[0];
const bottomPieces = mid.puzzle.pieces;
outer.visited = true; mid.visited = true;
C.turnPiece(outer); // turn it without the rules: we only check what moves
check('the tile inside moves: [2, 0] -> [0, 2]', [mid.row, mid.col], [0, 2]);
check('the puzzle inside that one turns too', mid.puzzle.points, ['top', 'bottom']);
check('and its pieces, two layers down', bottomPieces.every((x) => x.shape === 'straight-v' && x.col === 2), true);

// --- The search tries turns (for level design) ---
p = C.createPuzzle({
  points: ['left', 'right'],
  cells: [
    { at: [2, 0], piece: 'straight-h' }, { at: [2, 1], piece: 'straight-h' },
    { at: [2, 2], piece: 'straight-v', type: 'rotate' },
    { at: [2, 3], piece: 'straight-v', type: 'rotate' }, { at: [2, 4], piece: 'straight-h' },
  ],
});
const found = search(p, { maxMoves: 4 });
check('the search finds left + right in 2 turns', [found['right+left'].moves, found['right+left'].turns], [2, 2]);
check('its path is written as turn moves', found['right+left'].path.every((m) => m[2] === 'turn'), true);
check('the search puts every piece back afterwards', [at(p, 2, 2).shape, at(p, 2, 3).shape], ['straight-v', 'straight-v']);

finish();
