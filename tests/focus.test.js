// Checks the focus swap prototype (menu button Focus, level "focus-1"): the
// slots open once the first puzzle is solved, swapping trades the puzzle on
// screen with the one in a slot, the four puzzles' fewest moves and shapes, and
// that the swap animation never lays one puzzle over another (C.focusPath).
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

[[f1, 'right+left', 2], [f2, 'bottom+left', 3], [f3, 'top+right', 3], [f4, 'top+bottom', 3]].forEach(([puzzle, shape, moves]) => {
  const found = search(puzzle, { maxMoves: 4 });
  const solved = Object.entries(found).filter(([, r]) => r.moves);
  check(puzzle.name + ': only ' + shape + ', fewest ' + moves, solved.map(([s, r]) => [s.split('+').sort(), r.moves]), [[shape.split('+').sort(), moves]]);
});

// The animation: on several screen sizes and from every slot, the two moving
// puzzles never overlap each other or a tile waiting in another slot.
const overlap = (a, b) => Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 && Math.abs(a.cy - b.cy) < (a.w + b.w) / 2;
[['a large screen', 640], ['a mid screen', 520], ['a laptop', 440], ['a phone', 343], ['a small window', 280], ['a short window', 230]].forEach(([screen, side]) => {
  const big = { cx: 500, cy: 400, w: side };
  const slots = [-84, 0, 84].map((dx) => ({ cx: 500 + dx, cy: 400 + side / 2 + 12 + 36, w: 72 }));
  const hits = [];
  slots.forEach((slot, i) => {
    for (let n = 0; n <= 1000; n++) {
      const { up, down } = C.focusPath(n / 1000, big, slot);
      if (overlap(up, down)) hits.push('slot ' + i + ' at ' + n + ': the two');
      slots.forEach((other, j) => {
        if (j !== i && (overlap(up, other) || overlap(down, other))) hits.push('slot ' + i + ' at ' + n + ': waiting tile ' + j);
      });
    }
  });
  check(screen + ': nothing ever overlaps', hits.slice(0, 3), []);
  const start = C.focusPath(0, big, slots[0]);
  const end = C.focusPath(1, big, slots[0]);
  check(screen + ': it starts and ends in the right places', [start.down, start.up, end.up, end.down], [big, slots[0], big, slots[0]]);
});

finish();
