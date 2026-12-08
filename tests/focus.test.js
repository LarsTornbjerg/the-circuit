// Checks the focus swap prototype (menu button Focus, level "focus-1"): the
// slots open once the first puzzle is solved, swapping trades the puzzle on
// screen with the one in a slot, the four puzzles' fewest moves and shapes, and
// that the swap animation covers one puzzle with another only a little (C.focusPath).
// Also the linked boxes: closed until their puzzle is connected, then its
// shape, and never movable.
// Run from the project folder: node tests/focus.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/flow.js');
require('../js/camera.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;
const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'focus-1');
const level = C.loadLevel(DATA);
const { f1, f2, f3, f4 } = level.puzzles;
const names = () => level.focus.slots.map((p) => p.name);

check('the game opens on f1, with three waiting', [level.first === f1, names()], [true, ['Bend', 'Elbow', 'Upright']]);
check('only f1 starts visited: the others show "?"', [f1, f2, f3, f4].map((p) => level.tileOf.get(p).visited), [true, false, false, false]);
check('the slots start closed, so nothing can be swapped', [level.focus.unlocked, C.swapFocus(level, f1, 0)], [false, null]);
check('solving another puzzle does not open them', C.unlockFocus(level, f2), false);
check('solving the first one opens them, once', [C.unlockFocus(level, f1), C.unlockFocus(level, f1), level.focus.unlocked], [true, false, true]);
check('tapping a slot brings its puzzle up', C.swapFocus(level, f1, 1) === f3, true);
check('and the old one takes its place', names(), ['Bend', 'First Light', 'Upright']);
check('you can swap back', [C.swapFocus(level, f3, 1) === f1, names()], [true, ['Bend', 'Elbow', 'Upright']]);
check('there is no fourth slot', C.swapFocus(level, f1, 3), null);
check('a level without focus has none', C.loadLevel(LEVELS.find((l) => l.id === 'meta-1')).focus, null);

// --- Linked boxes ---
const boxIn = (puzzle) => puzzle.pieces.find((p) => p.box);
const shapesOf = (puzzle, maxMoves) => Object.entries(search(puzzle, { maxMoves }))
  .filter(([, r]) => r.moves).map(([shape, r]) => [shape.split('+').sort().join('+'), r.moves]);
const fresh = C.loadLevel(DATA);
const p = fresh.puzzles;
check('three boxes, each in the colour of its puzzle', [p.f2, p.f3, p.f4].map((q) => [boxIn(q).box, boxIn(q).colour]),
  [['f1', 'meta'], ['f2', 'slide'], ['f3', 'swap']]);
check('First Light has none', boxIn(p.f1), undefined);
check('they all start closed, with no openings, and cannot move', [p.f2, p.f3, p.f4].map((q) => [boxIn(q).shape, C.openingsOf(boxIn(q)).length, C.isMovable(boxIn(q))]),
  [[null, 0, false], [null, 0, false], [null, 0, false]]);
check('while closed, those puzzles cannot be solved', [p.f2, p.f3, p.f4].map((q) => shapesOf(q, 5)), [[], [], []]);

const play = (q, moves) => moves.every(([r, c, dir]) => C.movePiece(q, q.cells[r][c], dir));
check('First Light: only a straight, 2 moves', shapesOf(p.f1, 4), [['left+right', 2]]);
check('solving it opens the purple box as that straight', [play(p.f1, [[0, 1, 'down'], [2, 2, 'up']]), boxIn(p.f2).shape, boxIn(p.f3).shape],
  [true, 'straight-h', null]);
check('an open box still cannot move', [C.isMovable(boxIn(p.f2)), Object.keys(C.DIRS).some((dir) => C.canMove(p.f2, boxIn(p.f2), dir))], [false, false]);
check('Bend: only a left + bottom corner, 3 moves', shapesOf(p.f2, 4), [['bottom+left', 3]]);
check('solving it opens the blue box as that corner', [play(p.f2, [[0, 2, 'down'], [1, 2, 'left'], [2, 2, 'left']]), boxIn(p.f3).shape],
  [true, 'corner-bottom-left']);
check('Elbow: only a top + right corner, 4 moves', shapesOf(p.f3, 5), [['right+top', 4]]);
check('solving it opens the amber box as that corner', [play(p.f3, [[1, 0, 'up'], [0, 0, 'right'], [2, 1, 'right'], [2, 2, 'up']]), boxIn(p.f4).shape],
  [true, 'corner-top-right']);
check('Upright: only a vertical, 4 moves', shapesOf(p.f4, 5), [['bottom+top', 4]]);
check('breaking First Light closes the whole chain', [C.movePiece(p.f1, p.f1.cells[1][1], 'up'), [p.f2, p.f3, p.f4].map((q) => boxIn(q).shape)],
  [true, [null, null, null]]);
{
  let error = '';
  const inner = (id, box) => ({ at: [id === 'x' ? 0 : 1, 0], id, puzzle: { size: 3, points: ['left', 'right'], cells: [{ at: [0, 0], box }] } });
  try { C.loadLevel({ id: 'loop', firstPuzzle: 'x', puzzle: { size: 3, cells: [inner('x', 'y'), inner('y', 'x')] } }); } catch (err) { error = err.message; }
  check('boxes that depend on each other are a loading error', /depends on its own puzzle/.test(error), true);
}

// The animation: the two puzzles may cross, but only a little. Measured on
// several screen sizes and from every slot, as the share of the smaller square
// that is covered.
const covered = (a, b) => {
  const dx = Math.max(0, (a.w + b.w) / 2 - Math.abs(a.cx - b.cx));
  const dy = Math.max(0, (a.w + b.w) / 2 - Math.abs(a.cy - b.cy));
  const m = Math.min(a.w, b.w);
  return (Math.min(dx, m) * Math.min(dy, m)) / (m * m);
};
[['a large screen', 640], ['a laptop', 440], ['a phone', 343], ['a short window', 230]].forEach(([screen, side]) => {
  const big = { cx: 500, cy: 400, w: side };
  const slots = [-84, 0, 84].map((dx) => ({ cx: 500 + dx, cy: 400 + side / 2 + 48, w: 72 }));
  let sum = 0;
  let worst = 0;
  let waiting = 0;
  let count = 0;
  slots.forEach((slot, i) => {
    for (let n = 0; n <= 1000; n++) {
      const { up, down } = C.focusPath(n / 1000, big, slot);
      const c = covered(up, down);
      sum += c;
      worst = Math.max(worst, c);
      count++;
      slots.forEach((other, j) => { if (j !== i) waiting += covered(up, other) + covered(down, other); });
    }
  });
  check(screen + ': the two cross only a little', [sum / count < 0.2, worst < 0.6, waiting / count < 0.1], [true, true, true]);
  const start = C.focusPath(0, big, slots[0]);
  const end = C.focusPath(1, big, slots[0]);
  const round = (p) => ({ cx: Math.round(p.cx), cy: Math.round(p.cy), w: Math.round(p.w) });
  check(screen + ': it starts and ends in the right places', [start.down, start.up, end.up, end.down].map(round), [big, slots[0], big, slots[0]].map(round));
});

finish();
