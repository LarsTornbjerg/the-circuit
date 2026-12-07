// The 3-layer Rotation level `rotation-2` (menu button Rotation). Pieces never
// move, so every way to turn them can be tried. Run: node tests/level-rotation-3.test.js
global.window = global;
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/levels.js');
require('../js/debug.js');
const { check, finish } = require('./check.js');
const C = window.Circuit;

const DATA = C.LEVELS.find((l) => l.id === 'rotation-2');
const level = C.loadLevel(DATA);
const at = (puzzle) => (puzzle === level.root ? 'top' : level.tileOf.get(puzzle).tileId);
const puzzles = [level.root, ...level.tileOf.keys()];
const byId = new Map(puzzles.map((p) => [at(p), p]));
const starts = C.recordStarts(level);

check('three layers, 13 puzzles', [level.layers, puzzles.length], [3, 13]);
check('it opens on the first small puzzle', at(level.first), 'a1');
check('every grid is 3x3', puzzles.every((p) => p.size === 3), true);
check('every point is green', puzzles.every((p) => p.points.every((s) => p.pointTypes[s] === 'rotate')), true);
check('every piece turns', puzzles.every((p) => p.pieces.every((x) => x.puzzle || x.type === 'rotate')), true);
check('only straights and corners', puzzles.every((p) => p.pieces.every((x) => x.puzzle || /^(straight|corner)/.test(x.shape))), true);

// Every way to turn what is in a puzzle. A piece is a set of sides; a tile is
// one of the shapes its inner puzzle can make (shapes), turned any way.
// Returns Map("joined sides" -> fewest pieces and tiles that have to be turned).
const turnSides = (sides, n) => { for (let i = 0; i < n; i++) sides = sides.map((s) => C.CLOCKWISE[s]); return sides; };
const key = (sides) => C.SIDES.filter((s) => sides.includes(s)).join('+');
const memo = new Map();
function solutions(puzzle, shapesOf) {
  const options = puzzle.pieces.map((piece) => {
    const bases = piece.puzzle ? shapesOf(piece) : [C.SHAPES[piece.shape]];
    const seen = new Map(); // sides -> { sides, turned }
    bases.forEach((base) => [0, 1, 2, 3].forEach((n) => {
      const sides = turnSides(base, n);
      if (!seen.has(key(sides))) seen.set(key(sides), { sides, turned: n === 0 ? 0 : 1 });
    }));
    return [...seen.values()];
  });
  const result = new Map();
  const mock = { size: puzzle.size, points: puzzle.points, pointTypes: puzzle.pointTypes, cells: [], pieces: [] };
  puzzle.cells.forEach((row) => mock.cells.push(row.map(() => null)));
  const copies = puzzle.pieces.map((p, i) => {
    const copy = { id: i, row: p.row, col: p.col, shape: 'mock' + i };
    mock.cells[p.row][p.col] = copy;
    mock.pieces.push(copy);
    return copy;
  });
  (function walk(i, turned) {
    if (i === copies.length) {
      const joined = C.getConnections(mock).joinedPoints;
      if (!joined.length) return;
      const k = key(joined);
      if (!result.has(k) || turned < result.get(k)) result.set(k, turned);
      return;
    }
    options[i].forEach((o) => {
      C.SHAPES['mock' + i] = o.sides;
      walk(i + 1, turned + o.turned);
    });
  })(0, 0);
  puzzle.pieces.forEach((p, i) => delete C.SHAPES['mock' + i]);
  return result;
}
// The shapes a tile can have: one for every set of sides its puzzle can join.
const shapesOf = (tile) => [...all(tile.puzzle).keys()].map((k) => k.split('+'));
function all(puzzle) {
  if (!memo.has(puzzle)) memo.set(puzzle, solutions(puzzle, shapesOf));
  return memo.get(puzzle);
}
const found = (id) => Object.fromEntries([...all(byId.get(id))].sort());

check('nothing starts connected', puzzles.filter((p) => p.pieces.every((x) => !x.puzzle)).filter((p) => C.getConnections(p).solved).map(at), []);
const SMALL = {
  a1: { 'right+left': 2 }, a2: { 'top+left': 2 }, a3: { 'top+bottom': 3 },
  b1: { 'right+left': 4 }, b2: { 'bottom+left': 4 }, b3: { 'top+bottom': 1, 'top+right': 3 },
  c1: { 'top+bottom': 5, 'top+left': 1 }, c2: { 'right+left': 5 }, c3: { 'top+right': 6 },
};
Object.entries(SMALL).forEach(([id, want]) => check(id + ': its shapes and fewest turns', found(id), Object.fromEntries(Object.entries(want).sort())));

check('spin is only a right + bottom corner', Object.keys(found('spin')), ['right+bottom']);
check('detours is only a vertical', Object.keys(found('detours')), ['top+bottom']);
check('switchback is only a left + bottom corner', Object.keys(found('switchback')), ['bottom+left']);
check('the top connects left to right', Object.keys(found('top')), ['right+left']);

// The twists: with only the easy shape, the overview can't be connected.
const without = (id, twist, shape) => solutions(byId.get(id), (t) => (t.tileId === twist ? [shape] : shapesOf(t))).size;
check('detours needs b3 as a corner', without('detours', 'b3', ['top', 'bottom']), 0);
check('switchback needs c1 as a vertical', without('switchback', 'c1', ['top', 'left']), 0);

// Pressing C (the stored solutions) completes the whole level.
C.debugSolve(level, level.root, starts);
check('the debug solutions complete every puzzle', puzzles.filter((p) => !C.getConnections(p).solved).map(at), []);

finish();
