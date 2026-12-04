// Checks the power-up ripple steps (C.rippleSteps): how far each wire and point of a
// valid network is from its first point.
// Run from the project folder: node tests/ripple.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
const C = window.Circuit;
const { check, finish } = require('./check');

const wiresOf = (steps) => [...steps.wires.entries()].sort((a, b) => a[1] - b[1]);

// A straight row from the left point to the right point (five straights).
{
  const puzzle = C.createPuzzle({
    points: ['left', 'right'],
    cells: [0, 1, 2, 3, 4].map((col) => ({ at: [2, col], piece: 'straight-h' })),
  });
  const network = C.getConnections(puzzle).valid[0];
  const steps = C.rippleSteps(puzzle, network);
  check('row: the left point is the first, step 0', steps.points.get('left'), 0);
  check('row: the pieces light one after another, left to right',
    wiresOf(steps).map(([key, step]) => [puzzle.pieces.find((p) => String(p.id) === key.split(':')[0]).col, step]),
    [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]);
  check('row: the right point is one step after the last piece', steps.points.get('right'), 6);
  check('row: last is the highest step', steps.last, 6);
}

// A corner path: left, then up and over to the top point.
{
  const puzzle = C.createPuzzle({
    points: ['top', 'left'],
    cells: [
      { at: [2, 0], piece: 'straight-h' },
      { at: [2, 1], piece: 'straight-h' },
      { at: [2, 2], piece: 'corner-left-top' },
      { at: [1, 2], piece: 'straight-v' },
      { at: [0, 2], piece: 'straight-v' },
    ],
  });
  const conns = C.getConnections(puzzle);
  const network = conns.valid[0];
  check('corner path: it is a valid connection', !!network, true);
  if (network) {
    const steps = C.rippleSteps(puzzle, network);
    check('corner path: it starts at the left point (step 0)', steps.points.get('left'), 0);
    check('corner path: the top point is last', steps.points.get('top'), 6);
    check('corner path: every wire group got a step', steps.wires.size, 5);
  }
}

// A network that is not connected has nothing to ripple.
{
  const puzzle = C.createPuzzle({ points: ['left', 'right'], cells: [{ at: [2, 0], piece: 'straight-h' }] });
  const steps = C.rippleSteps(puzzle, { wires: [], pieces: [], points: [] });
  check('empty network: no steps', [steps.wires.size, steps.points.size, steps.last], [0, 0, 0]);
}

finish();
