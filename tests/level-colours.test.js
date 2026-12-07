// Checks the Colours level (the menu's Colours button): tiles that change type.
// Every grid is 3x3, the fewest moves in the comments in js/levels.js, and that
// the overviews and the top really need tiles solved in a certain colour, or
// re-solved in another colour halfway.
// Run from the project folder: node tests/level-colours.test.js
global.window = {};
require('../js/pieces.js');
require('../js/puzzle.js');
require('../js/inventory.js');
require('../js/loader.js');
require('../js/flow.js');
require('../js/debug.js');
const LEVELS = require('./load-levels');
const { search } = require('./search');
const C = window.Circuit;

const { check, finish } = require('./check');

const DATA = LEVELS.find((l) => l.id === 'colour-1');
const SOLUTIONS = C.DEBUG_SOLUTIONS['colour-1'];

// A fresh copy of one puzzle, solved in a colour (undefined = its first
// solution) and then turned `turns` quarter turns.
function solved(id, colour, turns) {
  const level = C.loadLevel(DATA);
  const puzzle = level.puzzles[id];
  C.debugSolve(level, puzzle, C.recordStarts(level), colour);
  for (let i = 0; i < (turns || 0); i++) C.turnPuzzle(puzzle);
  return puzzle;
}

// The colours a tile can be: its first solution, and `id@colour` if it has one.
function coloursOf(id) {
  const second = Object.keys(SOLUTIONS).find((k) => k.startsWith(id + '@'));
  return second ? [undefined, second.split('@')[1]] : [undefined];
}

// ---------------------------------------------------------------------------
// A search that can also change a tile's colour (go inside and re-solve it).
// It uses the game's own move rules. Moves are slides, swaps and turns;
// re-solving a tile is a "change".
//   goal             - the colour the puzzle must be connected in
//   options.changes  - how many changes are allowed after the first move
//                      (the colour each tile starts with is a free choice)
//   options.only     - { tileId: colour index } to pin tiles to one colour
//   options.from     - start from these moves already made (a solved position)
// Returns { moves, changes } for the shortest way (a change counts as a step
// while searching, so it only changes colour when that helps), or null.
// ---------------------------------------------------------------------------
function recolourSearch(id, goal, options) {
  options = options || {};
  const level = C.loadLevel(DATA);
  const puzzle = id === 'top' ? level.root : level.puzzles[id];
  const pieces = puzzle.pieces.slice();

  // Every tile in every colour and orientation, built once.
  const variants = pieces.map((p) => {
    if (!p.puzzle) return [null];
    p.visited = true;
    const only = (options.only || {})[p.tileId];
    return coloursOf(p.tileId)
      .filter((c, i) => only === undefined || i === only)
      .map((colour) => [0, 1, 2, 3].map((turns) => solved(p.tileId, colour, turns)));
  });
  const shapes = pieces.map((p) => {
    if (p.puzzle) return null;
    const list = [p.shape];
    for (let i = 1; i < 4; i++) list.push(C.turnedShape(list[i - 1]));
    return list;
  });

  // The tiles' puzzles never change now, so remember their connections.
  const real = C.getConnections;
  const cache = new Map();
  C.getConnections = (p) => {
    if (p === puzzle) return real(p);
    if (!cache.has(p)) cache.set(p, real(p));
    return cache.get(p);
  };

  // A position: row, col, turns and colour of every piece, plus changes used.
  function set(state) {
    pieces.forEach((p) => (puzzle.cells[p.row][p.col] = null));
    state.items.forEach(([row, col, turns, v], i) => {
      const p = pieces[i];
      Object.assign(p, { row, col, turns });
      if (p.puzzle) p.puzzle = variants[i][v][turns];
      else p.shape = shapes[i][turns];
      puzzle.cells[row][col] = p;
    });
  }
  const key = (s) => s.used + '|' + s.items.join(';');

  let starts = [{ used: 0, items: pieces.map((p) => [p.row, p.col, 0, 0]) }];
  variants.forEach((list, i) => {
    if (list.length < 2) return;
    starts = starts.concat(starts.map((s) => ({ used: 0, items: s.items.map((x, j) => (j === i ? [x[0], x[1], x[2], 1] : x)) })));
  });

  const seen = new Set(starts.map(key));
  let frontier = starts.map((state) => ({ state, moves: 0, changes: 0 }));
  let result = null;
  try {
    while (frontier.length && !result) {
      const next = [];
      for (const node of frontier) {
        const state = node.state;
        set(state);
        if (C.getConnections(puzzle).valid.some((n) => n.type === goal)) {
          result = { moves: node.moves, changes: node.changes, state };
          break;
        }
        const push = (items, used, move, change) => {
          const s = { used, items };
          const k = key(s);
          if (seen.has(k)) return;
          seen.add(k);
          next.push({ state: s, moves: node.moves + move, changes: node.changes + change });
        };
        const where = (i, patch) => state.items.map((x, j) => (j === i ? patch : x));
        pieces.forEach((p, i) => {
          const [row, col, turns, v] = state.items[i];
          Object.keys(C.DIRS).forEach((dir) => {
            if (!C.canMove(puzzle, p, dir)) return;
            const t = C.targetOf(p, dir);
            push(where(i, [t.row, t.col, turns, v]), state.used, 1, 0);
          });
          if (C.canRotate(puzzle, p)) push(where(i, [row, col, (turns + 1) % 4, v]), state.used, 1, 0);
          pieces.forEach((other, j) => {
            if (!C.canSwap(puzzle, p, other)) return;
            const o = state.items[j];
            push(state.items.map((x, k) => (k === i ? [o[0], o[1], turns, v] : k === j ? [row, col, o[2], o[3]] : x)), state.used, 1, 0);
          });
          if (variants[i].length > 1 && state.used < (options.changes || 0)) {
            push(where(i, [row, col, turns, 1 - v]), state.used + 1, 0, 1);
          }
        });
      }
      frontier = next;
    }
  } finally {
    C.getConnections = real;
  }
  return result && { moves: result.moves, changes: result.changes };
}

