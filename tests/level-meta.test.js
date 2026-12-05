// Checks the design of the meta tile prototype level "meta-1" (menu button
// Meta): four layers, every grid 3x3 but the 5x5 top, fewest moves per
// sub-puzzle, and that each puzzle needs its meta tile the way it is meant to:
//   Donor      - m1 is in the way: it connects only once m1 is out
//   Receiver   - a gap only a meta vertical (m1, or m2) fills
//   Full House - full, nothing slides: lift m2 to make room, drop it back elsewhere
//   Workshop   - the overview Courier (a meta tile) is in the way
//   Refit      - Hub (a meta overview) must move, and be changed inside (h2) into a corner
//   the top    - a gap only a meta straight fills (Courier, carried up from layer 2 to layer 4)
// Exchange has its own test: tests/level-meta-exchange.test.js.
// and that the C key solves the whole level.
// Run from the project folder: node tests/level-meta.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/debug.js');
require('../js/flow.js');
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

// --- Shape of the level ---
{
  const level = fresh();
  const all = [level.root, ...Object.values(level.puzzles)];
  check('meta-1 is the Meta menu button (set meta, Flow look)', [DATA.set, DATA.look, C.menuItems(new Set()).some((i) => i.set === 'meta' && i.label === 'Meta')], ['meta', 'flow-juice', true]);
  check('4 layers, the top 5x5, every other grid 3x3', [level.layers, level.root.size, all.every((p) => p === level.root || p.size === 3)], [4, 5, true]);
  // r1 and r2 sit straight inside Refit (a layer 3), and y1, y2 and the spare
  // inside Yard, so they are layer 2; Key sits on the top, so it is a layer 3.
  check('17 layer 1s, 12 layer 2s, 6 layer 3s, 1 top', [1, 2, 3, 4].map((n) => all.filter((p) => level.layerOf.get(p) === n).length), [17, 12, 6, 1]);
  check('on the top: Meta Test, Workshop, Exchange, Refit, Yard and Key',
    level.root.pieces.filter((p) => p.puzzle).map((p) => p.tileId).sort(), ['exchange', 'key', 'meta-a', 'refit', 'workshop', 'yard']);
  check('the level has meta points (the inventory shows)', level.hasMeta, true);
  const metaPuzzles = all.filter((p) => Object.values(p.pointTypes).includes('meta')).map((p) => level.tileOf.get(p).tileId);
  check('twelve meta tiles: m1, m2, Courier, Hub, Key, the spare, e1-e3, w1-w3', metaPuzzles.sort(),
    ['courier', 'e1', 'e2', 'e3', 'hub', 'key', 'm1', 'm2', 'spare', 'w1', 'w2', 'w3']);
  const swapPuzzles = all.filter((p) => Object.values(p.pointTypes).includes('swap')).map((p) => level.tileOf.get(p).tileId);
  check('Yard and its y1, y2 have swap points', swapPuzzles.sort(), ['y1', 'y2', 'yard']);
  check('only straights and corners', all.every((p) => p.pieces.every((x) => x.puzzle || /^(straight|corner)/.test(x.shape))), true);
  check('the game opens on m1', level.first, level.puzzles.m1);
}

// --- Fewest moves per sub-puzzle ---
const EXPECTED = {
  m1: { 'top+bottom': 2 },
  a: { 'right+left': 1 },
  b: { 'right+left': 2 },
  c: { 'right+left': 2 },
  d: { 'right+left': 2 },
  e: { 'bottom+left': 3 },
  m2: { 'top+bottom': 2 },
  f1: { 'right+left': 2 },
  k1: { 'right+left': 2 },
  k2: { 'right+left': 3 },
  r1: { 'top+right': 2 },
  r2: { 'top+right': 3 },
  h2: { 'right+left': 1, 'bottom+left': 4 }, // a straight is easy; Refit needs Hub as a corner
  y1: { 'right+left': 2 },
  y2: { 'top+left': 2 },
  spare: { 'right+left': 2 },
  key: { 'bottom+left': 2 },
};
Object.entries(EXPECTED).forEach(([id, shapes]) => {
  check(id + ': fewest moves', shapesOf(fresh().puzzles[id], 5), shapes);
});

