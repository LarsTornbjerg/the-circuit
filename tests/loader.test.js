// Checks the level loader on the real levels and on broken level data.
// Run from the project folder: node tests/loader.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
const LEVELS = require('./load-levels');
const C = window.Circuit;

const { check, finish } = require('./check');

// Returns the error message loadLevel throws, or 'no error'.
function errorOf(data) {
  try {
    C.loadLevel(data);
    return 'no error';
  } catch (e) {
    return e.message;
  }
}

// A small valid level to break in different ways.
function level(subCells) {
  return {
    id: 'demo',
    firstPuzzle: 'a',
    puzzle: {
      points: ['left', 'right'],
      cells: [{ at: [2, 0], id: 'a', puzzle: { points: ['top', 'bottom'], cells: subCells } }],
    },
  };
}

// --- Every level in js/levels.js loads ---
LEVELS.forEach((data) => check('loads ' + data.id, errorOf(data), 'no error'));

// --- Level 1 has the shape we expect ---
const l1 = C.loadLevel(LEVELS[0]);
check('level 1 id', l1.id, 'level-1');
check('level 1 sub-puzzles', Object.keys(l1.puzzles),
  ['overview-1', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'overview-2', 'h', 'i', 'j', 'k', 'l',
    'overview-3', 'm', 'n', 'o', 'p', 'overview-4', 'q', 'r', 's', 't']);
check('level 1 opens on puzzle a', l1.first === l1.puzzles.a, true);
const ov1 = l1.puzzles['overview-1'];
check('puzzle a sits in the first overview', l1.parentOf.get(l1.first) === ov1, true);
check('the first overview sits in layer 3', l1.parentOf.get(ov1) === l1.root, true);
check('layer 3 has no parent', l1.parentOf.has(l1.root), false);
check('first overview points', ov1.points, ['left', 'right']);
check('tile a sits at [2, 0] of the first overview', [ov1.cells[2][0].row, ov1.cells[2][0].col], [2, 0]);
check('puzzle a has eight pieces', l1.first.pieces.length, 8);
check('puzzle a has points left, right and bottom', l1.first.points, ['left', 'right', 'bottom']);
check('tile a starts unpowered, with no openings', C.openingsOf(ov1.cells[2][0]), []);

// --- Visited at the start ---
const visited = (id) => l1.tileOf.get(l1.puzzles[id]).visited;
check('tile a starts visited', visited('a'), true);
check('the first overview starts visited (the game starts inside it)', visited('overview-1'), true);
check('tile b starts unvisited', visited('b'), false);
check('the swap overview starts unvisited', visited('overview-2'), false);

// --- Layer numbers and names ---
check('level 1 has three layers', l1.layers, 3);
check('sub-puzzle a is layer 1, the overviews layer 2, the top layer 3',
  [l1.layerOf.get(l1.first), l1.layerOf.get(ov1), l1.layerOf.get(l1.puzzles['overview-2']), l1.layerOf.get(l1.root)], [1, 2, 2, 3]);
check('every puzzle has a name', [l1.root, ...Object.values(l1.puzzles)].every((p) => p.name !== ''), true);
check('names are read from the level', [l1.root.name, ov1.name], ['Level 1', 'First Circuit']);

// --- Nesting goes deeper than two layers ---
const deep = C.loadLevel({
  id: 'deep',
  firstPuzzle: 'inner',
  puzzle: { cells: [{ at: [0, 0], id: 'outer', puzzle: { cells: [{ at: [1, 1], id: 'inner', puzzle: { cells: [] } }] } }] },
});
check('three layers load', Object.keys(deep.puzzles), ['outer', 'inner']);
check('every tile above the first puzzle starts visited', deep.tileOf.get(deep.puzzles.outer).visited, true);

// Four layers: the code doesn't assume three.
const four = C.loadLevel({
  id: 'four',
  firstPuzzle: 'p1',
  puzzle: {
    cells: [
      { at: [0, 0], id: 'big1', puzzle: { cells: [{ at: [0, 0], id: 'mid1', puzzle: { cells: [{ at: [0, 0], id: 'p1', puzzle: {} }] } }] } },
      { at: [0, 1], id: 'big2', puzzle: { cells: [{ at: [0, 0], id: 'mid2', puzzle: { cells: [{ at: [0, 0], id: 'p2', puzzle: {} }] } }] } },
    ],
  },
});
check('four layers: big1 and mid1 start visited',
  [four.tileOf.get(four.puzzles.big1).visited, four.tileOf.get(four.puzzles.mid1).visited], [true, true]);
check('four layers: p1 is layer 1, the top is layer 4', [four.layers, four.layerOf.get(four.puzzles.p1), four.layerOf.get(four.root)], [4, 1, 4]);
check('four layers: big2 starts unvisited', four.tileOf.get(four.puzzles.big2).visited, false);

// --- Broken data gives a clear error ---
check('unknown piece', errorOf(level([{ at: [0, 2], piece: 'zigzag' }])),
  'puzzle "a": unknown piece "zigzag" at 0,2');
check('cell outside the grid', errorOf(level([{ at: [5, 0], piece: 'cross' }])),
  'puzzle "a" cell: [5,0] is not a cell in a 5x5 grid');
check('two pieces in one cell', errorOf(level([{ at: [1, 1], piece: 'cross' }, { at: [1, 1], piece: 'cross' }])),
  'puzzle "a": cell 1,1 is already taken');
check('piece and puzzle in one cell', errorOf(level([{ at: [1, 1], piece: 'cross', puzzle: {} }])),
  'puzzle "a": cell 1,1 has both a piece and a puzzle');
check('unknown point', errorOf({ ...level([]), puzzle: { points: ['north'], cells: [] } }),
  'level "demo": unknown point "north"');
check('missing firstPuzzle', errorOf({ ...level([]), firstPuzzle: 'z' }),
  'level "demo": firstPuzzle "z" is not in the level');
check('sub-puzzle without id', errorOf({ id: 'x', firstPuzzle: 'a', puzzle: { cells: [{ at: [0, 0], puzzle: {} }] } }),
  'level "x": the puzzle at 0,0 needs an id');
check('two puzzles with the same id', errorOf({
  id: 'x', firstPuzzle: 'a',
  puzzle: { cells: [{ at: [0, 0], id: 'a', puzzle: {} }, { at: [0, 1], id: 'a', puzzle: {} }] },
}), 'Two puzzles share the id "a"');

finish();
