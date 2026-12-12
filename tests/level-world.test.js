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

// Locks: five tiles start locked. Solving layer-3 (where the game starts) and then any open
// tile, one at a time, always leaves at least two open unsolved tiles until the last one.
const locks = Object.fromEntries(top.cells.filter((c) => c.lock).sort((a, b) => a.lock - b.lock).map((c) => [c.id, c.lock]));
check('the locks: Two Ways 2, Rotation 3, Gyre 4, Colours 5, Prism 6', locks, { 'two-ways': 2, 'rot-top': 3, gyre: 4, 'col-top': 5, prism: 6 });
// Play it through: `solved` is what the player has done; open = not locked at that count.
const solved = new Set(['layer-3']);
const openCounts = [];
while (solved.size < top.cells.length) {
  const open = top.cells.filter((c) => !solved.has(c.id) && (c.lock || 0) <= solved.size);
  openCounts.push(open.length);
  if (!open.length) break;
  solved.add(open[0].id);
}
check('two open tiles to choose between at every step, one for the last', openCounts, [2, 2, 2, 2, 2, 2, 1]);
const lockedAtStart = C.loadLevel(DATA);
check('the locked tiles start locked, the others free',
  lockedAtStart.root.pieces.filter((p) => C.isLocked(p)).map((p) => p.tileId).sort(), ['col-top', 'gyre', 'prism', 'rot-top', 'two-ways']);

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
