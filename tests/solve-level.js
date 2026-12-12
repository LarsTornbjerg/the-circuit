// Level design helper (not a test): for one puzzle of a level, finds the
// fewest moves (slides, swaps and turns) to reach each set of joined points, so you
// can check that the easy shape really is easiest and the harder ones are
// reachable. It also prints one way to get there, written like the debug
// solutions in js/debug.js, so a new solution can be pasted straight in.
//
// Run from the project folder:
//   node tests/solve-level.js a            (puzzle "a", up to 6 moves)
//   node tests/solve-level.js h 8          (puzzle "h", up to 8 moves)
//   node tests/solve-level.js overview-2   (an overview)
//   node tests/solve-level.js top          (the top layer)
//   node tests/solve-level.js mini-1:e     (puzzle "e" of the 3x3 level "mini-1";
//                                           without "level:" it is level 1)
//
// For a puzzle that holds tiles, every tile inside it is first completed
// with its debug solution (and marked visited), so the tiles have the
// shapes the solution needs. A tile with no debug solution stays unvisited.
// Big puzzles or many moves can take a while: start with 6.
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;

// "mini-1:e" -> level "mini-1", puzzle "e". Just "e" -> level 1.
const arg = process.argv[2] || 'a';
const [levelId, id] = arg.includes(':') ? arg.split(':') : [LEVELS[0].id, arg];
const maxMoves = Number(process.argv[3]) || 6;
const data = LEVELS.find((l) => l.id === levelId);
if (!data) {
  console.log('No level "' + levelId + '"');
  process.exit(1);
}
const level = C.loadLevel(data);
const puzzle = id === 'top' ? level.root : level.puzzles[id];
if (!puzzle) {
  console.log('No puzzle "' + id + '" in level "' + levelId + '"');
  process.exit(1);
}

// Complete the tiles inside it (see above).
const starts = C.recordStarts(level);
puzzle.pieces.forEach((p) => {
  if (!p.puzzle) return;
  try {
    C.debugSolve(level, p.puzzle, starts);
    p.visited = true;
  } catch (err) {
    console.log('  (tile "' + p.tileId + '" stays unvisited: ' + err.message + ')');
  }
});

C.updateLocks(puzzle); // every tile is solved, so every lock is open
const fewest = search(puzzle, { maxMoves });
console.log('Puzzle "' + id + '", points: ' + puzzle.points.join(', ') + ' (searched up to ' + maxMoves + ' moves)');
Object.entries(fewest).forEach(([shape, r]) => {
  const kinds = r.swaps || r.turns ? ' (' + r.slides + ' slides, ' + r.swaps + ' swaps, ' + r.turns + ' turns)' : '';
  console.log('  ' + shape + ': ' + r.moves + ' moves' + kinds);
  if (r.moves) console.log('    ' + JSON.stringify(r.path));
});
