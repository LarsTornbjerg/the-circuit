// Checks the connection solver on known layouts.
// Run from the project folder: node tests/connections.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
const C = window.Circuit;

const { check, finish } = require('./check');

function joined(data) {
  return C.getConnections(C.createPuzzle(data)).joinedPoints;
}

// Top point to right point: down the middle column, then right along the middle row.
check('top to right with a corner', joined({
  points: ['top', 'right', 'bottom'],
  cells: [
    { at: [0, 2], piece: 'straight-v' },
    { at: [1, 2], piece: 'straight-v' },
    { at: [2, 2], piece: 'corner-top-right' },
    { at: [2, 3], piece: 'straight-h' },
    { at: [2, 4], piece: 'straight-h' },
  ],
}), ['top', 'right']);

check('straight line top to bottom', joined({
  points: ['top', 'bottom'],
  cells: [0, 1, 2, 3, 4].map((row) => ({ at: [row, 2], piece: 'straight-v' })),
}), ['top', 'bottom']);

check('a gap breaks the connection', joined({
  points: ['top', 'bottom'],
  cells: [0, 1, 3, 4].map((row) => ({ at: [row, 2], piece: 'straight-v' })),
}), []);

check('pieces must open towards each other', joined({
  points: ['left', 'right'],
  cells: [
    { at: [2, 0], piece: 'straight-h' },
    { at: [2, 1], piece: 'straight-v' }, // wrong way round
    { at: [2, 2], piece: 'straight-h' },
    { at: [2, 3], piece: 'straight-h' },
    { at: [2, 4], piece: 'straight-h' },
  ],
}), []);

check('inactive points do not count', joined({
  points: ['top'],
  cells: [0, 1, 2, 3, 4].map((row) => ({ at: [row, 2], piece: 'straight-v' })),
}), []);

check('an edge cell that is not the middle does not reach a point', joined({
  points: ['top', 'bottom'],
  cells: [0, 1, 2, 3, 4].map((row) => ({ at: [row, 1], piece: 'straight-v' })),
}), []);

check('cross in the middle joins all four points', joined({
  points: ['top', 'right', 'bottom', 'left'],
  cells: [
    { at: [0, 2], piece: 'straight-v' },
    { at: [1, 2], piece: 'straight-v' },
    { at: [2, 2], piece: 'cross' },
    { at: [3, 2], piece: 'straight-v' },
    { at: [4, 2], piece: 'straight-v' },
    { at: [2, 0], piece: 'straight-h' },
    { at: [2, 1], piece: 'straight-h' },
    { at: [2, 3], piece: 'straight-h' },
    { at: [2, 4], piece: 'straight-h' },
  ],
}), ['top', 'right', 'bottom', 'left']);

check('dead ends are allowed', joined({
  points: ['top', 'bottom'],
  cells: [
    { at: [0, 2], piece: 'straight-v' },
    { at: [1, 2], piece: 'straight-v' },
    { at: [2, 2], piece: 't-no-left' }, // extra opening to the right goes nowhere
    { at: [3, 2], piece: 'straight-v' },
    { at: [4, 2], piece: 'straight-v' },
  ],
}), ['top', 'bottom']);

check('the first puzzle of level 1 starts unsolved',
  C.getConnections(C.createPuzzle(require('./load-levels')[0].puzzle.cells[1].puzzle.cells[0].puzzle)).solved, false);

// C.withSolveCache: inside it a puzzle is solved once; outside it every call solves afresh.
{
  const puzzle = C.createPuzzle({
    points: ['top', 'bottom'],
    cells: [0, 1, 2, 3, 4].map((row) => ({ at: [row, 2], piece: 'straight-v' })),
  });
  check('without the cache, every call solves afresh', C.getConnections(puzzle) === C.getConnections(puzzle), false);
  const same = C.withSolveCache(() => C.getConnections(puzzle) === C.getConnections(puzzle));
  check('inside the cache, a puzzle is solved once', same, true);
  const nested = C.withSolveCache(() => {
    const first = C.getConnections(puzzle);
    C.withSolveCache(() => {}); // a cache inside a cache must not end the outer one
    return C.getConnections(puzzle) === first;
  });
  check('a cache inside a cache keeps the outer answers', nested, true);
  check('the answers are thrown away afterwards', C.getConnections(puzzle) === C.getConnections(puzzle), false);
  let threw = false;
  try { C.withSolveCache(() => { throw new Error('x'); }); } catch (e) { threw = true; }
  check('an error inside the cache still switches it off', [threw, C.getConnections(puzzle) === C.getConnections(puzzle)], [true, false]);
}

finish();