// Completes the tiles inside an overview with their debug solutions (not its own moves).
function solveTilesOf(level, puzzle, starts) {
  puzzle.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(level, p.puzzle, starts);
    p.visited = true;
  });
}

// --- Donor: m1 is in the way ---
{
  const level = fresh();
  const donor = level.puzzles.donor;
  solveTilesOf(level, donor, C.recordStarts(level));
  const m1 = donor.cells[1][1];
  check('m1 is a meta tile once solved', C.isMetaTile(m1), true);
  check('Donor can\'t connect while m1 is in place (any number of slides)', shapesOf(donor, 6), {});
  C.liftTile(donor, m1, level.inventory);
  check('with m1 lifted out, Donor connects in 1 slide', shapesOf(donor, 4), { 'right+left': 1 });
}
{
  const level = fresh();
  const donor = level.puzzles.donor;
  solveTilesOf(level, donor, C.recordStarts(level));
  check('m1 can also just move aside, to [2,1]', C.moveMeta(donor, donor.cells[1][1], 2, 1), true);
  check('...then Donor connects in 1 slide', shapesOf(donor, 4), { 'right+left': 1 });
}

// --- Receiver: only a meta vertical fills the gap ---
{
  const level = fresh();
  const starts = C.recordStarts(level);
  const receiver = level.puzzles.receiver;
  solveTilesOf(level, receiver, starts);
  check('Receiver can\'t connect without m1', shapesOf(receiver, 6), {});
  const donor = level.puzzles.donor;
  solveTilesOf(level, donor, starts);
  C.liftTile(donor, donor.cells[1][1], level.inventory);
  C.dropTile(receiver, level.inventory, 0, 2, 1);
  check('with m1 dropped into the gap at [2,1], Receiver connects in 1 slide', shapesOf(receiver, 4), { 'bottom+left': 1 });
}
{
  // m2 (from Full House) is a vertical too: it fits Receiver's gap just as well.
  const level = fresh();
  const starts = C.recordStarts(level);
  const receiver = level.puzzles.receiver;
  solveTilesOf(level, receiver, starts);
  const house = level.puzzles['full-house'];
  solveTilesOf(level, house, starts);
  C.liftTile(house, tileIn(house, 'm2'), level.inventory);
  C.dropTile(receiver, level.inventory, 0, 2, 1);
  check('m2 fits Receiver\'s gap too (meta tiles of one shape are interchangeable)', shapesOf(receiver, 4), { 'bottom+left': 1 });
}

// --- Meta Test (meta-a, the old top) needs both overviews ---
{
  const level = fresh();
  const starts = C.recordStarts(level);
  const metaA = level.puzzles['meta-a'];
  C.debugSolve(level, level.puzzles.donor, starts);
  metaA.cells[1][0].visited = true;
  check('with Donor connected but Receiver not, Meta Test can\'t connect', shapesOf(metaA, 6), {});
  C.debugSolve(level, level.puzzles.receiver, starts);
  metaA.cells[0][1].visited = true;
  check('with both connected, Meta Test connects in 2 slides', shapesOf(metaA, 4), { 'bottom+left': 2 });
  check('m1 sits in Receiver, Donor no longer holds it', [level.parentOf.get(level.puzzles.m1), !!tileIn(level.puzzles.donor, 'm1')], [level.puzzles.receiver, false]);
}

