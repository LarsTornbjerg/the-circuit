// Checks the meta tile rules (experimental, js/inventory.js): the meta type,
// lifting into the inventory, dropping, moving straight to another cell, a
// full inventory, new ids after a drop and C.relink's layer numbers.
// Run from the project folder: node tests/meta.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
const C = window.Circuit;
const { check, finish } = require('./check');

// A meta sub-puzzle (meta points top and bottom), solved or not.
function metaInside(solved) {
  return {
    size: 3,
    points: ['top', 'bottom'],
    types: { top: 'meta', bottom: 'meta' },
    cells: solved
      ? [{ at: [0, 1], piece: 'straight-v' }, { at: [1, 1], piece: 'straight-v' }, { at: [2, 1], piece: 'straight-v' }]
      : [{ at: [0, 1], piece: 'straight-v' }, { at: [1, 0], piece: 'straight-v' }, { at: [2, 1], piece: 'straight-v' }],
  };
}
// A plain slide sub-puzzle, already solved (a straight left + right).
const slideInside = () => ({ size: 3, points: ['left', 'right'], cells: [0, 1, 2].map((c) => ({ at: [1, c], piece: 'straight-h' })) });

// Three layers: the top holds two overviews; `one` holds the meta tile `m`
// (solved) and `u` (a meta tile that isn't solved yet), `two` holds a plain tile.
function makeLevel() {
  return C.loadLevel({
    id: 'meta-test',
    firstPuzzle: 'm',
    puzzle: {
      size: 3,
      points: ['left', 'right'],
      blocked: [[2, 2]],
      cells: [
        { at: [1, 0], id: 'one', puzzle: { size: 3, points: ['left', 'right'], blocked: [[0, 0]], cells: [
          { at: [1, 1], id: 'm', puzzle: metaInside(true) },
          { at: [2, 2], id: 'u', puzzle: metaInside(false) },
          { at: [1, 0], piece: 'straight-h' },
        ] } },
        { at: [1, 2], id: 'two', puzzle: { size: 3, points: ['left', 'right'], cells: [
          { at: [1, 1], id: 'p', puzzle: slideInside() },
        ] } },
      ],
    },
  });
}

// --- The meta type ---
check('meta is a type', C.TYPES.includes('meta'), true);
{
  let error = '';
  try { C.createPuzzle({ size: 3, cells: [{ at: [0, 0], piece: 'straight-h', type: 'meta' }] }); } catch (e) { error = e.message; }
  check('a plain piece can\'t be meta (loading error)', /only tiles can be meta/.test(error), true);
}
{
  const level = makeLevel();
  const one = level.puzzles.one;
  const m = one.cells[1][1];
  const u = one.cells[2][2];
  u.visited = true; // entered, but not solved: unpowered
  check('the level has meta points', level.hasMeta, true);
  check('it starts with 3 free slots', level.inventory, [null, null, null]);
  check('a solved meta tile is a meta tile', [C.tileType(m), C.isMetaTile(m)], ['meta', true]);
  check('an unpowered meta tile has no type, so it isn\'t meta', [C.tileType(u), C.isMetaTile(u)], [null, false]);
  check('a meta tile never slides', ['up', 'down', 'left', 'right'].some((d) => C.canMove(one, m, d)), false);
  check('a meta tile never turns', C.canRotate(one, m), false);
  check('a meta tile never starts a swap', C.canSwap(one, m, one.cells[1][0]), false);
  check('a plain tile is not meta', C.isMetaTile(level.puzzles.two.cells[1][1]), false);
}
check('a level without meta points has no inventory showing', C.loadLevel({ id: 'x', firstPuzzle: 'p', puzzle: { size: 3, cells: [{ at: [0, 0], id: 'p', puzzle: slideInside() }] } }).hasMeta, false);

