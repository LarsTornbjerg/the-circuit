// Checks the design of the 3x3 level set (milestones 13 and 18, level "mini-1"):
// every grid is 3x3, the fewest moves in the comments in js/levels.js, the
// twist tiles (a, f, i, l, o, r), that layer 3 needs a swap with mini-1,
// the connector types per layer, that layer 4 needs its rotation tile turned
// and that layer 5's straight path to the swap point never lights.
// Run from the project folder: node tests/level-mini.test.js  (a few seconds)
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search, couldEverConnect } = require('./search');
const C = window.Circuit;

const { check, finish } = require('./check');

// A swap overview: every one of its points is a swap point, so its tile swaps once connected.
const isSwapPuzzle = (puzzle) => Object.values(puzzle.pointTypes).every((t) => t === 'swap');

const DATA = LEVELS.find((l) => l.id === 'mini-1');
const fresh = () => C.loadLevel(DATA);

// --- It is the 3x3 set, and every grid in it is 3x3 ---
check('mini-1 is archived out of the menu (set mini-old)', DATA.set, 'mini-old');
{
  const level = fresh();
  const all = [level.root, ...Object.values(level.puzzles)];
  check('mini-1 has 5 layers', level.layers, 5);
  check('every puzzle in mini-1 is 3x3 (' + all.length + ' puzzles)', all.every((p) => p.size === 3), true);
  const perLayer = [1, 2, 3, 4, 5].map((n) => all.filter((p) => level.layerOf.get(p) === n).length);
  check('mini-1 has 20 sub-puzzles, 6 overviews, 2 layer 3s, 1 layer 4 and 1 layer 5', perLayer, [20, 6, 2, 1, 1]);
  check('layer-3a and layer-3b are layer 3, layer-4 is layer 4',
    ['layer-3a', 'layer-3b', 'layer-4'].map((id) => level.layerOf.get(level.puzzles[id])), [3, 3, 4]);
  const swaps = ['mini-2', 'mini-4'].map((id) => isSwapPuzzle(level.puzzles[id]));
  check('mini-2 and mini-4 are swap overviews', swaps, [true, true]);
}

// Fewest moves to each shape, from a fresh copy of the puzzle.
//   for puzzles with tiles, every tile is first completed with its debug solution
function fewest(id, maxMoves) {
  const level = fresh();
  const puzzle = id === 'top' ? level.root : level.puzzles[id];
  const starts = C.recordStarts(level);
  puzzle.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(level, p.puzzle, starts);
    p.visited = true;
  });
  const result = {};
  Object.entries(search(puzzle, { maxMoves })).forEach(([shape, r]) => { if (r.moves) result[shape] = r.moves; });
  return result;
}

// --- Fewest moves, as the comments in js/levels.js say ---
const EXPECTED = {
  a: { 'right+left': 2, 'bottom+left': 3 },
  b: { 'top+right': 2 },
  c: { 'right+left': 3 },
  d: { 'top+left': 4 },
  e: { 'right+bottom': 5 },
  f: { 'right+left': 1, 'bottom+left': 2 },
  g: { 'top+left': 2 },
  h: { 'right+bottom': 3 },
  i: { 'top+bottom': 2, 'top+right': 4 },
  j: { 'top+bottom': 3 },
  k: { 'right+left': 4 },
  l: { 'right+left': 1, 'right+bottom': 2 },
  m: { 'right+left': 3 },
  n: { 'top+bottom': 4 },
  'mini-1': { 'right+left': 3 },
  'mini-2': { 'bottom+left': 3 },
  'mini-3': { 'top+right': 4 },
  'mini-4': { 'right+bottom': 3 },
  'layer-3a': { 'right+left': 5 },
  // The rotation part (milestone 18): only turns.
  o: { 'right+left': 2, 'bottom+left': 3 },
  p: { 'top+bottom': 3 },
  q: { 'top+right': 4 },
  r: { 'top+bottom': 3, 'top+left': 4 },
  s: { 'right+left': 4 },
  t: { 'bottom+left': 5 },
  'mini-5': { 'right+left': 4 },
  'mini-6': { 'top+left': 5 },
  'layer-3b': { 'top+right': 3 },
  'layer-4': { 'right+left': 5 },
  top: { 'top+left': 4 },
};
Object.entries(EXPECTED).forEach(([id, shapes]) => {
  // One more move than the hardest shape, to show nothing else turns up.
  check(id + ': fewest moves', fewest(id, Math.max(...Object.values(shapes)) + 1), shapes);
});

