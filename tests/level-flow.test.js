// The Flow look levels (milestone 20): flow-light copies the Rotation level, flow-juice the 3x3 level. Run from the project folder: node tests/level-flow.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const C = window.Circuit;
const { check, finish } = require('./check');

// flow-light: a copy of the Rotation level
{
  const data = LEVELS.find((l) => l.id === 'flow-light');
  check('light: the level exists, in its own set', data && data.set, 'flow-light');
  const level = C.loadLevel(data);
  check('light: the loader passes the look on', level.look, 'flow-light');
  check('light: two layers', level.layers, 2);
  check('light: starts on r1', level.first, level.puzzles.r1);
  // All three types show in layer 1: r1 and r3 have rotation pieces, r2 the swap decoy.
  const types = new Set();
  Object.values(level.puzzles).forEach((p) => p.pieces.forEach((piece) => types.add(piece.type)));
  check('light: slide, swap and rotate pieces all appear', [...types].sort(), ['rotate', 'slide', 'swap']);
}

// Both Flow levels: pressing C solves the whole level.
['light', 'juice'].forEach((tone) => {
  const level = C.loadLevel(LEVELS.find((l) => l.id === 'flow-' + tone));
  check(tone + ': the loader passes the look on', level.look, 'flow-' + tone);
  const starts = C.recordStarts(level);
  let error = '';
  try { C.debugSolve(level, level.root, starts); } catch (e) { error = e.message; }
  check(tone + ': C solves the whole level', [error, C.getConnections(level.root).solved], ['', true]);
});

// flow-juice: the same levels as the Mini (3x3) button
{
  const mini = LEVELS.find((l) => l.id === 'mini-basics');
  const juice = LEVELS.find((l) => l.id === 'flow-juice');
  // Play has two more tiles on its top (the Rotation and Colours levels) and a point on every side.
  const strip = (l) => JSON.stringify(l.puzzle.cells.filter((c) => c.id !== 'rot-top' && c.id !== 'col-top'));
  check('juice: the same puzzles as the 3x3 level, plus the Rotation and Colours tiles',
    [strip(juice), juice.puzzle.cells.length - mini.puzzle.cells.length], [strip(mini), 2]);
  check('juice: the top has a point on every side', juice.puzzle.points, ['left', 'top', 'right', 'bottom']);
  check('juice: its own set', juice.set, 'flow-juice');
}

// The other levels have no look, so they keep today's art.
check('level 1 has no look', LEVELS[0].look, undefined);
check('the Rotation level is drawn in the new look', LEVELS.find((l) => l.id === 'rotation-1').look, 'flow-juice');

finish();
