// Checks the design of Exchange, the layer 3 puzzle in the Meta level
// ("meta-1", menu button Meta) where West and East trade meta tiles: fewest
// moves per sub-puzzle, and the three ideas it is built on:
//   1. several meta tiles of different shapes: West needs East's tiles and East
//      needs West's, each in one particular cell
//   2. w2 leaves East as a straight, but West needs it re-solved as a corner
//   3. the inventory runs out, softened: each has a parking cell, so one round trip is enough
// and that the C key solves it. (tests/level-meta.test.js checks the rest of the level.)
// Run from the project folder: node tests/level-meta-exchange.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;
const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'meta-1');
const fresh = () => C.loadLevel(DATA);
const shapesOf = (puzzle, maxMoves) => {
  const result = {};
  Object.entries(search(puzzle, { maxMoves })).forEach(([shape, r]) => { if (r.moves) result[shape] = r.moves; });
  return result;
};
const play = (puzzle, moves) => moves.every(([r, c, dir]) => C.movePiece(puzzle, puzzle.cells[r][c], dir));
const tileIn = (puzzle, id) => puzzle.pieces.find((p) => p.tileId === id);
const slotOf = (level, id) => level.inventory.findIndex((t) => t && t.tileId === id);

// A level where every meta tile in Exchange is solved the plain way: the e's
// and w1, w3 with their debug solutions, w2 as a straight (its 1 move), all visited.
function prepared() {
  const level = fresh();
  const starts = C.recordStarts(level);
  ['e1', 'e2', 'e3', 'w1', 'w3'].forEach((id) => C.debugSolve(level, level.puzzles[id], starts));
  play(level.puzzles.w2, [[1, 2, 'left']]);
  ['west', 'east'].forEach((id) => level.puzzles[id].pieces.forEach((p) => (p.visited = true)));
  return { level, starts, west: level.puzzles.west, east: level.puzzles.east };
}

// --- Shape of Exchange ---
{
  const level = fresh();
  const exchange = level.puzzles.exchange;
  // The puzzles inside Exchange: its tiles, and their tiles.
  const inside = Object.values(level.puzzles).filter((p) =>
    level.parentOf.get(p) === exchange || level.parentOf.get(level.parentOf.get(p)) === exchange);
  check('Exchange is a 3x3 layer 3 inside Meta World', [level.layerOf.get(exchange), level.parentOf.get(exchange), exchange.size], [3, level.root, 3]);
  check('it holds West and East, and six meta tiles: e1-e3 and w1-w3',
    inside.map((p) => level.tileOf.get(p).tileId).sort(), ['e1', 'e2', 'e3', 'east', 'w1', 'w2', 'w3', 'west']);
  check('the six are the meta tiles',
    inside.filter((p) => Object.values(p.pointTypes).includes('meta')).map((p) => level.tileOf.get(p).tileId).sort(), ['e1', 'e2', 'e3', 'w1', 'w2', 'w3']);
  check('only straights and corners', [exchange, ...inside].every((p) => p.pieces.every((x) => x.puzzle || /^(straight|corner)/.test(x.shape))), true);
  check('West and East start with every route cell full', [[[1, 0], [1, 1], [2, 1]].every(([r, c]) => !C.isEmpty(level.puzzles.west, r, c)), [[1, 0], [0, 0], [0, 1]].every(([r, c]) => !C.isEmpty(level.puzzles.east, r, c))], [true, true]);
}

// --- Fewest moves per sub-puzzle ---
const EXPECTED = {
  e1: { 'top+left': 2 },
  e2: { 'right+bottom': 2 },
  e3: { 'top+left': 2 },
  w1: { 'right+left': 2 },
  w2: { 'top+bottom': 1, 'bottom+left': 4 }, // a straight is easy; West needs the corner
  w3: { 'top+bottom': 1 },
};
Object.entries(EXPECTED).forEach(([id, shapes]) => {
  check(id + ': fewest moves', shapesOf(fresh().puzzles[id], 5), shapes);
});

// --- Idea 1: West and East can't connect with their own tiles ---
{
  const { west, east } = prepared();
  check('West, full of East\'s corners, can\'t connect', shapesOf(west, 4), {});
  check('East, full of West\'s tiles, can\'t connect', shapesOf(east, 4), {});
}

