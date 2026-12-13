// The end goal: a trophy for each shape connected on the top layer
// (C.TROPHY_SHAPES, C.newTrophies in js/flow.js; node tests/trophies.test.js).
global.window = global;
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/levels.js');
require('../js/loader.js');
require('../js/flow.js');
const { check, finish } = require('./check.js');
const C = window.Circuit;

const net = (...points) => ({ points });

check('six shapes, all different', new Set(C.TROPHY_SHAPES.map((s) => s.split('-').sort().join())).size, 6);
C.TROPHY_SHAPES.forEach((shape) => {
  check(shape + ' is earned by its two points', C.newTrophies(new Set(), [net(...shape.split('-').reverse())]), [shape]);
});
check('nothing connected earns nothing', C.newTrophies(new Set(), []), []);
check('an earned shape is not earned again', C.newTrophies(new Set(['top-left']), [net('left', 'top')]), []);
check('two corners at once earn both', C.newTrophies(new Set(), [net('left', 'top'), net('right', 'bottom')]), ['right-bottom', 'top-left']);
check('only the new one of two', C.newTrophies(new Set(['top-left']), [net('left', 'top'), net('right', 'bottom')]), ['right-bottom']);

// Only Play and Six Ways (set 'six') have a point on all four sides of the top.
const goals = C.LEVELS.filter((l) => !l.hidden).filter((l) => C.loadLevel(l).root.goal).map((l) => l.set);
check('only Play and Six Ways have a goal layer', goals, ['flow-juice', 'six']);

// A real connection on the goal layer, as the game finds it.
const top = C.createPuzzle({
  name: 'Test', size: 3,
  points: ['left', 'right'],
  cells: [0, 1, 2].map((col) => ({ at: [1, col], piece: 'straight-h' })),
}, 'test');
check('a connected puzzle earns its shape', C.newTrophies(new Set(), C.getConnections(top).valid), ['left-right']);

// The route is walked in order, from either end.
const walk = (from) => C.routeSteps(top, C.getConnections(top).valid[0], from).map((s) => s.piece.col + s.entry[0] + s.exit[0]);
check('route from the left', walk('left'), ['0lr', '1lr', '2lr']);
check('route from the right', walk('right'), ['2rl', '1rl', '0rl']);

finish();