// --- Full House: full, so nothing moves until m2 is lifted ---
{
  const level = fresh();
  const house = level.puzzles['full-house'];
  solveTilesOf(level, house, C.recordStarts(level));
  const m2 = tileIn(house, 'm2');
  check('Full House has no empty cell', [0, 1, 2].every((r) => [0, 1, 2].every((c) => !C.isEmpty(house, r, c))), true);
  check('...so nothing can slide', house.pieces.some((p) => Object.keys(C.DIRS).some((d) => C.canMove(house, p, d))), false);
  check('m2 is a meta tile once solved', C.isMetaTile(m2), true);
  C.liftTile(house, m2, level.inventory);
  check('with m2 lifted out, it still can\'t connect by sliding alone', shapesOf(house, 6), {});
  check('f1 slides left and the corner slides down', play(house, [[1, 1, 'left'], [0, 1, 'down']]), true);
  check('...and m2 dropped into the new gap at [0,1] connects it', [!!C.dropTile(house, level.inventory, 0, 0, 1), C.getConnections(house).joinedPoints], [true, ['top', 'left']]);
}

// --- Workshop: Courier (a whole overview) is in the way ---
{
  const level = fresh();
  const workshop = level.puzzles.workshop;
  solveTilesOf(level, workshop, C.recordStarts(level));
  const courier = tileIn(workshop, 'courier');
  check('Courier (an overview) is a meta tile once solved', [C.isMetaTile(courier), level.layerOf.get(courier.puzzle)], [true, 2]);
  check('Workshop can\'t connect while Courier is in place', shapesOf(workshop, 6), {});
  C.liftTile(workshop, courier, level.inventory);
  check('with Courier lifted out, Workshop connects in 3 slides', shapesOf(workshop, 5), { 'top+left': 3 });
}

// --- Refit: Hub must move, and be changed inside ---
{
  // Hub solved the easy way: h2 a straight, then Hub's top straight slides down.
  const level = fresh();
  const starts = C.recordStarts(level);
  const refit = level.puzzles.refit;
  const hubPuzzle = level.puzzles.hub;
  ['r1', 'r2'].forEach((id) => C.debugSolve(level, level.puzzles[id], starts));
  check('h2 the easy way: 1 slide', play(level.puzzles.h2, [[0, 1, 'down']]), true);
  hubPuzzle.pieces.forEach((p) => (p.visited = true));
  check('then Hub is a straight in 1 slide', [play(hubPuzzle, [[0, 2, 'down']]), C.getConnections(hubPuzzle).joinedPoints.sort()], [true, ['left', 'right']]);
  refit.pieces.forEach((p) => (p.visited = true));
  const hub = tileIn(refit, 'hub');
  check('Hub is a meta tile', C.isMetaTile(hub), true);
  check("Refit can't connect while Hub sits in [1,2]", shapesOf(refit, 6), {});
  C.moveMeta(refit, hub, 0, 2);
  check('...nor with the straight Hub moved to [0,2]', shapesOf(refit, 6), {});
  check('h2 re-solved from where it is becomes a corner', Object.keys(shapesOf(level.puzzles.h2, 6)).includes('bottom+left'), true);
  C.debugSolve(level, level.puzzles.hub, starts); // h2 as a corner, Hub's vertical slides left
  check('...then Hub is a left + bottom corner', C.getConnections(hubPuzzle).joinedPoints.sort(), ['bottom', 'left']);
  check('...and Refit connects in 2 slides', shapesOf(refit, 4), { 'top+right': 2 });
}
{
  const level = fresh();
  const refit = level.puzzles.refit;
  C.debugSolve(level, level.puzzles.hub, C.recordStarts(level));
  refit.pieces.forEach((p) => (p.visited = true));
  check('even as a corner, Hub must move out of [1,2]', shapesOf(refit, 6), {});
}

