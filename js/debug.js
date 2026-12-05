// DEBUG ONLY: press C to complete the puzzle on screen, so testing doesn't
// mean playing the whole game every time. The key only works on your own
// machine (see DEBUG_KEYS below), so it is off in the shared online version.
//
// Pressing C:
//   1. puts the puzzle on screen back where it started,
//   2. completes every tile inside it the same way (deepest first), marking
//      them visited, so an overview's tiles get the shapes it needs,
//   3. plays the puzzle's own stored solution.
// Then the game reacts like after any move: auto-return and reveals happen
// as normal. So in sub-puzzle `a`, press C to go up to the overview, C again
// to go up to layer 3.
//
// The solutions are written by hand (found with a search), one per puzzle id.
// Each is a list of moves from the puzzle's starting position:
//   [row, col, 'down']         - slide the piece at (row, col) one step
//   [row, col, toRow, toCol]   - swap the piece at (row, col) with the one at (toRow, toCol)
//   [row, col, 'turn']         - turn the rotation piece or tile at (row, col) clockwise
// `top` is the level's top layer. tests/debug.test.js checks that every
// solution still works: if a level changes, update its solution here.
window.Circuit = window.Circuit || {};

(function (C) {
  // The C key only works on your own machine: the dev server (localhost) or
  // index.html opened straight from disk (file://). On the online version
  // (GitHub Pages) it is off by itself, so players can't skip puzzles.
  const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
  const DEBUG_KEYS = typeof location !== 'undefined' &&
    (location.protocol === 'file:' || LOCAL_HOSTS.includes(location.hostname));

  C.DEBUG_SOLUTIONS = {
    'level-1': {
      // Overview 1 needs `a` as a left + bottom corner, not its easier straight.
      a: [[1, 1, 'down'], [3, 1, 'right'], [3, 2, 'up'], [3, 3, 'left'], [4, 3, 'left']],
      b: [[1, 1, 'right'], [3, 2, 'up'], [3, 3, 'up']],
      c: [[2, 2, 'down'], [3, 1, 'up'], [2, 3, 'left'], [1, 3, 'down']],
      d: [[0, 0, 'down'], [0, 2, 'down'], [0, 3, 'down'], [3, 4, 'up']],
      e: [[4, 0, 'up'], [4, 1, 'up'], [3, 3, 'left'], [1, 2, 'down'], [1, 3, 'down']],
      f: [[3, 1, 'up'], [2, 2, 'up'], [1, 2, 'up'], [2, 3, 'left'], [1, 3, 'left']],
      g: [[4, 1, 'right'], [3, 1, 'right'], [1, 1, 'right'], [2, 3, 'up'], [2, 2, 'right'], [1, 2, 'down']],
      'overview-1': [[4, 1, 'up'], [2, 2, 'down'], [4, 3, 'up']],
      // Overview 2 needs `h` as a left + bottom corner, not its easier straight.
      h: [[2, 2, 0, 2], [0, 2, 3, 2], [4, 2, 0, 0]],
      i: [[2, 1, 2, 2], [2, 2, 1, 2]],
      j: [[2, 4, 3, 2], [2, 2, 4, 2], [4, 2, 0, 0]],
      k: [[1, 2, 2, 1], [1, 2, 3, 1], [3, 1, 3, 2]],
      l: [[2, 0, 3, 1], [2, 1, 1, 3], [1, 1, 1, 2], [2, 1, 2, 3], [2, 3, 2, 4]],
      'overview-2': [[2, 0, 2, 3], [2, 1, 3, 3], [2, 2, 3, 2], [2, 0, 4, 2]],
      // Overview 3 needs `m` as a top + right corner, not its easier straight.
      m: [[3, 3, 'left'], [3, 2, 'up'], [0, 4, 'down'], [1, 4, 'down'], [2, 3, 'down'], [1, 3, 'down']],
      n: [[2, 2, 'left'], [2, 1, 'up'], [1, 2, 'down'], [3, 1, 'up'], [3, 3, 'up']],
      o: [[0, 0, 'down'], [0, 1, 'down'], [1, 2, 'up'], [1, 3, 'left'], [0, 4, 'down'], [1, 4, 'left']],
      p: [[1, 3, 'left'], [1, 1, 'left'], [0, 1, 'down'], [3, 0, 'up'], [2, 0, 'right'], [4, 1, 'up'], [3, 3, 'left']],
      'overview-3': [[0, 1, 'right'], [1, 3, 'left'], [3, 2, 'up'], [3, 3, 'up'], [1, 4, 'down']],
      // Overview 4 needs `q` as a right + bottom corner, not its easier straight.
      q: [[2, 0, 2, 3], [2, 3, 3, 2], [2, 1, 4, 2], [2, 2, 0, 0]],
      r: [[2, 1, 3, 1], [2, 1, 3, 3], [3, 2, 1, 2]],
      s: [[0, 2, 2, 1], [1, 1, 2, 2], [0, 2, 2, 3], [1, 1, 4, 2]],
      t: [[0, 2, 1, 3], [0, 2, 2, 3], [0, 2, 2, 1], [2, 2, 3, 1], [3, 1, 4, 2]],
      'overview-4': [[2, 4, 2, 2], [2, 2, 3, 2], [2, 3, 4, 2]],
      // Layer 3: overview-2 swaps overview-1 out of its pocket, then swaps a
      // vertical into the pocket in its place (see js/levels.js).
      top: [[3, 2, 0, 0], [0, 0, 2, 1], [0, 3, 2, 3], [4, 1, 'up'], [4, 3, 'up']],
    },
    // The 3x3 levels (milestone 13).
    'mini-1': {
      // Mini-1 needs `a` as a left + bottom corner, not its easier straight.
      a: [[1, 1, 'right'], [2, 1, 'up'], [2, 0, 'right']],
      b: [[0, 0, 'right'], [0, 2, 'down']],
      c: [[1, 1, 'left'], [2, 1, 'up'], [2, 2, 'up']],
      d: [[2, 1, 'up'], [2, 0, 'right'], [1, 1, 'right'], [2, 1, 'up']],
      e: [[1, 1, 'down'], [2, 1, 'right'], [1, 2, 'left'], [2, 2, 'up'], [2, 0, 'right']],
      'mini-1': [[1, 2, 'down'], [0, 1, 'right'], [0, 2, 'down']],
      // Mini-2 needs `f` as a left + bottom corner, not its easier straight.
      f: [[1, 1, 2, 2], [2, 2, 2, 1]],
      g: [[1, 2, 1, 1], [1, 0, 0, 1]],
      h: [[1, 0, 1, 2], [1, 0, 1, 1], [1, 0, 2, 1]],
      'mini-2': [[2, 1, 1, 2], [2, 1, 1, 1], [1, 1, 2, 2]],
      // Mini-3 needs `i` as a top + right corner, not its easier straight.
      i: [[2, 1, 'right'], [2, 0, 'right'], [1, 1, 'right'], [2, 1, 'up']],
      j: [[0, 1, 'down'], [2, 0, 'right'], [0, 0, 'right']],
      k: [[1, 2, 'down'], [1, 1, 'right'], [1, 0, 'right'], [2, 0, 'up']],
      'mini-3': [[0, 2, 'left'], [1, 2, 'up'], [1, 1, 'right'], [2, 1, 'up']],
      // Mini-4 needs `l` as a right + bottom corner, not its easier straight.
      l: [[1, 1, 1, 2], [1, 1, 2, 1]],
      m: [[2, 2, 0, 0], [1, 1, 0, 2], [2, 2, 2, 1]],
      n: [[1, 0, 2, 1], [0, 0, 2, 2], [0, 0, 0, 1], [0, 0, 1, 1]],
      'mini-4': [[1, 2, 2, 1], [2, 1, 1, 0], [1, 0, 1, 1]],
      // Layer 3: mini-2 swaps mini-1 out of its walled-in corner (see js/levels.js).
      'layer-3a': [[1, 0, 'up'], [0, 1, 0, 2], [2, 1, 0, 0], [2, 1, 'left'], [2, 0, 'up']],
      // The rotation layer 3 (milestone 18): everything turns.
      // Mini-5 needs `o` as a left + bottom corner, not its easier straight.
      o: [[1, 0, 'turn'], [2, 0, 'turn'], [2, 1, 'turn']],
      p: [[1, 1, 'turn'], [1, 2, 'turn'], [2, 2, 'turn']],
      q: [[0, 1, 'turn'], [1, 1, 'turn'], [1, 1, 'turn'], [1, 2, 'turn']],
      'mini-5': [[2, 1, 'turn'], [1, 2, 'turn'], [2, 0, 'turn'], [2, 2, 'turn']],
      // Mini-6 needs `r` as a top + left corner, not its easier straight.
      r: [[0, 1, 'turn'], [0, 1, 'turn'], [0, 1, 'turn'], [0, 0, 'turn']],
      s: [[1, 1, 'turn'], [2, 1, 'turn'], [2, 2, 'turn'], [1, 2, 'turn']],
      t: [[1, 1, 'turn'], [0, 1, 'turn'], [1, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn']],
      'mini-6': [[0, 1, 'turn'], [1, 2, 'turn'], [2, 0, 'turn'], [2, 0, 'turn'], [0, 2, 'turn']],
      'layer-3b': [[0, 1, 'turn'], [1, 1, 'turn'], [1, 2, 'turn']],
      // Layer 4: the rotation tile turns, the old layer 3 slides into place.
      'layer-4': [[0, 0, 'down'], [2, 0, 'right'], [0, 2, 'down'], [1, 1, 'turn'], [1, 1, 'turn']],
      // Layer 5: points of different types; the path turns up to the top point (see js/levels.js).
      top: [[2, 1, 'left'], [2, 0, 'up'], [2, 2, 1, 1], [0, 1, 'turn']],
    },
    // The redesigned Mini level (2026-12-04): sliding only up to layer 3.
    'mini-basics': {
      a: [[0, 1, 'right'], [0, 2, 'down']],
      // Mini-1 needs `b` as left + right, not its easier vertical.
      b: [[2, 0, 'up'], [2, 1, 'left'], [1, 1, 'down'], [0, 1, 'down']],
      c: [[1, 1, 'left'], [2, 1, 'up'], [2, 2, 'up']],
      'mini-1': [[0, 1, 'down'], [2, 2, 'up']],
      d: [[1, 1, 'right'], [2, 1, 'up']],
      // Layer 3 needs mini-2 as a left + top corner, so `e` is solved as one.
      e: [[0, 1, 'down'], [0, 0, 'right'], [1, 1, 'right'], [2, 1, 'up']],
      f: [[0, 2, 'down'], [1, 1, 'left'], [0, 1, 'down']],
      'mini-2': [[2, 1, 'up']],
      g: [[0, 1, 'down'], [2, 0, 'right'], [0, 0, 'right']],
      // Mini-3 needs `h` as top + bottom, not its easier horizontal.
      h: [[0, 1, 'down'], [0, 0, 'right'], [2, 1, 'left'], [2, 2, 'left']],
      'mini-3': [[0, 0, 'right'], [2, 2, 'left']],
      'layer-3': [[2, 1, 'up'], [1, 2, 'up'], [0, 2, 'left']],
      // Layer 4: the vertical A slides up, then the swap vertical W swaps the boxed-in corner out.
      top: [[3, 1, 'up'], [4, 2, 1, 2]],
    },
    'rotation-1': {
      r1: [[1, 0, 'turn'], [1, 2, 'turn']],
      r2: [[1, 0, 'right']],
      r3: [[0, 1, 'turn'], [1, 1, 'turn']],
      // The overview: r2 and r3 are vertical, so turn each once.
      top: [[1, 1, 'turn'], [1, 2, 'turn']],
    },
  };
  // The Flow look levels (milestone 20): copies of the Rotation level and of the 3x3 level.
  C.DEBUG_SOLUTIONS['flow-light'] = C.DEBUG_SOLUTIONS['rotation-1'];
  C.DEBUG_SOLUTIONS['flow-juice'] = C.DEBUG_SOLUTIONS['mini-basics']; // a copy of the 3x3 level

  // Remembers where every piece in the level starts (call once, before any
  // move), so a puzzle can be put back before its solution is played.
  C.recordStarts = function (level) {
    const starts = new Map(); // piece -> [row, col]
    (function walk(puzzle) {
      puzzle.pieces.forEach((p) => {
        starts.set(p, [p.row, p.col]);
        if (p.puzzle) walk(p.puzzle);
      });
    })(level.root);
    return starts;
  };

  // Puts every piece of the puzzle back in its starting cell, turned back to
  // its starting orientation (turning a tile back also turns its inside back).
  function reset(puzzle, starts) {
    puzzle.pieces.forEach((p) => {
      while (p.turns !== 0) C.turnPiece(p);
    });
    puzzle.pieces.forEach((p) => (puzzle.cells[p.row][p.col] = null));
    puzzle.pieces.forEach((p) => {
      [p.row, p.col] = starts.get(p);
      puzzle.cells[p.row][p.col] = p;
    });
  }

  // Plays one stored move. Returns false if it isn't allowed.
  function play(puzzle, move) {
    const piece = C.inBounds(puzzle, move[0], move[1]) ? puzzle.cells[move[0]][move[1]] : null;
    if (!piece) return false;
    if (move[2] === 'turn') return C.rotatePiece(puzzle, piece);
    if (move.length === 3) return C.movePiece(puzzle, piece, move[2]);
    const other = C.inBounds(puzzle, move[2], move[3]) ? puzzle.cells[move[2]][move[3]] : null;
    return C.swapPieces(puzzle, piece, other);
  }

  // Completes a puzzle and everything inside it (see the top of this file).
  // Throws an error naming the puzzle if a stored solution doesn't work.
  //   level  - from C.loadLevel
  //   starts - from C.recordStarts
  C.debugSolve = function (level, puzzle, starts) {
    const solutions = C.DEBUG_SOLUTIONS[level.id] || {};
    const id = puzzle === level.root ? 'top' : level.tileOf.get(puzzle).tileId;
    // If this puzzle's tile has been turned, turn it back first, so the
    // puzzle faces the way its stored solution expects.
    const tile = level.tileOf.get(puzzle);
    if (tile) while (tile.turns !== 0) C.turnPiece(tile);
    reset(puzzle, starts);
    puzzle.pieces.forEach((p) => {
      if (!p.puzzle) return;
      C.debugSolve(level, p.puzzle, starts);
      p.visited = true;
    });
    const moves = solutions[id];
    if (!moves) throw new Error('debug: no stored solution for puzzle "' + id + '"');
    moves.forEach((move, n) => {
      if (!play(puzzle, move)) throw new Error('debug: move ' + (n + 1) + ' of puzzle "' + id + '" (' + JSON.stringify(move) + ') is not allowed');
    });
  };

  // The C key (only in the browser, not in the tests).
  if (!DEBUG_KEYS || typeof document === 'undefined' || !C.game) return;
  const game = C.game;
  // Each level set has its own level, so starting cells are recorded per
  // level, as soon as the menu opens it for the first time (before the
  // player can move anything in it).
  const startsOf = new Map(); // level -> C.recordStarts(level)
  const original = game.play;
  game.play = function (set) {
    original(set);
    if (!startsOf.has(game.level)) startsOf.set(game.level, C.recordStarts(game.level));
  };
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'c' && e.key !== 'C') return;
    if (game.busy || game.inMenu || e.ctrlKey || e.metaKey || e.altKey) return;
    try {
      C.debugSolve(game.level, game.puzzle, startsOf.get(game.level));
    } catch (err) {
      console.error(err.message);
    }
    game.afterMove(game.view.update());
  });
})(window.Circuit);