// ---------------------------------------------------------------------------
check('the level is in the colour set, in the Flow look', [DATA.set, DATA.look], ['colour', 'flow-juice']);
check('it has a menu button', C.menuItems(new Set()).some((b) => b.set === 'colour' && b.label === 'Colours'), true);
{
  const level = C.loadLevel(DATA);
  const all = [level.root, ...Object.values(level.puzzles)];
  check('it has 3 layers', level.layers, 3);
  check('every grid is 3x3', all.every((p) => p.size === 3), true);
  check('it starts on a', level.first, level.puzzles.a);
  // Two connections of different colours at once would make a tile slide
  // whatever it holds. Two corner paths need 3 pieces each, and two straight
  // paths would have to cross (there are no crosses), so neither can happen.
  const corners = (p, colour) => {
    const [x, y] = p.points.filter((s) => p.pointTypes[s] === colour);
    return !(x === 'left' && y === 'right') && !(x === 'right' && y === 'left') && !(x === 'top' && y === 'bottom');
  };
  check('no puzzle can be connected in two colours at once',
    all.filter((p) => p.points.length === 4).every((p) => !corners(p, p.pointTypes.top) || p.pieces.length <= 5), true);
}

// Layer 1: [puzzle, first colour, its points, fewest moves, second colour, its points, fewest moves]
[
  ['a', 'swap', 'top+left', 2, 'slide', 'right+bottom', 3],
  ['b', 'rotate', 'top+right', 2, 'slide', 'bottom+left', 3],
  ['c', 'slide', 'top+left', 3, 'swap', 'right+bottom', 2],
  ['d', 'slide', 'top+left', 3, 'swap', 'right+bottom', 4],
  ['e', 'swap', 'right+left', 4, 'slide', 'top+bottom', 3],
  ['f', 'slide', 'top+right', 2, 'rotate', 'bottom+left', 3],
  ['g', 'rotate', 'right+bottom', 4, 'slide', 'top+left', 3],
].forEach(([id, c1, p1, m1, c2, p2, m2]) => {
  const found = search(C.loadLevel(DATA).puzzles[id], { maxMoves: 4 });
  check(id + ': ' + c1 + ' in ' + m1 + ' moves, ' + c2 + ' in ' + m2, [found[p1] && found[p1].moves, found[p2] && found[p2].moves], [m1, m2]);
  const types = [undefined, c2].map((colour) => {
    const level = C.loadLevel(DATA);
    C.debugSolve(level, level.puzzles[id], C.recordStarts(level), colour);
    const tile = level.tileOf.get(level.puzzles[id]);
    tile.visited = true;
    return C.tileType(tile);
  });
  check(id + ': its tile takes either colour', types, [c1, c2]);
});

// hue-1: choose each tile's colour once, and it must be that one.
check('hue-1: 4 moves, no tile changes colour', recolourSearch('hue-1', 'slide'), { moves: 4, changes: 0 });
['a', 'b', 'c'].forEach((id) => {
  check('hue-1: not with ' + id + ' in its other colour', recolourSearch('hue-1', 'slide', { only: { [id]: 1 } }), null);
});

// hue-2: amber first; blue needs d to change colour halfway.
check('hue-2: amber in 3 moves', recolourSearch('hue-2', 'swap'), { moves: 3, changes: 0 });
check('hue-2: blue is impossible without a change', recolourSearch('hue-2', 'slide'), null);
check('hue-2: blue in 3 moves and 1 change', recolourSearch('hue-2', 'slide', { changes: 1 }), { moves: 3, changes: 1 });
check('hue-2: that change is d', recolourSearch('hue-2', 'slide', { changes: 1, only: { d: 0 } }), null);

// hue-3: green needs g turned while green, then re-solved blue.
check('hue-3: green is impossible without a change', recolourSearch('hue-3', 'rotate'), null);
check('hue-3: green in 3 moves and 1 change', recolourSearch('hue-3', 'rotate', { changes: 1 }), { moves: 3, changes: 1 });
check('hue-3: g has to be green for part of it', recolourSearch('hue-3', 'rotate', { changes: 1, only: { g: 1 } }), null);
check('hue-3: it can also be solved blue', !!recolourSearch('hue-3', 'slide', { changes: 1 }), true);

// The top has two ways, and both need one change: hue-2 jumps round as amber
// and is re-solved blue (the stored one), or hue-3 turns as green and is
// re-solved blue.
check('top: impossible without a change', recolourSearch('top', 'slide'), null);
check('top: 5 moves and 1 change', recolourSearch('top', 'slide', { changes: 1 }), { moves: 5, changes: 1 });
check('top: not with hue-2 amber all the way', recolourSearch('top', 'slide', { changes: 1, only: { 'hue-2': 0 } }), null);
check('top: with hue-2 blue all along, hue-3 changes instead', recolourSearch('top', 'slide', { changes: 1, only: { 'hue-2': 1 } }), { moves: 5, changes: 1 });
check('top: hue-3 has to be green for some of it', recolourSearch('top', 'slide', { changes: 1, only: { 'hue-3': 1 } }), null);

// The C key's stored solutions really use the changes.
{
  const level = C.loadLevel(DATA);
  C.debugSolve(level, level.root, C.recordStarts(level));
  check('top: the stored solution ends connected', C.getConnections(level.root).joinedPoints, ['right', 'bottom']);
  check('top: with hue-2 now blue', C.tileType(level.tileOf.get(level.puzzles['hue-2'])), 'slide');
}

finish();
