// Checks the two longer focus swap levels, "focus-2" (three colours) and
// "focus-3" (four colours): every puzzle's shapes and fewest moves, that the
// short way ends in a dead end, and that going back and solving puzzles a second
// way connects every colour at the same time.
// Run from the project folder: node tests/level-focus.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/flow.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;
const { check, finish } = require('./check');

const sorted = (shape) => shape.split('+').sort().join('+');
// Every shape the puzzle can be connected as from where it is now: { shape: result }
const found = (puzzle) => Object.fromEntries(Object.entries(search(puzzle, { maxMoves: 8 }))
  .filter(([, r]) => r.moves).map(([shape, r]) => [sorted(shape), r]));
const shapes = (puzzle) => Object.entries(found(puzzle)).map(([shape, r]) => [shape, r.moves]).sort();
const solved = (puzzle) => C.getConnections(puzzle).solved;
const play = (puzzle, path) => path.every(([r, c, dir]) => C.movePiece(puzzle, puzzle.cells[r][c], dir));

// A fresh level, with helpers to solve puzzles in it by their id.
function start(id) {
  const level = C.loadLevel(LEVELS.find((l) => l.id === id));
  const starts = C.recordStarts(level);
  const puzzle = (name) => level.puzzles[name];
  // Completes small tiles with their stored solutions, so they can move.
  const tiles = (...names) => names.forEach((name) => {
    C.debugSolve(level, puzzle(name), starts);
    level.tileOf.get(puzzle(name)).visited = true;
  });
  // Plays the fewest moves to one shape, from where the puzzle is now.
  const solveAs = (name, shape) => {
    const result = found(puzzle(name))[shape];
    return !!result && play(puzzle(name), result.path) && solved(puzzle(name));
  };
  const finishAll = (...names) => names.forEach((name) => {
    C.debugSolve(level, puzzle(name), starts);
    level.tileOf.get(puzzle(name)).visited = true;
  });
  return { level, puzzle, tiles, solveAs, finishAll };
}

// --- Three colours ---
{
  const { level, puzzle, tiles, solveAs, finishAll } = start('focus-2');
  check('focus-2: opens on purple, with amber and rose waiting', [level.first === puzzle('p'), level.focus.slots.map((p) => p.name)], [true, ['Amber', 'Rose']]);
  check('focus-2: the small tiles, one shape each', ['p1', 'p2', 'a1', 'r1'].map((n) => shapes(puzzle(n))),
    [[['bottom+right', 4]], [['left+right', 3]], [['right+top', 2]], [['right+top', 4]]]);
  check('focus-2: one amber tile has two shapes', shapes(puzzle('a2')), [['bottom+left', 3], ['left+top', 3]]);
  check('focus-2: the rose tile with a purple box is closed at first', shapes(puzzle('r2')), []);

  tiles('p1', 'p2');
  check('focus-2: purple can be solved two ways', shapes(puzzle('p')), [['bottom+left', 4], ['bottom+right', 2]]);
  check('focus-2: the short way', solveAs('p', 'bottom+right'), true);
  tiles('a1', 'a2');
  check('focus-2: then amber is a straight', shapes(puzzle('a')), [['bottom+top', 3]]);
  check('focus-2: solve it', solveAs('a', 'bottom+top'), true);
  tiles('r1');
  check('focus-2: dead end: rose and its box tile cannot be solved', [shapes(puzzle('r2')), shapes(puzzle('r'))], [[], []]);

  finishAll('p');
  check('focus-2: re-solving purple breaks amber', [solved(puzzle('p')), solved(puzzle('a'))], [true, false]);
  check('focus-2: so it is not complete', C.focusComplete(level), false);
  finishAll('a', 'r');
  check('focus-2: purple, amber and rose connected at the same time', [['p', 'a', 'r'].map((n) => solved(puzzle(n))), C.focusComplete(level)], [[true, true, true], true]);
}
{
  const { puzzle, tiles, solveAs } = start('focus-2');
  tiles('p1', 'p2');
  solveAs('p', 'bottom+left');
  tiles('a1');
  solveAs('a2', 'left+top'); // the other shape of the two-shape tile
  puzzle('a').pieces.find((p) => p.puzzle === puzzle('a2')).visited = true;
  check('focus-2: with the wrong shape in that tile, amber cannot be solved', shapes(puzzle('a')), []);
}

// --- Four colours ---
{
  const { level, puzzle, tiles, solveAs, finishAll } = start('focus-3');
  check('focus-3: opens on purple, with three waiting', [level.first === puzzle('p'), level.focus.slots.map((p) => p.name)], [true, ['Amber', 'Rose', 'Green']]);
  check('focus-3: the small tiles, one shape each', ['p1', 'p2', 'a1', 'a2', 'r1', 'g2'].map((n) => shapes(puzzle(n))),
    [[['right+top', 4]], [['bottom+right', 4]], [['left+right', 2]], [['bottom+top', 3]], [['bottom+left', 4]], [['bottom+top', 4]]]);
  check('focus-3: one rose tile has two shapes', shapes(puzzle('r2')), [['left+top', 2], ['right+top', 5]]);
  check('focus-3: the green tile with an amber box is closed at first', shapes(puzzle('g1')), []);

  tiles('p1', 'p2');
  check('focus-3: purple two ways', shapes(puzzle('p')), [['bottom+right', 6], ['right+top', 2]]);
  solveAs('p', 'right+top');
  tiles('a1', 'a2');
  check('focus-3: amber follows it', shapes(puzzle('a')), [['right+top', 4]]);
  solveAs('a', 'right+top');
  tiles('r1', 'r2');
  check('focus-3: rose then is top + right', shapes(puzzle('r')), [['right+top', 5]]);
  solveAs('r', 'right+top');
  tiles('g2');
  check('focus-3: dead end: green and its box tile cannot be solved', [shapes(puzzle('g1')), shapes(puzzle('g'))], [[], []]);

  finishAll('p');
  check('focus-3: re-solving purple breaks the whole chain', ['p', 'a', 'r'].map((n) => solved(puzzle(n))), [true, false, false]);
  finishAll('a', 'r', 'g');
  check('focus-3: all four connected at the same time', [['p', 'a', 'r', 'g'].map((n) => solved(puzzle(n))), C.focusComplete(level)], [[true, true, true, true], true]);
}
{
  const { puzzle, tiles, solveAs, finishAll } = start('focus-3');
  finishAll('p');
  tiles('a1', 'a2');
  check('focus-3: with purple right + bottom, amber follows', shapes(puzzle('a')), [['bottom+right', 6]]);
  solveAs('a', 'bottom+right');
  tiles('r1');
  solveAs('r2', 'left+top');
  puzzle('r').pieces.find((p) => p.puzzle === puzzle('r2')).visited = true;
  check('focus-3: with the wrong shape in that tile, rose cannot be solved', shapes(puzzle('r')), []);
}

// A box inside a small tile counts too: it may not depend on its own puzzle.
{
  const data = JSON.parse(JSON.stringify(LEVELS.find((l) => l.id === 'focus-2')));
  const tileCells = (cells, id) => cells.find((c) => c.id === id).puzzle.cells;
  tileCells(tileCells(data.puzzle.cells, 'p'), 'p1').push({ at: [1, 1], box: 'r' });
  let error = '';
  try { C.loadLevel(data); } catch (e) { error = e.message; }
  check('boxes inside small tiles that go in a circle are a loading error', /depends on its own puzzle/.test(error), true);
}

finish();
