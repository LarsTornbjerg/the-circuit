// Checks the Rotation level rotation-1 (milestone 17, no menu button any more):
// every grid 3x3, the fewest moves in the comments in js/levels.js, and that
// the overview needs its tiles turned.
// Run from the project folder: node tests/level-rotation.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;

const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'rotation-1');
const fresh = () => C.loadLevel(DATA);

check('the rotation level is in the rotation set', DATA.set, 'rotation-old');
{
  const level = fresh();
  const all = [level.root, ...Object.values(level.puzzles)];
  check('it has 2 layers', level.layers, 2);
  check('every grid is 3x3', all.every((p) => p.size === 3), true);
  check('it starts on r1', level.first, level.puzzles.r1);
  check('every sub-puzzle has only rotate points',
    ['r1', 'r2', 'r3'].every((id) => Object.values(level.puzzles[id].pointTypes).every((t) => t === 'rotate')), true);
}

// Fewest moves from the start, and how they split into slides and turns.
function fewest(id) {
  const level = fresh();
  return search(level.puzzles[id], { maxMoves: 4 });
}
const r1 = fewest('r1')['right+left'];
check('r1: left + right in 2 turns', [r1.moves, r1.turns], [2, 2]);
const r2 = fewest('r2')['top+bottom'];
check('r2: top + bottom in 1 slide', [r2.moves, r2.slides], [1, 1]);
const r3 = fewest('r3')['top+bottom'];
check('r3: top + bottom in 2 turns', [r3.moves, r3.turns], [2, 2]);

// The overview, with every tile solved by its debug solution.
{
  const level = fresh();
  const starts = C.recordStarts(level);
  ['r1', 'r2', 'r3'].forEach((id) => {
    C.debugSolve(level, level.puzzles[id], starts);
    level.tileOf.get(level.puzzles[id]).visited = true;
  });
  const tiles = ['r1', 'r2', 'r3'].map((id) => level.tileOf.get(level.puzzles[id]));
  check('solved, every tile is a rotation tile', tiles.map(C.moveTypeOf), ['rotate', 'rotate', 'rotate']);
  check('r2 and r3 start out vertical', [C.openingsOf(tiles[1]), C.openingsOf(tiles[2])], [['top', 'bottom'], ['top', 'bottom']]);
  check('the overview is not connected yet', C.getConnections(level.root).solved, false);
  const top = search(level.root, { maxMoves: 4 })['right+left'];
  check('the overview takes 2 turns', [top.moves, top.turns], [2, 2]);

  // Going back inside a turned tile shows its puzzle turned with it.
  C.rotatePiece(level.root, tiles[1]);
  check('after one turn, r2\'s puzzle joins left + right', C.getConnections(level.puzzles.r2).joinedPoints, ['right', 'left']);
}

finish();
