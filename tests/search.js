// Shared search for level design (used by tests/solve-level.js and the tests).
// Not part of the game: used by the tests and the level editor (editor.html).
//
// search(puzzle, options) tries every possible move (slides, swaps and turns), then
// every move after that, and so on (a "breadth-first search"), so the first
// time it sees a set of joined points is the fewest moves to make it.
// Like the game, it stops searching past a solved position, because the game
// zooms out as soon as a move solves the puzzle.
//
//   options.maxMoves  - stop after this many moves (default 6)
//   options.allowSwap - optional function (swapper, other) -> false to leave
//                       that swap out (to prove a puzzle needs a certain swap)
//
// Returns { shape: { moves, slides, swaps, turns, path } } for every set of joined
// points it reached, e.g. 'right+left'. `path` is the list of moves, written
// like the debug solutions in js/debug.js:
//   [row, col, 'down']        - slide the piece at (row, col) one step
//   [row, col, toRow, toCol]  - swap the piece at (row, col) with the one at (toRow, toCol)
//   [row, col, 'turn']        - turn the rotation piece or tile at (row, col) clockwise
//
// The tiles inside the puzzle don't change while it searches, so their
// wiring and power are worked out once and remembered (much faster for
// overviews and the top layer).
const C = window.Circuit;
const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };

function search(puzzle, options) {
  const maxMoves = (options && options.maxMoves) || 6;
  const allowSwap = (options && options.allowSwap) || (() => true);

  // Remember each tile's wiring and state for the whole search.
  const realWiring = C.wiringOf;
  const realState = C.tileState;
  const wiringCache = new Map();
  const stateCache = new Map();
  C.wiringOf = (p) => {
    if (!p.puzzle) return realWiring(p);
    // A turned tile is wired differently, so remember each orientation.
    if (!wiringCache.has(p)) wiringCache.set(p, []);
    const byTurns = wiringCache.get(p);
    if (!byTurns[p.turns]) byTurns[p.turns] = realWiring(p);
    return byTurns[p.turns];
  };
  C.tileState = (p) => {
    if (!stateCache.has(p)) stateCache.set(p, realState(p));
    return stateCache.get(p);
  };
  const realType = C.tileType;
  const typeCache = new Map();
  C.tileType = (p) => {
    if (!typeCache.has(p)) typeCache.set(p, realType(p));
    return typeCache.get(p);
  };

  // A position is written as a string: every piece's row,col,turns in order.
  // (Turning a tile turns the puzzle inside it, so setPosition turns it the
  // rest of the way round to the orientation it needs.)
  const positionOf = () => puzzle.pieces.map((p) => p.row + ',' + p.col + ',' + p.turns).join(';');
  function setPosition(position) {
    puzzle.pieces.forEach((p) => (puzzle.cells[p.row][p.col] = null));
    position.split(';').forEach((rct, i) => {
      const p = puzzle.pieces[i];
      const [row, col, turns] = rct.split(',').map(Number);
      [p.row, p.col] = [row, col];
      while (p.turns !== turns) C.turnPiece(p);
      puzzle.cells[p.row][p.col] = p;
    });
  }

  const start = positionOf();
  const cameFrom = new Map([[start, null]]); // position -> { from, move }
  const pathTo = (position) => {
    const path = [];
    for (let step = cameFrom.get(position); step; step = cameFrom.get(step.from)) path.unshift(step.move);
    return path;
  };

  const fewest = {};
  let frontier = [start];
  try {
    for (let moves = 0; moves <= maxMoves && frontier.length; moves++) {
      const next = [];
      frontier.forEach((position) => {
        setPosition(position);
        const connections = C.getConnections(puzzle);
        const shape = connections.joinedPoints.join('+') || 'nothing joined';
        if (!(shape in fewest)) {
          const path = pathTo(position);
          const swaps = path.filter((m) => m.length === 4).length;
          const turns = path.filter((m) => m[2] === 'turn').length;
          fewest[shape] = { moves, slides: moves - swaps - turns, swaps, turns, path };
        }
        if ((connections.solved && moves > 0) || moves === maxMoves) return;

        const visit = (move) => {
          const after = positionOf();
          if (!cameFrom.has(after)) {
            cameFrom.set(after, { from: position, move });
            next.push(after);
          }
        };

        // Every slide: make it, note the new position, then slide straight back.
        puzzle.pieces.forEach((piece) => {
          Object.keys(C.DIRS).forEach((dir) => {
            const move = [piece.row, piece.col, dir];
            if (!C.movePiece(puzzle, piece, dir)) return;
            visit(move);
            C.movePiece(puzzle, piece, BACK[dir]);
          });
        });

        // Every turn: make it, note the new position, then turn the rest of
        // the way round (three more quarter turns) back to where it was.
        puzzle.pieces.forEach((piece) => {
          if (!C.rotatePiece(puzzle, piece)) return;
          visit([piece.row, piece.col, 'turn']);
          for (let i = 0; i < 3; i++) C.turnPiece(piece);
        });

        // Every swap: make it, note the new position, then swap back.
        puzzle.pieces.forEach((swapper, i) => {
          puzzle.pieces.forEach((other, j) => {
            if (C.moveTypeOf(other) === 'swap' && j < i) return; // two swap pieces: try the pair once
            if (!C.canSwap(puzzle, swapper, other) || !allowSwap(swapper, other)) return;
            const move = [swapper.row, swapper.col, other.row, other.col];
            C.swapPieces(puzzle, swapper, other);
            visit(move);
            C.swapPieces(puzzle, swapper, other);
          });
        });
      });
      frontier = next;
    }
  } finally {
    setPosition(start);
    C.wiringOf = realWiring;
    C.tileState = realState;
    C.tileType = realType;
  }
  return fewest;
}

