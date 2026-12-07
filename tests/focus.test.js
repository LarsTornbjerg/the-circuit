// Checks the focus swap prototype (menu button Focus, level "focus-1"): the
// slots open once the first puzzle is solved, swapping trades the puzzle on
// screen with the one in a slot, and the three puzzles' fewest moves and shapes.
// Run from the project folder: node tests/focus.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/flow.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;
const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'focus-1');
const level = C.loadLevel(DATA);
const { f1, f2, f3 } = level.puzzles;
const names = () => level.focus.slots.map((p) => p.name);

check('the game opens on f1, with f2 and f3 waiting', [level.first === f1, names()], [true, ['Bend', 'Elbow']]);
check('only f1 starts visited: the others show "?"', [f1, f2, f3].map((p) => level.tileOf.get(p).visited), [true, false, false]);
check('the slots start closed, so nothing can be swapped', [level.focus.unlocked, C.swapFocus(level, f1, 0)], [false, null]);
check('solving another puzzle does not open them', C.unlockFocus(level, f2), false);
check('solving the first one opens them, once', [C.unlockFocus(level, f1), C.unlockFocus(level, f1), level.focus.unlocked], [true, false, true]);
check('tapping a slot brings its puzzle up', C.swapFocus(level, f1, 1) === f3, true);
check('and the old one takes its place', names(), ['Bend', 'First Light']);
check('you can swap back', [C.swapFocus(level, f3, 1) === f1, names()], [true, ['Bend', 'Elbow']]);
check('there is no third slot', C.swapFocus(level, f1, 2), null);
check('a level without focus has none', C.loadLevel(LEVELS.find((l) => l.id === 'meta-1')).focus, null);

[[f1, 'right+left', 2], [f2, 'bottom+left', 3], [f3, 'top+right', 3]].forEach(([puzzle, shape, moves]) => {
  const found = search(puzzle, { maxMoves: 4 });
  const solved = Object.entries(found).filter(([, r]) => r.moves);
  check(puzzle.name + ': only ' + shape + ', fewest ' + moves, solved.map(([s, r]) => [s.split('+').sort(), r.moves]), [[shape.split('+').sort(), moves]]);
});

finish();
