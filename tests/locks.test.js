// Tile locks (js/puzzle.js: C.isLocked, C.lockRemaining, C.updateLocks): a tile with `lock: n` can't
// be entered, moved, swapped or turned until n other tiles of its puzzle have been solved.
// Run from the project folder: node tests/locks.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/debug.js');
const C = window.Circuit;
const { check, finish } = require('./check');

// A tiny puzzle: a straight (horizontal) tile solved by pushing nothing: the inner puzzle has a
// straight already joining left and right. `broken` has a gap, so it is not solved.
const solved = () => ({ name: 's', size: 3, points: ['left', 'right'], cells: [{ at: [1, 0], piece: 'straight-h' }, { at: [1, 1], piece: 'straight-h' }, { at: [1, 2], piece: 'straight-h' }] });
const unsolved = () => ({ name: 'u', size: 3, points: ['left', 'right'], cells: [{ at: [1, 0], piece: 'straight-h' }, { at: [1, 2], piece: 'straight-h' }] });
const level = {
  id: 'locks',
  firstPuzzle: 's1',
  puzzle: {
    name: 'top', size: 5, points: ['left', 'right'],
    cells: [
      { at: [0, 0], id: 's1', puzzle: solved() },
      { at: [0, 1], id: 's2', puzzle: solved() },
      { at: [0, 2], id: 'u1', puzzle: unsolved() },
      { at: [2, 0], id: 'l2', puzzle: solved(), lock: 2 },
      { at: [2, 2], id: 'l3', puzzle: solved(), lock: 3 },
    ],
  },
};
const loaded = C.loadLevel(level);
const top = loaded.root;
const t = (id) => loaded.tileOf.get(loaded.puzzles[id]);
const [s1, s2, u1, l2, l3] = ['s1', 's2', 'u1', 'l2', 'l3'].map(t);
[s1, s2, u1, l2, l3].forEach((p) => (p.visited = true)); // all entered at some point

check('a tile with a lock starts locked, others do not', [C.isLocked(l2), C.isLocked(s1)], [true, false]);
check('a locked tile shows how many tiles are still needed', [C.lockRemaining(top, l2), C.lockRemaining(top, l3)], [2, 3]);
check('a locked tile cannot move, swap or turn', [C.isMovable(l2), C.canRotate(top, l2)], [false, false]);

C.updateLocks(top);
// s1 and s2 open the lock of 2; l2 is solved, so it counts at once and makes 3: that opens l3.
check('an opened tile that is solved counts towards the next lock (a chain)', [C.isLocked(l2), C.isLocked(l3)], [false, false]);
check('an unsolved tile does not count', top.pieces.filter((p) => p.solvedOnce).map((p) => p.tileId).sort(), ['l2', 'l3', 's1', 's2']);

// "At some point": a tile that breaks again still counts, and an opened lock stays open.
const broken = loaded.root.pieces.find((p) => p === s1);
broken.puzzle.cells[1][1] = null; // take the middle piece out: s1 is not solved any more
broken.puzzle.pieces = broken.puzzle.pieces.filter((p) => p.col !== 1);
C.updateLocks(top);
check('a lock stays open after a tile breaks again', [C.isLocked(l2), C.isLocked(l3), s1.solvedOnce], [false, false, true]);

// A lock must be a whole number above 0, and only a tile can have one.
let message = '';
try { C.createPuzzle({ name: 'x', size: 3, points: [], cells: [{ at: [0, 0], id: 'a', lock: 0, puzzle: solved() }] }, 'x'); } catch (e) { message = e.message; }
check('a lock of 0 is an error', message.includes('lock'), true);

finish();
