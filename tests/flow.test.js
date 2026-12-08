// Checks the game flow rules: auto-return and the hidden layers before their reveals.
// Run from the project folder: node tests/flow.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/flow.js');
const C = window.Circuit;

const { check, finish } = require('./check');

// A sub-puzzle that is one move from joining left + right: the gap is at [2, 2]
// and a straight waits just above it.
function almostSolved() {
  return C.createPuzzle({
    points: ['left', 'right', 'top'],
    cells: [
      { at: [2, 0], piece: 'straight-h' },
      { at: [2, 1], piece: 'straight-h' },
      { at: [1, 2], piece: 'straight-h' },
      { at: [2, 3], piece: 'straight-h' },
      { at: [2, 4], piece: 'straight-h' },
    ],
  });
}

// Plays one move and reports whether the game should zoom back out.
function moveAndAsk(puzzle, piece, dir, hasParent) {
  const before = C.getConnections(puzzle).joinedPoints;
  C.movePiece(puzzle, piece, dir);
  return C.shouldAutoReturn(before, C.getConnections(puzzle), hasParent);
}

// --- Auto-return ----------------------------------------------------------
{
  const p = almostSolved();
  check('a move that solves the puzzle returns', moveAndAsk(p, p.cells[1][2], 'down', true), true);
}
{
  const p = almostSolved();
  check('on the top layer a solve does not return', moveAndAsk(p, p.cells[1][2], 'down', false), false);
}
{
  const p = almostSolved();
  // Moving the straight sideways leaves the puzzle unsolved.
  check('a move that solves nothing does not return', moveAndAsk(p, p.cells[1][2], 'right', true), false);
}
{
  // Already solved, and a move elsewhere keeps the same joined points: stay.
  const spare = C.createPuzzle({
    points: ['left', 'right'],
    cells: [0, 1, 2, 3, 4].map((col) => ({ at: [2, col], piece: 'straight-h' })).concat([{ at: [0, 0], piece: 'cross' }]),
  });
  check('a move that keeps the same joined points does not return',
    moveAndAsk(spare, spare.cells[0][0], 'right', true), false);
}
check('joining more points (corner -> T) returns',
  C.shouldAutoReturn(['top', 'right'], { solved: true, joinedPoints: ['top', 'right', 'bottom'] }, true), true);
check('breaking and re-making the same join returns',
  C.shouldAutoReturn([], { solved: true, joinedPoints: ['top', 'right'] }, true), true);
check('the order of the points does not matter',
  C.shouldAutoReturn(['right', 'top'], { solved: true, joinedPoints: ['top', 'right'] }, true), false);
check('breaking a connection does not return',
  C.shouldAutoReturn(['top', 'right'], { solved: false, joinedPoints: [] }, true), false);

// --- Leaving a puzzle -----------------------------------------------------
check('before the parent is revealed you cannot zoom out', C.canExit(false, true), false);
check('once the parent has been seen you can zoom out', C.canExit(true, true), true);
check('the top layer has nothing to zoom out to', C.canExit(true, false), false);

// --- Layer indicator: only the layers seen so far ---
{
  const sub = {}, overview = {}, top = {};
  const layerOf = new Map([[sub, 1], [overview, 2], [top, 3]]);
  check('at the start only layer 1 shows', C.shownLayers(layerOf, new Set([sub])), 1);
  check('after the first reveal two layers show', C.shownLayers(layerOf, new Set([sub, overview])), 2);
  check('after the layer 3 reveal all three show', C.shownLayers(layerOf, new Set([sub, overview, top])), 3);
}
check('the indicator is hidden before the first reveal', C.showIndicator(1), false);
check('the indicator shows from the first reveal on', [C.showIndicator(2), C.showIndicator(3)], [true, true]);

// Scroll wheel: down zooms out, up zooms in, one zoom per scroll gesture.
check('scrolling down asks to zoom out', C.wheelZoom(40, null, false), 'out');
check('scrolling up asks to zoom in', C.wheelZoom(-40, null, false), 'in');
check('no vertical scroll does nothing', C.wheelZoom(0, null, false), null);
check('zooming out in the same gesture as a zoom in works', C.wheelZoom(40, 'in', true), 'out');
check('zooming in in the same gesture as a zoom out works', C.wheelZoom(-40, 'out', true), 'in');
check('more scrolling up in the gesture that zoomed in is ignored', C.wheelZoom(-40, 'in', true), null);
check('more scrolling down in the gesture that zoomed out is ignored', C.wheelZoom(40, 'out', true), null);
check('a new scroll up zooms in again straight away', C.wheelZoom(-40, 'in', false), 'in');
check('a new scroll down zooms out again straight away', C.wheelZoom(40, 'out', false), 'out');