// --- The twists ---
// Each overview has one tile whose easiest shape is a straight. With that
// straight, no arrangement of the overview's pieces can ever connect it, so
// the player has to go back and re-solve the tile into its corner.
//   tile     - the twist tile
//   easy     - its moves to the straight
//   overview - the overview it sits in
//   corner   - the shape the overview needs
function checkTwist(tile, easy, overview, corner) {
  const level = fresh();
  const starts = C.recordStarts(level);
  const ov = level.puzzles[overview];
  ov.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(level, p.puzzle, starts);
    p.visited = true;
  });
  // Put the twist tile back and solve it the easy way.
  const twist = level.puzzles[tile];
  const backup = C.DEBUG_SOLUTIONS['mini-1'][tile];
  C.DEBUG_SOLUTIONS['mini-1'][tile] = easy;
  C.debugSolve(level, twist, starts);
  C.DEBUG_SOLUTIONS['mini-1'][tile] = backup;
  check(tile + ': its easy shape is a straight', C.getConnections(twist).joinedPoints.length, 2);

  // Where pieces could ever be: anywhere not blocked in a sliding overview,
  // only the occupied cells in a swap overview (swaps never fill an empty cell).
  const cells = [];
  const swaps = isSwapPuzzle(ov);
  for (let r = 0; r < ov.size; r++) {
    for (let c = 0; c < ov.size; c++) {
      if (swaps ? ov.cells[r][c] : !C.isBlocked(ov, r, c)) cells.push([r, c]);
    }
  }
  check(overview + ': can never connect while ' + tile + ' is a straight', couldEverConnect(ov, ov.pieces, cells), false);

  // From the straight, the corner can still be reached.
  check(tile + ': from the straight it re-solves into ' + corner, corner in search(twist, { maxMoves: 6 }), true);
}
checkTwist('a', [[0, 1, 'right'], [0, 2, 'down']], 'mini-1', 'bottom+left');
checkTwist('f', [[1, 1, 2, 1]], 'mini-2', 'bottom+left');
checkTwist('i', [[1, 1, 'right'], [1, 0, 'right']], 'mini-3', 'top+right');
checkTwist('l', [[1, 2, 0, 1]], 'mini-4', 'right+bottom');

// --- Layer 3 needs a swap with mini-1 ---
{
  const level = fresh();
  const top = level.puzzles['layer-3a'];
  const ov1 = level.tileOf.get(level.puzzles['mini-1']);
  C.debugSolve(level, top, C.recordStarts(level)); // completes every overview, then plays layer 3
  check('the debug solution connects layer 3', C.getConnections(top).joinedPoints, ['right', 'left']);
  check('mini-1 ends on the path at [0, 1]', [ov1.row, ov1.col], [0, 1]);
}
{
  // At the start mini-1 is walled in: it can't slide anywhere, even with
  // every overview completed (so every tile is powered).
  const start = fresh();
  const starts = C.recordStarts(start);
  const layer3 = start.puzzles['layer-3a'];
  layer3.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(start, p.puzzle, starts);
    p.visited = true;
  });
  const ov1Start = start.tileOf.get(start.puzzles['mini-1']);
  check('mini-1 starts at [0, 2] and cannot slide',
    [ov1Start.row, ov1Start.col, ['up', 'down', 'left', 'right'].some((d) => C.canMove(layer3, ov1Start, d))], [0, 2, false]);
  // Searching every position (there are few in a 3x3 grid) without ever
  // swapping mini-1 never connects layer 3.
  const noSwap = search(layer3, { maxMoves: 40, allowSwap: (a, b) => a !== ov1Start && b !== ov1Start });
  check('layer 3 never connects unless mini-1 is swapped', 'right+left' in noSwap, false);
}

// The swap overview can only start the swap once it is powered.
{
  const l2 = fresh();
  const starts = C.recordStarts(l2);
  const ov2 = l2.tileOf.get(l2.puzzles['mini-2']);
  const first = l2.tileOf.get(l2.puzzles['mini-1']);
  C.debugSolve(l2, l2.puzzles['mini-1'], starts); // mini-1 is powered
  check('an unvisited swap overview cannot swap with mini-1', C.canSwap(l2.puzzles['layer-3a'], ov2, first), false);
  C.debugSolve(l2, l2.puzzles['mini-2'], starts);
  ov2.visited = true;
  check('once connected it can', C.canSwap(l2.puzzles['layer-3a'], ov2, first), true);
}

