// Checks the swap rules: swap tiles and swap pieces trade places instead of sliding.
// Run from the project folder: node tests/swap.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
const LEVELS = require('./load-levels');
const C = window.Circuit;

const { check, finish } = require('./check');

// Sub-puzzles to put inside tiles.
const SOLVED = { // joins left + right
  points: ['left', 'right'],
  cells: [0, 1, 2, 3, 4].map((col) => ({ at: [2, col], piece: 'straight-h' })),
};
const UNSOLVED = { points: ['left', 'right'], cells: [{ at: [2, 0], piece: 'straight-h' }] };
// The same with swap points: a tile holding one of these is a swap tile.
const SWAP_POINTS = { left: 'swap', right: 'swap' };
const SWAP_SOLVED = { ...SOLVED, types: SWAP_POINTS };
const SWAP_UNSOLVED = { ...UNSOLVED, types: SWAP_POINTS };

// An overview with tiles in the given cells, every tile already visited.
function overview(cells, blocked) {
  const puzzle = C.createPuzzle({ points: ['left', 'right'], blocked: blocked || [], cells });
  puzzle.pieces.forEach((p) => { if (p.puzzle) p.visited = true; });
  return puzzle;
}
const at = (puzzle, row, col) => puzzle.cells[row][col];
const place = (piece) => [piece.row, piece.col];

// --- Which tiles swap (typed connectors, see tests/types.test.js for more) ---
let o = overview([
  { at: [0, 0], id: 's', puzzle: SWAP_SOLVED },
  { at: [4, 4], id: 't', puzzle: SOLVED },
  { at: [2, 2], piece: 'straight-h' },
]);
const s = at(o, 0, 0);
const t = at(o, 4, 4);
check('a tile whose puzzle joins swap points is a swap tile', C.moveTypeOf(s), 'swap');
check('a tile joining slide points and a plain piece slide', [C.moveTypeOf(t), C.moveTypeOf(at(o, 2, 2))], ['slide', 'slide']);
check('the pieces inside a swap tile still slide unless the level says so', s.puzzle.pieces.some((p) => C.moveTypeOf(p) === 'swap'), false);

// --- Swap tiles never slide; sliding tiles never swap ---
check('a powered swap tile cannot slide', C.canMove(o, s, 'right'), false);
check('a sliding tile cannot start a swap', C.canSwap(o, t, s), false);

// --- What a swap tile can swap with ---
check('it can swap with a far-away tile', C.canSwap(o, s, t), true);
check('it can swap with a plain piece', C.canSwap(o, s, at(o, 2, 2)), true);
check('it cannot swap with itself', C.canSwap(o, s, s), false);
check('it cannot swap with an empty cell', C.canSwap(o, s, at(o, 1, 1)), false);
check('its targets are every other tile and piece', C.swapTargets(o, s).map(place), [[4, 4], [2, 2]]);

// --- The target under the pointer (C.swapTargetAt, used while dragging a swap line) ---
check('a legal target under the pointer is found', C.swapTargetAt(o, s, 4, 4), t);
check('a plain piece is a target too', C.swapTargetAt(o, s, 2, 2), at(o, 2, 2));
check('an empty cell is no target', C.swapTargetAt(o, s, 1, 1), null);
check('the swapper itself is no target', C.swapTargetAt(o, s, 0, 0), null);
check('outside the grid is no target', [C.swapTargetAt(o, s, -1, 0), C.swapTargetAt(o, s, 0, 5)], [null, null]);
check('a sliding tile finds no targets', C.swapTargetAt(o, t, 0, 0), null);

// Things in between never get in the way.
o = overview([
  { at: [2, 0], id: 's', puzzle: SWAP_SOLVED },
  { at: [2, 1], piece: 'straight-h' },
  { at: [2, 4], id: 't', puzzle: SOLVED },
], [[2, 2], [2, 3]]);
check('pieces and blocked cells in between do not block a swap', C.canSwap(o, at(o, 2, 0), at(o, 2, 4)), true);

// --- Both tiles must be powered ---
o = overview([
  { at: [0, 0], id: 's', puzzle: SWAP_SOLVED },
  { at: [0, 4], id: 'u', puzzle: UNSOLVED },
  { at: [4, 0], id: 'v', puzzle: SOLVED },
  { at: [4, 4], id: 'w', puzzle: SWAP_UNSOLVED },
]);
check('not with an unpowered tile', C.canSwap(o, at(o, 0, 0), at(o, 0, 4)), false);
at(o, 4, 0).visited = false;
check('not with an unvisited tile', C.canSwap(o, at(o, 0, 0), at(o, 4, 0)), false);
check('an unpowered swap tile cannot swap', C.canSwap(o, at(o, 4, 4), at(o, 0, 0)), false);
check('not with an unpowered swap tile either', C.canSwap(o, at(o, 0, 0), at(o, 4, 4)), false);
at(o, 4, 4).puzzle = C.createPuzzle(SWAP_SOLVED); // power it
check('but with a powered swap tile', C.canSwap(o, at(o, 0, 0), at(o, 4, 4)), true);

