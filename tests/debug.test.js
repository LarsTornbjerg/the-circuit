// Checks the debug solutions (the C key, js/debug.js): every stored solution
// must still complete its puzzle. If a level changes, update its solution there.
// Run from the project folder: node tests/debug.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const C = window.Circuit;

const { check, finish } = require('./check');

LEVELS.forEach((data) => {
  // Each puzzle on its own, from a fresh level: C completes it and every tile inside.
  const ids = Object.keys(C.loadLevel(data).puzzles).concat('top');
  ids.forEach((id) => {
    const level = C.loadLevel(data);
    const puzzle = id === 'top' ? level.root : level.puzzles[id];
    let error = '';
    try { C.debugSolve(level, puzzle, C.recordStarts(level)); } catch (e) { error = e.message; }
    check(data.id + ': C completes "' + id + '"', [error, C.getConnections(puzzle).solved], ['', true]);
  });

  // C works again after the player has moved things around (it starts over).
  const level = C.loadLevel(data);
  const starts = C.recordStarts(level);
  const a = level.puzzles.a;
  if (a) {
    C.debugSolve(level, a, starts);
    // Make one slide, whichever piece can move (grids differ between levels).
    const moved = a.pieces.some((p) => Object.keys(C.DIRS).some((dir) => C.movePiece(a, p, dir)));
    check(data.id + ': a piece in "a" was moved', moved, true);
    C.debugSolve(level, a, starts);
    check(data.id + ': C still completes "a" after other moves', C.getConnections(a).solved, true);
  }
});

// Overview 1 needs `a` as a corner, so C must solve it that way.
const level = C.loadLevel(LEVELS[0]);
C.debugSolve(level, level.puzzles['overview-1'], C.recordStarts(level));
check('C solves "a" as the left + bottom corner', C.getConnections(level.puzzles.a).joinedPoints, ['bottom', 'left']);
check('C marks the tiles it completes as visited', level.puzzles['overview-1'].pieces.every((p) => p.visited), true);

// The other overviews need their twist tiles as corners too.
const twists = { h: ['overview-2', ['bottom', 'left']], m: ['overview-3', ['top', 'right']], q: ['overview-4', ['right', 'bottom']] };
Object.entries(twists).forEach(([id, [overview, corner]]) => {
  const l = C.loadLevel(LEVELS[0]);
  C.debugSolve(l, l.puzzles[overview], C.recordStarts(l));
  check('C solves "' + id + '" as a ' + corner.join(' + ') + ' corner', C.getConnections(l.puzzles[id]).joinedPoints, corner);
});

finish();
