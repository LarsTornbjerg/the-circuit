// Tests the level editor's logic (js/editor-logic.js) and the pieces of the
// game that load its levels. Run from the project folder: node tests/editor.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/loader.js');
require('../js/flow.js');
require('../tests/search.js');
require('../js/editor-logic.js');
const LEVELS = require('./load-levels');
const C = window.Circuit;
const E = C.editor;
const { check, finish } = require('./check');

// --- A new level loads in the game ---
const made = E.newLevel('level-1');
check('a new level loads', C.loadLevel(E.clone(made)).layers, 2);
check('a new level has its own menu set', made.set, 'level-1');

// --- Editing cells and points ---
{
  const lv = E.newLevel('x');
  const top = lv.puzzle;
  E.setCell(top, 0, 0, { piece: 'straight-h' });
  E.setCell(top, 0, 0, { piece: 'corner-top-right', type: 'swap' });
  check('placing a piece replaces what was there', top.cells.filter((c) => c.at[0] === 0 && c.at[1] === 0).map((c) => c.piece), ['corner-top-right']);
  E.toggleBlocked(top, 0, 0);
  check('blocking a cell removes its piece', [top.cells.length, top.blocked.length], [1, 1]);
  E.toggleBlocked(top, 0, 0);
  check('blocking again clears it', top.blocked.length, 0);

  E.setCell(top, 2, 2, { piece: 'straight-v' });
  check('a piece moves to an empty cell', [E.moveCell(top, 2, 2, 2, 1), E.cellAt(top, 2, 1).piece], [true, 'straight-v']);
  E.setCell(top, 0, 2, { piece: 'straight-h' });
  E.moveCell(top, 0, 2, 2, 1);
  check('moving onto a piece swaps them', [E.cellAt(top, 0, 2).piece, E.cellAt(top, 2, 1).piece], ['straight-v', 'straight-h']);

  E.cyclePoint(top, 'top');
  check('first click: a slide point', [top.points.includes('top'), E.pointType(top, 'top'), top.types], [true, 'slide', undefined]);
  E.cyclePoint(top, 'top');
  check('second click: swap', [E.pointType(top, 'top'), top.types], ['swap', { top: 'swap' }]);
  E.cyclePoint(top, 'top');
  check('third click: rotate', E.pointType(top, 'top'), 'rotate');
  E.cyclePoint(top, 'top');
  check('fourth click: off again', [E.pointType(top, 'top'), top.points.includes('top'), top.types], [null, false, undefined]);
  check('everything built this way still loads', C.loadLevel(E.clone(lv)).layers, 2);
}

// --- Tiles and ids ---
{
  const lv = E.newLevel('x');
  check('the first free id is b when a is used', E.nextTileId(lv), 'b');
  E.setCell(lv.puzzle, 0, 0, { id: 'b', puzzle: E.newPuzzle('B', 3) });
  check('and then c', E.nextTileId(lv), 'c');
  check('renaming a tile works and follows firstPuzzle', [E.renameTile(lv, 'a', 'z'), lv.firstPuzzle, E.cellAt(lv.puzzle, 1, 1).id], [null, 'z', 'z']);
  check('an id that is taken is refused', E.renameTile(lv, 'z', 'b') !== null, true);
  check('"top" is refused', E.renameTile(lv, 'z', 'top') !== null, true);
  check('layers count from the bottom', E.allPuzzles(lv).map((e) => [e.id, e.layer]), [['top', 2], ['z', 1], ['b', 1]]);
}

// --- Resizing ---
{
  const p = E.newPuzzle('p', 5);
  E.setCell(p, 4, 4, { piece: 'straight-h' });
  E.toggleBlocked(p, 0, 4);
  check('a smaller grid would cut off 2 cells', E.cutOff(p, 3), 2);
  E.resize(p, 3);
  check('resizing drops them', [p.size, p.cells.length, p.blocked.length], [3, 0, 0]);
}