// --- Idea 3, softened: a parking cell in each, so a full inventory never blocks ---
{
  const { level, west, east } = prepared();
  check('West parks at [0,2], East at [2,2]: empty, walled in', [C.isEmpty(west, 0, 2), C.isEmpty(east, 2, 2)], [true, true]);
  ['e1', 'e2', 'e3'].forEach((id) => C.liftTile(west, tileIn(west, id), level.inventory));
  check('all three of West\'s tiles fill the inventory', level.inventory.map((t) => t.tileId), ['e1', 'e2', 'e3']);
  check('...in East nothing can be lifted yet (no free slot)', east.pieces.some((p) => C.canLift(east, p, level.inventory)), false);
  check('...but a tile can be dropped in the parking cell', C.canDrop(east, level.inventory, 0, 2, 2), true);
}
{
  // A tile parked off the route doesn't change what West or East can connect.
  const { level, west, east } = prepared();
  C.liftTile(west, tileIn(west, 'e1'), level.inventory);
  C.dropTile(west, level.inventory, slotOf(level, 'e1'), 0, 2);
  C.liftTile(east, tileIn(east, 'w1'), level.inventory);
  C.dropTile(east, level.inventory, slotOf(level, 'w1'), 2, 2);
  check('parked tiles don\'t help West or East connect', [shapesOf(west, 3), shapesOf(east, 3)], [{}, {}]);
}

// --- The exchange in one round trip: West, East, West (ideas 1 and 2) ---
{
  const { level, starts, west, east } = prepared();
  const lift = (puzzle, id) => C.liftTile(puzzle, tileIn(puzzle, id), level.inventory) >= 0;
  const drop = (puzzle, id, row, col) => !!C.dropTile(puzzle, level.inventory, slotOf(level, id), row, col);
  const move = (puzzle, id, row, col) => C.moveMeta(puzzle, tileIn(puzzle, id), row, col);
  const steps = [
    // West: lift all three corners.
    () => lift(west, 'e1'), () => lift(west, 'e2'), () => lift(west, 'e3'),
    // East: park one, lift the tile in its way, move the parked one into place.
    () => drop(east, 'e1', 2, 2), () => lift(east, 'w1'), () => move(east, 'e1', 1, 0),
    () => drop(east, 'e2', 2, 2), () => lift(east, 'w2'), () => move(east, 'e2', 0, 0),
    () => drop(east, 'e3', 2, 2), () => lift(east, 'w3'), () => move(east, 'e3', 0, 1),
    // West again: drop all three.
    () => drop(west, 'w1', 1, 0), () => drop(west, 'w2', 1, 1), () => drop(west, 'w3', 2, 1),
  ];
  const results = steps.map((step) => { const ok = step(); C.relink(level); return ok; });
  check('the plan: every lift, drop and move is allowed with 3 slots', results.every(Boolean), true);
  check('...and the inventory never needed more than 3 slots', level.inventory.length, 3);
  check('East connects (e1, e2, e3 in place)', C.getConnections(east).joinedPoints.sort(), ['left', 'top']);
  check('West doesn\'t, while w2 is a straight', C.getConnections(west).solved, false);
  const w2 = level.puzzles.w2;
  check('w2, now in West, can be entered: it is one layer down from West', level.parentOf.get(w2), west);
  check('re-solved from where it is, w2 becomes a left + bottom corner', Object.keys(shapesOf(w2, 6)).includes('bottom+left'), true);
  C.debugSolve(level, w2, starts);
  check('...and then West connects', C.getConnections(west).joinedPoints.sort(), ['bottom', 'left']);
  check('the inventory is empty again', level.inventory, [null, null, null]);
}

// --- Exchange needs both West and East connected ---
{
  const level = fresh();
  const starts = C.recordStarts(level);
  const exchange = level.puzzles.exchange;
  exchange.pieces.forEach((p) => { if (p.puzzle) p.visited = true; });
  check('with neither connected, Exchange can\'t connect', shapesOf(exchange, 6), {});
  C.debugSolve(level, level.puzzles.west, starts);
  check('with West connected, it still can\'t', shapesOf(exchange, 6), {});
  C.debugSolve(level, level.puzzles.east, starts);
  check('with West and East connected, Exchange connects in 4 slides', shapesOf(exchange, 5), { 'right+left': 4 });
}

// --- The C key ---
{
  const level = fresh();
  let error = '';
  try { C.debugSolve(level, level.puzzles.exchange, C.recordStarts(level)); } catch (e) { error = e.message; }
  check('C solves Exchange', [error, C.getConnections(level.puzzles.exchange).solved], ['', true]);
  check('...with the inventory empty again', level.inventory, [null, null, null]);
}
{
  // Pressing C in East first, then West, then Exchange (another order).
  const level = fresh();
  const starts = C.recordStarts(level);
  let error = '';
  try {
    C.debugSolve(level, level.puzzles.east, starts);
    C.debugSolve(level, level.puzzles.west, starts);
    C.debugSolve(level, level.puzzles.exchange, starts);
  } catch (e) { error = e.message; }
  check('C works in East first, then West, then Exchange', [error, C.getConnections(level.puzzles.exchange).solved], ['', true]);
}

finish();