// --- Lifting ---
{
  const level = makeLevel();
  const one = level.puzzles.one;
  const m = one.cells[1][1];
  const u = one.cells[2][2];
  u.visited = true;
  check('can\'t lift an unpowered meta tile', C.liftTile(one, u, level.inventory), -1);
  check('can\'t lift a plain tile', C.liftTile(level.puzzles.two, level.puzzles.two.cells[1][1], level.inventory), -1);
  check('lifting goes to the first free slot', C.liftTile(one, m, level.inventory), 0);
  check('its cell is empty and it left the puzzle', [one.cells[1][1], one.pieces.includes(m)], [null, false]);
  check('it sits in slot 0', level.inventory[0], m);
  check('the inventory never changes the tile: still powered and meta', [C.tileState(m), C.isMetaTile(m)], ['powered', true]);
}
{
  const level = makeLevel();
  const one = level.puzzles.one;
  const m = one.cells[1][1];
  check('can lift into a chosen free slot', C.liftTile(one, m, level.inventory, 2), 2);
  check('...and it is there', level.inventory, [null, null, m]);
}
{
  const level = makeLevel();
  const one = level.puzzles.one;
  const m = one.cells[1][1];
  level.inventory[0] = level.inventory[1] = level.inventory[2] = {}; // full (stand-ins)
  check('a full inventory refuses a lift', [C.canLift(one, m, level.inventory), C.liftTile(one, m, level.inventory)], [false, -1]);
  check('...but the tile can still move straight to an empty cell of its puzzle', C.moveMeta(one, m, 0, 1), true);
  check('...and it is there', [one.cells[0][1], one.cells[1][1], m.row, m.col], [m, null, 0, 1]);
  check('it can\'t move onto a blocked cell', C.moveMeta(one, m, 0, 0), false);
  check('it can\'t move onto a taken cell', C.moveMeta(one, m, 1, 0), false);
}

// --- Dropping ---
{
  const level = makeLevel();
  const one = level.puzzles.one;
  const two = level.puzzles.two;
  const m = one.cells[1][1];
  C.liftTile(one, m, level.inventory);
  check('can\'t drop on a taken cell', C.dropTile(two, level.inventory, 0, 1, 1), null);
  check('can\'t drop from an empty slot', C.dropTile(two, level.inventory, 1, 0, 0), null);
  check('can\'t drop on a blocked cell (top [2,2])', C.canDrop(level.root, level.inventory, 0, 2, 2), false);
  check('drops into any empty cell of another puzzle', C.dropTile(two, level.inventory, 0, 0, 2), m);
  check('...it is in that puzzle and the slot is free', [two.cells[0][2], two.pieces.includes(m), level.inventory[0]], [m, true, null]);
  const ids = two.pieces.map((p) => p.id);
  check('its id is new and unique in that puzzle', new Set(ids).size === ids.length, true);
  check('the tile and its inside are unchanged', [C.isMetaTile(m), C.getConnections(m.puzzle).joinedPoints], [true, ['top', 'bottom']]);
}

// --- C.relink: who holds whom, and the layer numbers ---
{
  const level = makeLevel();
  const one = level.puzzles.one;
  const two = level.puzzles.two;
  const m = one.cells[1][1];
  check('at the start: m is layer 1, inside one (layer 2), the top is layer 3',
    [level.layerOf.get(m.puzzle), level.layerOf.get(one), level.layerOf.get(level.root), level.layers], [1, 2, 3, 3]);

  C.liftTile(one, m, level.inventory);
  C.relink(level);
  check('in the inventory: no parent, it still knows its tile, keeps its layer',
    [level.parentOf.has(m.puzzle), level.tileOf.get(m.puzzle), level.layerOf.get(m.puzzle)], [false, m, 1]);
  check('it isn\'t on the board', C.onBoard(level, m.puzzle), false);

  C.dropTile(two, level.inventory, 0, 0, 0);
  C.relink(level);
  check('dropped into two: its parent is two, layer 1', [level.parentOf.get(m.puzzle), level.layerOf.get(m.puzzle)], [two, 1]);
  check('it is on the board again', C.onBoard(level, m.puzzle), true);

  // Carried up a layer: into the top puzzle.
  C.liftTile(two, m, level.inventory);
  C.dropTile(level.root, level.inventory, 0, 0, 0);
  C.relink(level);
  check('dropped into the top (layer 3): it is now layer 2, its parent the top',
    [level.layerOf.get(m.puzzle), level.parentOf.get(m.puzzle), level.layers], [2, level.root, 3]);
  check('entering it still goes one layer down from the top', level.layerOf.get(level.root) - level.layerOf.get(m.puzzle), 1);
}

finish();
