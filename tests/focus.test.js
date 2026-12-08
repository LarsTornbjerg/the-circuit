// Checks how the focus swap works (menu button Focus, level "focus-3"): the
// slots open once the first puzzle is solved, swapping trades the puzzle on
// screen with the one in a slot, and the swap animation covers one puzzle with
// another only a little (C.focusPath). Also the linked boxes: closed until their
// puzzle is connected, then its shape, and never movable.
// The level's design (shapes and fewest moves) is in tests/level-focus.test.js.
// Run from the project folder: node tests/focus.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/flow.js');
require('../js/camera.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const C = window.Circuit;
const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'focus-3');
const level = C.loadLevel(DATA);
const { p, a, r, g } = level.puzzles;
const names = () => level.focus.slots.map((q) => q.name);

check('the game opens on purple, with three waiting', [level.first === p, names()], [true, ['Amber', 'Rose', 'Green']]);
check('only purple starts visited', [p, a, r, g].map((q) => level.tileOf.get(q).visited), [true, false, false, false]);
check('the slots start closed, so nothing can be swapped', [level.focus.unlocked, C.swapFocus(level, p, 0)], [false, null]);
check('solving another puzzle does not open them', C.unlockFocus(level, a), false);
check('solving the first one opens them, once', [C.unlockFocus(level, p), C.unlockFocus(level, p), level.focus.unlocked], [true, false, true]);
check('tapping a slot brings its puzzle up', C.swapFocus(level, p, 1) === r, true);
check('and the old one takes its place', names(), ['Amber', 'Purple', 'Green']);
check('you can swap back', [C.swapFocus(level, r, 1) === p, names()], [true, ['Amber', 'Rose', 'Green']]);
check('there is no fourth slot', C.swapFocus(level, p, 3), null);
check('a level without focus has none', C.loadLevel(LEVELS.find((l) => l.id === 'meta-1')).focus, null);

// --- Linked boxes ---
const fresh = C.loadLevel(DATA);
const f = fresh.puzzles;
const starts = C.recordStarts(fresh);
const boxIn = (puzzle) => puzzle.pieces.find((q) => q.box);
check('amber copies purple, in its colour', [boxIn(f.a).box, boxIn(f.a).colour], ['p', 'meta']);
check('rose copies amber, in its colour', [boxIn(f.r).box, boxIn(f.r).colour], ['a', 'swap']);
check('purple has none', boxIn(f.p), undefined);
check('they start closed, with no openings, and cannot move', [f.a, f.r].map((q) => [boxIn(q).shape, C.openingsOf(boxIn(q)).length, C.isMovable(boxIn(q))]),
  [[null, 0, false], [null, 0, false]]);
C.debugSolve(fresh, f.p, starts);
check('solving purple opens its box as that shape', [boxIn(f.a).shape, boxIn(f.r).shape], ['corner-right-bottom', null]);
check('an open box still cannot move', [C.isMovable(boxIn(f.a)), Object.keys(C.DIRS).some((dir) => C.canMove(f.a, boxIn(f.a), dir))], [false, false]);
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