// Pinching: together zooms out, apart zooms in (C.pinchZoom).
check('fingers barely moving do nothing', [C.pinchZoom(100, 90), C.pinchZoom(100, 120)], [null, null]);
check('pinching together to below 75% zooms out', C.pinchZoom(100, 74), 'out');
check('spreading apart to above 133% zooms in', C.pinchZoom(100, 134), 'in');
check('exactly at the edges nothing happens yet', [C.pinchZoom(100, 75), C.pinchZoom(75, 100)], [null, null]);

// Main menu: one button per level set, and one My level button.
{
  delete C.MY_LEVEL; // nothing saved in the editor yet
  const fresh = C.menuItems(new Set());
  check('the menu has these level sets (no Play and no Rotation button)', fresh.map((b) => b.set), ['3x3', 'flow-juice', 'meta', 'focus', 'focus2', 'focus3', 'mine']);
  check('before starting, the buttons are named', fresh.map((b) => b.label), ['Mini', 'New look', 'Meta', 'Focus', 'Focus 2', 'Focus 3', 'My level']);
  check('every button can be chosen except My level while nothing is saved', fresh.map((b) => b.open), [true, true, true, true, true, true, false]);
  check('after starting Mini, only that button reads Continue',
    C.menuItems(new Set(['3x3'])).map((b) => b.label), ['Continue', 'New look', 'Meta', 'Focus', 'Focus 2', 'Focus 3', 'My level']);
  check('after starting the New look level, only that button reads Continue',
    C.menuItems(new Set(['flow-juice'])).map((b) => b.label), ['Mini', 'Continue', 'Meta', 'Focus', 'Focus 2', 'Focus 3', 'My level']);
  C.MY_LEVEL = { id: 'x', set: 'x' };
  check('with a saved level, My level can be chosen', C.menuItems(new Set()).pop().open, true);
  check('after starting all of them, all read Continue',
    C.menuItems(new Set(['3x3', 'flow-juice', 'meta', 'focus', 'focus2', 'focus3', 'mine'])).map((b) => b.label), Array(7).fill('Continue'));
  delete C.MY_LEVEL;
}

// What a tap does (C.tapAction).
{
  const ROW = [0, 1, 2, 3, 4].map((col) => ({ at: [2, col], piece: 'straight-h' }));
  const tile = (types) => ({ at: [0, 0], id: 't', puzzle: { points: ['left', 'right'], types, cells: ROW } });
  const o = C.createPuzzle({ points: ['left', 'right'], cells: [
    { ...tile({ left: 'rotate', right: 'rotate' }), at: [0, 0], id: 'rot' },
    { ...tile({}), at: [0, 1], id: 'slide' },
    { at: [4, 0], piece: 'straight-h', type: 'rotate' },
    { at: [4, 1], piece: 'straight-h' },
  ] });
  const [rot, slide] = [o.cells[0][0], o.cells[0][1]];
  check('tapping an unvisited rotation tile enters it (it has no type yet)', C.tapAction(o, rot), 'enter');
  rot.visited = true;
  slide.visited = true;
  check('tapping a powered rotation tile turns it', C.tapAction(o, rot), 'rotate');
  check('tapping a sliding tile enters it', C.tapAction(o, slide), 'enter');
  check('tapping a rotation piece turns it', C.tapAction(o, o.cells[4][0]), 'rotate');
  check('tapping any other piece does nothing', C.tapAction(o, o.cells[4][1]), null);
  check('tapping an empty cell does nothing', C.tapAction(o, null), null);
}
// Every menu button has a level in js/levels.js.
{
  require('../js/levels.js');
  const sets = C.LEVELS.map((l) => l.set);
  C.menuItems(new Set()).filter((b) => b.set !== 'mine').forEach((b) => check('the "' + b.set + '" button has a level', sets.includes(b.set), true));
}
check('the menu opens when nothing is moving', C.canOpenMenu(false), true);
check('the menu does not open during a zoom or an auto-return pause', C.canOpenMenu(true), false);

finish();