// couldEverConnect(puzzle, pieces, cells) - a quick check that needs no search:
// could these pieces join two of the puzzle's points if they could be put in
// any of these cells, ignoring how they move? It tries every route between two
// points through the cells and asks whether each cell on the route can get a
// different piece that opens to both of its sides. If no route works, no
// sequence of moves can ever connect the puzzle with only these pieces.
//   pieces - the pieces allowed on a route (each tile's current wiring is used)
//   cells  - the [row, col] cells a route may use
const SIDE_STEP = { top: [-1, 0, 'bottom'], bottom: [1, 0, 'top'], left: [0, -1, 'right'], right: [0, 1, 'left'] };

function couldEverConnect(puzzle, pieces, cells) {
  const free = new Set(cells.map(([r, c]) => r + ',' + c));
  const mid = Math.floor(puzzle.size / 2);
  const last = puzzle.size - 1;
  const pointCell = { top: [0, mid], bottom: [last, mid], left: [mid, 0], right: [mid, last] };
  const fits = (piece, a, b) => C.wiringOf(piece).some((g) => g.includes(a) && g.includes(b));

  // Can each cell on the route get its own piece? (Tries pieces cell by cell.)
  function assign(needs, used) {
    if (!needs.length) return true;
    const [a, b] = needs[0];
    return pieces.some((p) => !used.has(p) && fits(p, a, b) &&
      assign(needs.slice(1), new Set(used).add(p)));
  }

  // Walks every route from point `from`, entering cell (r, c) through side `inSide`.
  function walk(r, c, inSide, needs, visited, from) {
    const key = r + ',' + c;
    if (!free.has(key) || visited.has(key)) return false;
    visited = new Set(visited).add(key);
    return C.SIDES.some((out) => {
      if (out === inSide) return false;
      const here = needs.concat([[inSide, out]]);
      const [dr, dc, back] = SIDE_STEP[out];
      const nr = r + dr, nc = c + dc;
      if (!C.inBounds(puzzle, nr, nc)) {
        // Leaving the grid: only a route that ends on another active point counts.
        const end = pointCell[out];
        return out !== from && puzzle.points.includes(out) && end[0] === r && end[1] === c && assign(here, new Set());
      }
      return walk(nr, nc, back, here, visited, from);
    });
  }

  return puzzle.points.some((from) => walk(pointCell[from][0], pointCell[from][1], from, [], new Set(), from));
}

// In Node (the tests) it is exported; in the browser (the level editor) it hangs off the namespace.
C.search = search;
C.couldEverConnect = couldEverConnect;
if (typeof module !== 'undefined') module.exports = { search, couldEverConnect };
