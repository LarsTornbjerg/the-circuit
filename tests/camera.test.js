// Checks the zoom camera math.
// Run from the project folder: node tests/camera.test.js
global.window = {};
require('../js/camera.js');
const C = window.Circuit;

const { check, finish } = require('./check');

// Rounds a box so tiny floating point differences don't fail a test.
function round(box) {
  const r = (n) => Math.round(n * 1000) / 1000;
  return { x: r(box.x), y: r(box.y), w: r(box.w), h: r(box.h) };
}

const overview = { x: -60, y: -60, w: 620, h: 620 }; // a whole 5x5 puzzle
const tile = { x: 0, y: 200, w: 100, h: 100 }; // the cell at row 2, col 0

check('ease starts at 0', C.ease(0), 0);
check('ease ends at 1', C.ease(1), 1);
check('ease is halfway at the middle', C.ease(0.5), 0.5);

check('t = 0 shows the start box', C.cameraAt(overview, tile, 0), overview);
check('t = 1 shows the end box', C.cameraAt(overview, tile, 1), tile);

// Halfway, the width is the geometric middle (each frame zooms by the same factor).
const half = C.cameraAt(overview, tile, 0.5);
check('halfway width is the geometric middle', round(half).w, round({ x: 0, y: 0, w: Math.sqrt(620 * 100), h: 0 }).w);

// The zoom keeps one point fixed: the same spot sits at the same place on screen
// in every frame. Find it from the start and end boxes, then check it halfway.
function fraction(box, px, py) {
  return [(px - box.x) / box.w, (py - box.y) / box.h];
}
const px = (tile.x * overview.w - overview.x * tile.w) / (overview.w - tile.w);
const py = (tile.y * overview.h - overview.y * tile.h) / (overview.h - tile.h);
const r3 = (a) => a.map((n) => Math.round(n * 1000) / 1000);
check('the fixed point stays put on screen', r3(fraction(half, px, py)), r3(fraction(overview, px, py)));

check('zooming out is zooming in backwards',
  round(C.cameraAt(tile, overview, 0.3)), round(C.cameraAt(overview, tile, 0.7)));

// Fitting a sub-puzzle into a tile's cell: its corners land on the cell's corners.
const fit = C.fitInto(overview, tile);
check('fit: top-left corner lands on the cell',
  [overview.x * fit.scale + fit.dx, overview.y * fit.scale + fit.dy], [tile.x, tile.y]);
check('fit: bottom-right corner lands on the cell',
  r3([(overview.x + overview.w) * fit.scale + fit.dx, (overview.y + overview.h) * fit.scale + fit.dy]),
  [tile.x + tile.w, tile.y + tile.h]);

// Miniatures: a 5x5 grid (500 units) shrunk into a tile's frame (72 units, 14 in from the cell edge).
const grid = { x: 0, y: 0, w: 500, h: 500 };
const frame = { x: 14, y: 14, w: 72, h: 72 };
const mini = C.fitInto(grid, frame);
check('miniature: grid top-left lands on the frame top-left', r3([mini.dx, mini.dy]), [14, 14]);
check('miniature: grid bottom-right lands on the frame bottom-right',
  r3([500 * mini.scale + mini.dx, 500 * mini.scale + mini.dy]), [86, 86]);

finish();
