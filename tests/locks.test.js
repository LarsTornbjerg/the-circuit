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

// ---- Colour locks: `unlock: [types]` opens once a solved tile of each type is there ----
// `pointsOf(type)` makes a solved tile whose points (and so its colour) are of that type.
const pointsOf = (type) => ({
  name: type, size: 3, points: ['left', 'right'], types: { left: type, right: type },
  cells: [0, 1, 2].map((col) => ({ at: [1, col], piece: 'straight-h', type })),
});
const colourLevel = C.loadLevel({
  id: 'colour-locks',
  firstPuzzle: 'blue',
  puzzle: {
    name: 'top', size: 5, points: ['left', 'right'],
    cells: [
      { at: [0, 0], id: 'blue', puzzle: pointsOf('slide') },
      { at: [0, 1], id: 'amber', puzzle: pointsOf('swap') },
      { at: [0, 2], id: 'green', puzzle: pointsOf('rotate') },
      { at: [2, 0], id: 'needs-amber', puzzle: solved(), unlock: ['swap'] },
      { at: [2, 1], id: 'needs-two', puzzle: solved(), unlock: ['slide', 'slide'] },
      { at: [2, 2], id: 'needs-all', puzzle: solved(), unlock: ['slide', 'swap', 'rotate'] },
      { at: [3, 0], id: 'shy', puzzle: pointsOf('swap'), counts: false },
      { at: [3, 1], id: 'needs-shy', puzzle: solved(), unlock: ['swap', 'swap'] },
    ],
  },
});
const cTop = colourLevel.root;
const c = (id) => cTop.pieces.find((p) => p.tileId === id);
cTop.pieces.forEach((p) => (p.visited = true)); // every tile entered at some point
const lockedIds = () => cTop.pieces.filter((p) => C.isLocked(p)).map((p) => p.tileId).sort();
check('a colour lock starts locked and lists its needs',
  [lockedIds(), C.unlockNeeds(cTop, c('needs-all')).map((n) => n.type + ':' + n.met)],
  [['needs-all', 'needs-amber', 'needs-shy', 'needs-two'], ['slide:false', 'swap:false', 'rotate:false']]);
check('a colour lock shows how many rings are open', C.lockRemaining(cTop, c('needs-all')), 3);
check('a tile can never have both a lock and an unlock', (() => {
  try { C.createPuzzle({ name: 'x', size: 3, points: [], cells: [{ at: [0, 0], id: 'a', lock: 1, unlock: ['swap'], puzzle: solved() }] }, 'x'); } catch (e) { return e.message.includes('both'); }
  return false;
})(), true);
check('an unlock must be a list of known types', (() => {
  try { C.createPuzzle({ name: 'x', size: 3, points: [], cells: [{ at: [0, 0], id: 'a', unlock: ['pink'], puzzle: solved() }] }, 'x'); } catch (e) { return e.message.includes('unlock'); }
  return false;
})(), true);

C.updateLocks(cTop);
// The three coloured tiles are solved: one blue, one amber, one green. (Everything counted is
// solved at some point, with the colour it had then.)
check('each solved tile remembers its colour', ['blue', 'amber', 'green'].map((id) => c(id).solvedType), ['slide', 'swap', 'rotate']);
check('an amber tile opens the amber lock; one of each opens the three-colour lock',
  [C.isLocked(c('needs-amber')), C.isLocked(c('needs-all'))], [false, false]);
// 'needs-two' wants two blue tiles: 'blue', and 'needs-amber', which opens, is solved and is blue too.
check('one solved tile fills one ring, so two blue rings need two blue tiles',
  [C.isLocked(c('needs-two')), C.unlockNeeds(cTop, c('needs-two')).map((n) => n.met)], [false, [true, true]]);
// A tile with counts: false never fills a ring, even when it is solved and amber.
check('a tile that does not count leaves the amber rings open', C.unlockNeeds(cTop, c('needs-shy')).map((n) => n.met), [true, false]);
check('the hint points at unsolved tiles of a needed colour only', C.unlockHelpers(cTop, c('needs-shy')).map((p) => p.tileId), []);

// A lock must be a whole number above 0, and only a tile can have one.
let message = '';
try { C.createPuzzle({ name: 'x', size: 3, points: [], cells: [{ at: [0, 0], id: 'a', lock: 0, puzzle: solved() }] }, 'x'); } catch (e) { message = e.message; }
check('a lock of 0 is an error', message.includes('lock'), true);

finish();