// --- Yard: full, so the spare must be lifted, Key dropped, and swapped into place ---
{
  const level = fresh();
  const starts = C.recordStarts(level);
  const yard = level.puzzles.yard;
  ['y1', 'y2', 'spare', 'key'].forEach((id) => C.debugSolve(level, level.puzzles[id], starts));
  yard.pieces.forEach((p) => (p.visited = true));
  level.root.pieces.forEach((p) => (p.visited = true));
  check('Yard has no empty cell', [0, 1, 2].every((r) => [0, 1, 2].every((c) => !C.isEmpty(yard, r, c))), true);
  check("by swaps alone it can't connect", shapesOf(yard, 5), {});
  const key = tileIn(level.root, 'key');
  check("Key is a meta tile, in Workshop's way on the top", [C.isMetaTile(key), key.row, key.col], [true, 3, 3]);
  check("Key can't be dropped in Yard while it is full",
    [C.liftTile(level.root, key, level.inventory) >= 0, C.canDrop(yard, level.inventory, 0, 0, 0)], [true, false]);
  const spare = tileIn(yard, 'spare');
  check('the spare (a meta straight) lifts out, making a gap at [0,0]', [C.liftTile(yard, spare, level.inventory) >= 0, C.isEmpty(yard, 0, 0)], [true, true]);
  C.dropTile(yard, level.inventory, level.inventory.findIndex((t) => t && t.tileId === 'key'), 0, 0);
  C.relink(level);
  check('Key dropped in the gap: Yard connects in 3 swaps (one swaps Key into [1,1])', shapesOf(yard, 4), { 'right+left': 3 });
  check('...and Key is a layer 2 tile now', level.layerOf.get(level.puzzles.key), 2);
}

// --- The top (5x5): needs all five layer 3s, and a meta straight in its gap ---
const SOLVE_ALL = ['meta-a', 'workshop', 'exchange', 'refit', 'yard'];
{
  const level = fresh();
  const starts = C.recordStarts(level);
  SOLVE_ALL.forEach((id) => C.debugSolve(level, level.puzzles[id], starts));
  level.root.pieces.forEach((p) => { if (p.puzzle) p.visited = true; });
  check('Courier and the spare wait in the inventory, Key is in Yard',
    [['courier', 'spare'].every((id) => level.inventory.some((t) => t && t.tileId === id)), level.parentOf.get(level.puzzles.key)], [true, level.puzzles.yard]);
  check('Yard is a swap tile on the top', C.tileType(tileIn(level.root, 'yard')), 'swap');
  check("without a straight in the gap the top can't connect", shapesOf(level.root, 7), {});
  C.dropTile(level.root, level.inventory, level.inventory.findIndex((t) => t && t.tileId === 'courier'), 3, 2);
  C.relink(level);
  check('with Courier dropped into the gap at [3,2], the top connects in 5 slides and 1 swap', shapesOf(level.root, 7), { 'right+left': 6 });
  check('Courier carried up to layer 4 is numbered again: Courier layer 3, k1 layer 2',
    [level.layerOf.get(level.puzzles.courier), level.layerOf.get(level.puzzles.k1), level.layers], [3, 2, 4]);
}
SOLVE_ALL.forEach((left) => {
  const level = fresh();
  const starts = C.recordStarts(level);
  SOLVE_ALL.filter((id) => id !== left).forEach((id) => C.debugSolve(level, level.puzzles[id], starts));
  level.root.pieces.forEach((p) => { if (p.puzzle) p.visited = true; });
  const key = tileIn(level.root, 'key');
  if (key) { C.debugSolve(level, level.puzzles.key, starts); C.liftTile(level.root, key, level.inventory); }
  C.dropTile(level.root, level.inventory, level.inventory.findIndex((t) => t && t.tileId === 'courier'), 3, 2);
  C.relink(level);
  check("without " + left + " connected, the top can't connect even with Courier", shapesOf(level.root, 7), {});
});

// --- The C key solves the whole level from the start ---
{
  const level = fresh();
  let error = '';
  try { C.debugSolve(level, level.root, C.recordStarts(level)); } catch (e) { error = e.message; }
  check('C solves the whole level', [error, C.getConnections(level.root).solved], ['', true]);
  check('...with the inventory empty again', level.inventory, [null, null, null]);
}

finish();
