// Mini World, the top of the Play level (`flow-juice`): a tiles-only puzzle with a point on every
// side, eight tiles that each hold three layers, and more than one way to connect two points.
// Run from the project folder: node tests/level-world.test.js (about 90 s, almost all of it the search)
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;
const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'flow-juice');
const top = DATA.puzzle;
// How many layers a puzzle holds, counting itself.
const depth = (p) => 1 + Math.max(0, ...p.cells.filter((c) => c.puzzle).map((c) => depth(c.puzzle)));

check('the top has a point on every side', top.points, ['left', 'top', 'right', 'bottom']);
check('there are at least 8 tiles', top.cells.filter((c) => c.puzzle).length >= 8, true);
check('every cell on the top is a tile (no plain pieces)', top.cells.every((c) => c.puzzle), true);
check('every tile holds three layers', top.cells.map((c) => depth(c.puzzle)), top.cells.map(() => 3));
check('the new tiles are there: Gyre (rotate), Prism (colour), Crossroads (swap)',
  ['gyre', 'prism', 'two-ways'].every((id) => top.cells.some((c) => c.id === id)), true);

// Colour locks (see the comments above UNLOCKS in js/levels.js): a locked tile opens once a solved
// tile of each listed colour is on the top. Colour tiles never count themselves.
const unlocks = Object.fromEntries(top.cells.filter((c) => c.unlock).map((c) => [c.id, c.unlock]));
check('the colour locks', unlocks, {
  'two-ways': ['swap'], 'rot-top': ['slide'], 'col-top': ['slide', 'swap', 'rotate'],
  gyre: ['rotate'], prism: ['slide', 'swap', 'rotate'],
});
check('no tile has a number lock any more', top.cells.some((c) => c.lock), false);
check('only the two colour tiles do not count', top.cells.filter((c) => c.counts === false).map((c) => c.id).sort(), ['col-top', 'prism']);

// Play it through with the real rules: solve a tile (its inner puzzles with the debug solutions),
// then update the locks, and see which tiles are still locked.
const world = C.loadLevel(DATA);
const worldStarts = C.recordStarts(world);
const tileOf = (id) => world.root.pieces.find((p) => p.tileId === id);
const lockedNow = () => world.root.pieces.filter((p) => C.isLocked(p)).map((p) => p.tileId).sort();
const solveTile = (id) => {
  const p = tileOf(id);
  if (C.isLocked(p)) throw new Error(id + ' is still locked');
  C.debugSolve(world, p.puzzle, worldStarts);
  p.visited = true;
  C.updateLocks(world.root);
};
// (Colours' top has blue points; its colour only changes inside. It never counts anyway.)
check('the kinds the tiles will have',
  Object.fromEntries(world.root.pieces.map((p) => [p.tileId, C.tileKind(p)])),
  { blockade: 'slide', 'layer-3': 'slide', 'swap-3': 'swap', 'two-ways': 'swap', 'rot-top': 'rotate', 'col-top': 'slide', gyre: 'rotate', prism: null });
check('at the start five tiles are locked', lockedNow(), ['col-top', 'gyre', 'prism', 'rot-top', 'two-ways']);
solveTile('layer-3'); // blue
check('a blue tile opens the rotation tile only', lockedNow(), ['col-top', 'gyre', 'prism', 'two-ways']);
solveTile('blockade'); // a second blue tile changes nothing
check('a second blue tile opens nothing more', lockedNow(), ['col-top', 'gyre', 'prism', 'two-ways']);
solveTile('rot-top'); // green
check('a green tile opens Gyre', lockedNow(), ['col-top', 'prism', 'two-ways']);
check('the rings show which colours are still missing',
  C.unlockNeeds(world.root, tileOf('prism')).map((n) => n.type + ':' + n.met), ['slide:true', 'swap:false', 'rotate:true']);
check('touching Prism hints at the amber tiles that are not solved (Swap 3 and Two Ways)',
  C.unlockHelpers(world.root, tileOf('prism')).map((p) => p.tileId).sort(), ['swap-3', 'two-ways']);
solveTile('swap-3'); // amber
check('an amber tile opens Two Ways and both colour tiles', lockedNow(), []);
['gyre', 'two-ways', 'col-top', 'prism'].forEach(solveTile);
check('every tile can be solved in the end', world.root.pieces.filter((p) => p.solvedOnce).length, top.cells.length);

// Pressing C solves the whole level, and the top is not solved at the start.
const level = C.loadLevel(DATA);
check('the top starts unsolved', C.getConnections(level.root).solved, false);
const starts = C.recordStarts(level);
let error = '';
try { C.debugSolve(level, level.root, starts); } catch (e) { error = e.message; }
check('C solves the top', [error, C.getConnections(level.root).solved], ['', true]);

// Several ways: complete every tile, then search the top. Two different pairs of points can be
// connected (and, in the design notes, many different sets of tiles do it).
const fresh = C.loadLevel(DATA);
const s2 = C.recordStarts(fresh);
fresh.root.pieces.forEach((p) => {
  C.debugSolve(fresh, p.puzzle, s2);
  p.visited = true;
});
C.updateLocks(fresh.root); // every tile is solved, so every lock is open
const found = search(fresh.root, { maxMoves: 6 });
const shapes = Object.keys(found).filter((k) => k !== 'nothing joined' && found[k].moves > 0);
check('two different pairs of points can be connected in 6 moves or fewer', shapes.length >= 2, true);
check('the fewest moves: top + left in 4, top + right in 6',
  [found['top+left'] && found['top+left'].moves, found['top+right'] && found['top+right'].moves], [4, 6]);

finish();