// --- Doing the swap ---
o = overview([
  { at: [0, 0], id: 's', puzzle: SWAP_SOLVED },
  { at: [3, 4], id: 't', puzzle: SOLVED },
]);
const [a, b] = [at(o, 0, 0), at(o, 3, 4)];
check('a legal swap happens', C.swapPieces(o, a, b), true);
check('each ends up exactly in the other\'s cell', [place(a), place(b)], [[3, 4], [0, 0]]);
check('the grid knows where they are', [at(o, 3, 4) === a, at(o, 0, 0) === b], [true, true]);
check('the swapped tile still slides', C.canMove(o, b, 'right'), true);
check('the swap tile still swaps (and still cannot slide)', [C.canSwap(o, a, b), C.canMove(o, a, 'up')], [true, false]);
check('an illegal swap does nothing', [C.swapPieces(o, b, a), place(a), place(b)], [false, [3, 4], [0, 0]]);

// --- Swap pieces swap freely ---
const sub = C.createPuzzle({
  points: ['left', 'right'],
  cells: [
    { at: [2, 0], piece: 'straight-h', type: 'swap' }, { at: [2, 1], piece: 'straight-h', type: 'swap' },
    { at: [2, 2], piece: 'straight-v', type: 'swap' }, { at: [0, 2], piece: 'straight-h', type: 'swap' },
    { at: [2, 3], piece: 'straight-h', type: 'swap' }, { at: [2, 4], piece: 'straight-h', type: 'swap' },
  ],
}, 'sub');
check('a swap piece cannot slide', C.canMove(sub, at(sub, 0, 2), 'down'), false);
check('a swap piece can swap with any other piece', C.swapTargets(sub, at(sub, 2, 2)).length, 5);
C.swapPieces(sub, at(sub, 2, 2), at(sub, 0, 2));
check('one swap connects the row, checked live', C.getConnections(sub).joinedPoints, ['right', 'left']);

// --- Level 1: the first swap overview ---
// Plays tile h both ways and tile i, swap by swap.
//   swaps - [[row, col], [row, col]] for each swap, in order
function play(puzzle, swaps) {
  swaps.forEach(([[r1, c1], [r2, c2]]) => {
    if (!C.swapPieces(puzzle, puzzle.cells[r1][c1], puzzle.cells[r2][c2])) throw new Error('swap ' + [r1, c1, r2, c2] + ' failed');
  });
  return C.getConnections(puzzle).joinedPoints;
}
// True when every point of the puzzle is a swap point, so its tile swaps once connected.
const allSwapPoints = (puzzle) => Object.values(puzzle.pointTypes).every((type) => type === 'swap');
const level = C.loadLevel(LEVELS[0]);
const ov2 = level.puzzles['overview-2'];
const swapIds = ['h', 'i', 'j', 'k', 'l', 'q', 'r', 's', 't'];
check('overview-2 and overview-4 have only swap points (they swap in layer 3)',
  [allSwapPoints(ov2), allSwapPoints(level.puzzles['overview-4'])], [true, true]);
check('overview-1 and overview-3 have only slide points',
  ['overview-1', 'overview-3'].some((id) => Object.values(level.puzzles[id].pointTypes).some((type) => type !== 'slide')), false);
check('every sub-puzzle in the swap overviews has only swap points', swapIds.every((id) => allSwapPoints(level.puzzles[id])), true);
check('every plain piece in the swap overview swaps', ov2.pieces.filter((p) => !p.puzzle).every((p) => p.type === 'swap'), true);
check('every piece in the swap sub-puzzles swaps', swapIds.every((id) => level.puzzles[id].pieces.every((p) => p.type === 'swap')), true);
check('no piece in overview-1 or overview-3 swaps', ['a', 'm'].some((id) => level.puzzles[id].pieces.some((p) => p.type === 'swap')), false);
check('the plain pieces in layer 3 slide', level.root.pieces.filter((p) => !p.puzzle).some((p) => p.type !== 'slide'), false);

const h = level.puzzles.h;
check('h: one swap joins left + right', play(h, [[[2, 2], [3, 2]]]), ['right', 'left']);
const h2 = C.loadLevel(LEVELS[0]).puzzles.h; // a fresh copy for the corner
check('h: the corner is not solved after two swaps', play(h2, [[[2, 2], [0, 2]], [[0, 2], [3, 2]]]), []);
check('h: three swaps join left + bottom', play(h2, [[[4, 2], [0, 0]]]), ['bottom', 'left']);
check('i: not solved after its first swap', play(level.puzzles.i, [[[2, 1], [2, 2]]]), []);
check('i: two swaps join left + top', play(level.puzzles.i, [[[2, 2], [1, 2]]]), ['top', 'left']);

finish();