// --- Milestone 18: connector types per layer ---
{
  const level = fresh();
  const all = [level.root, ...Object.values(level.puzzles)];
  const typesOf = (p) => new Set(Object.values(p.pointTypes));
  // Up to layer 4, all of a puzzle's points have one type, and every plain
  // piece inside has that type too (tiles take their own type from inside).
  const below5 = all.filter((p) => level.layerOf.get(p) < 5);
  const mixed = below5.filter((p) => typesOf(p).size !== 1).map((p) => p.name);
  check('up to layer 4, every puzzle has one point type', mixed, []);
  const odd = below5.filter((p) => {
    const type = [...typesOf(p)][0];
    return p.pieces.some((piece) => !piece.puzzle && piece.type !== type);
  }).map((p) => p.name);
  check('up to layer 4, every plain piece has its puzzle\'s point type', odd, []);
  // The rotation layer 3 is green all the way down.
  const rotation = ['layer-3b', 'mini-5', 'mini-6', 'o', 'p', 'q', 'r', 's', 't'].map((id) => level.puzzles[id]);
  check('layer-3b and everything inside it has rotate points',
    rotation.every((p) => [...typesOf(p)].join() === 'rotate'), true);
  check('layer 5 mixes types: slide, swap and rotate points',
    [...typesOf(level.root)].sort(), ['rotate', 'slide', 'swap']);
}

// Completes every tile inside a puzzle with its debug solution.
function completeTiles(level, puzzle) {
  const starts = C.recordStarts(level);
  puzzle.pieces.forEach((p) => {
    if (!p.puzzle) return;
    C.debugSolve(level, p.puzzle, starts);
    p.visited = true;
  });
}

// --- The rotation twists: with o or r as a straight, its overview can never connect ---
// Rotation pieces and tiles never move, so trying every turn of every piece
// (the search goes far enough to reach every orientation) covers everything.
function checkTurnTwist(tile, easy, overview, shape) {
  const level = fresh();
  const ov = level.puzzles[overview];
  completeTiles(level, ov);
  const backup = C.DEBUG_SOLUTIONS['mini-1'][tile];
  C.DEBUG_SOLUTIONS['mini-1'][tile] = easy;
  C.debugSolve(level, level.puzzles[tile], C.recordStarts(level));
  C.DEBUG_SOLUTIONS['mini-1'][tile] = backup;
  check(tile + ': its easy shape is a straight', C.getConnections(level.puzzles[tile]).joinedPoints.length, 2);
  check(overview + ': can never connect while ' + tile + ' is a straight', shape in search(ov, { maxMoves: 3 * ov.pieces.length }), false);
}
checkTurnTwist('o', [[1, 0, 'turn'], [1, 0, 'turn']], 'mini-5', 'right+left');
checkTurnTwist('r', [[1, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn']], 'mini-6', 'top+left');

// --- Layer 4 needs its rotation tile turned ---
{
  const level = fresh();
  const l4 = level.puzzles['layer-4'];
  completeTiles(level, l4);
  const spin = level.tileOf.get(level.puzzles['layer-3b']);
  check('layer-3b is a rotation tile in layer 4', C.moveTypeOf(spin), 'rotate');
  check('layer-3a is a slide tile in layer 4', C.moveTypeOf(level.tileOf.get(level.puzzles['layer-3a'])), 'slide');
  const realCanRotate = C.canRotate;
  C.canRotate = (puzzle, piece) => piece !== spin && realCanRotate(puzzle, piece);
  const noTurn = search(l4, { maxMoves: 40 });
  C.canRotate = realCanRotate;
  check('layer 4 never connects unless layer-3b turns', 'right+left' in noTurn, false);
}

// --- Layer 5: the straight row to the swap point never lights ---
{
  const level = fresh();
  const top = level.root;
  const starts = C.recordStarts(level); // before anything moves
  completeTiles(level, top);
  const l4 = level.tileOf.get(level.puzzles['layer-4']);
  check('layer-4 is a slide tile in layer 5', C.moveTypeOf(l4), 'slide');
  C.movePiece(top, l4, 'left');
  C.movePiece(top, l4, 'up');
  const row = C.findNetworks(top).find((n) => n.pieces.includes(l4));
  check('with layer-4 at [1, 0], row 1 reaches the left and right points', row.points, ['right', 'left']);
  check('but it is not a connection (slide and swap points)', C.getConnections(top).solved, false);
  C.debugSolve(level, top, starts);
  check('the debug solution joins left + top', C.getConnections(top).joinedPoints, ['top', 'left']);
}

finish();