// --- The saved file: one level, My level ---
{
  const text = E.customFileText(E.newLevel('level-1'));
  check('the file starts with the marker the dev server checks', text.startsWith('// Custom levels'), true);
  // Run it the way the game does: the saved level is added as the set 'mine'.
  const g = { Circuit: { LEVELS: [{ id: 'old', set: '5x5' }, { id: 'keep', set: '3x3' }] } };
  new Function('window', text)(g);
  check('My level is added to the levels as the set mine', g.Circuit.LEVELS.map((l) => [l.id, l.set]), [['old', '5x5'], ['keep', '3x3'], ['level-1', 'mine']]);
  check('C.MY_LEVEL is the saved level', g.Circuit.MY_LEVEL.id, 'level-1');
  check('the built-in levels are kept by id for reverting', Object.keys(g.Circuit.BUILTIN_LEVELS), ['old', 'keep']);
  // Saving a copy of a built-in level does not replace the built-in one.
  const g2 = { Circuit: { LEVELS: [{ id: 'old', set: '5x5', v: 1 }] } };
  new Function('window', E.customFileText({ id: 'old', set: '5x5', v: 2 }))(g2);
  check('a saved copy of a built-in level leaves the built-in one alone', g2.Circuit.LEVELS.map((l) => [l.id, l.set, l.v]), [['old', '5x5', 1], ['old', 'mine', 2]]);
  const none = { Circuit: { LEVELS: [{ id: 'old', set: '5x5' }] } };
  new Function('window', E.customFileText(null))(none);
  check('with nothing saved, no level is added', [none.Circuit.LEVELS.length, none.Circuit.MY_LEVEL], [1, null]);
}

// --- The menu has one My level button ---
{
  const saved = C.MY_LEVEL;
  delete C.MY_LEVEL;
  const empty = C.menuItems(new Set());
  check('the last button is My level, grey until something is saved', [empty.pop()].map((b) => [b.set, b.label, b.open]), [['mine', 'My level', false]]);
  C.MY_LEVEL = { id: 'x', set: 'x' };
  const items = C.menuItems(new Set());
  check('with a saved level there is still exactly one extra button, and it opens', items.filter((b) => b.set === 'mine').map((b) => [b.label, b.open]), [['My level', true]]);
  check('it reads Continue once started', C.menuItems(new Set(['mine'])).pop().label, 'Continue');
  check('there is no Rotation or Play button', items.some((b) => b.set === 'rotation' || b.label === 'Rotation' || b.set === '5x5'), false);
  if (saved) C.MY_LEVEL = saved; else delete C.MY_LEVEL;
}

// --- Analysis: the fewest moves ---
{
  const data = LEVELS.find((l) => l.id === 'mini-basics');
  const a = E.analyse(data, 'a', {}, 4);
  check('puzzle a: left + right in 2, left + bottom in 3', a.shapes.map((s) => [s.shape, s.moves]), [['right+left', 2], ['bottom+left', 3]]);
  const ov = E.analyse(data, 'mini-2', {}, 4);
  check('mini-2 assumes its quickest tile shapes (e as a straight), so a straight is 1 move',
    [ov.tiles.map((t) => [t.id, t.shape]).find((t) => t[0] === 'e')[1], ov.shapes[0].shape, ov.shapes[0].moves], ['right+left', 'right+left', 1]);
  const corner = E.analyse(data, 'mini-2', { e: 'top+left' }, 5);
  check('choosing e as a corner gives the corner in 1 move', [corner.shapes[0].shape, corner.shapes[0].moves], ['top+left', 1]);
  check('moves read as words', E.describeMove([1, 2, 'down']), 'slide (1,2) down');
  let error = '';
  try { E.analyse({ id: 'bad', firstPuzzle: 'zz', puzzle: { size: 3, points: [], blocked: [], cells: [] } }, 'top', {}, 3); } catch (e) { error = e.message; }
  check('a broken level gives the loader\'s error', error.includes('firstPuzzle'), true);
}

finish();
