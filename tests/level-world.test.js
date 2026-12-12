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

// Locks: three tiles start locked, and enough tiles are free to open every one of them.
const locks = Object.fromEntries(top.cells.filter((c) => c.lock).map((c) => [c.id, c.lock]));
check('three tiles are locked: Colours 2, Gyre 3, Prism 4', locks, { 'col-top': 2, gyre: 3, prism: 4 });
check('enough tiles are free to open the highest lock', top.cells.filter((c) => !c.lock).length >= Math.max(...Object.values(locks)), true);
const lockedAtStart = C.loadLevel(DATA);
check('the locked tiles start locked, the others free',
  lockedAtStart.root.pieces.filter((p) => C.isLocked(p)).map((p) => p.tileId).sort(), ['col-top', 'gyre', 'prism']);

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
