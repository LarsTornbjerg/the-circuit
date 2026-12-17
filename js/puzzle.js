// Puzzle model and move rules. The same code runs every layer
// (sub-puzzles and the overview), so it knows nothing about drawing.
window.Circuit = window.Circuit || {};

(function (C) {
  C.DIRS = {
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 },
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 },
  };

  function key(row, col) {
    return row + ',' + col;
  }

  // Checks that `at` is a [row, col] pair inside a grid of this size.
  function checkCell(at, size, where) {
    const ok = Array.isArray(at) && at.length === 2 &&
      at.every((n) => Number.isInteger(n) && n >= 0 && n < size);
    if (!ok) throw new Error(where + ': ' + JSON.stringify(at) + ' is not a cell in a ' + size + 'x' + size + ' grid');
  }

  // The three types. Every connection point has one, and so does every piece:
  //   'slide'  - blue: slides one cell at a time
  //   'swap'   - amber: trades places with another piece or tile
  //   'rotate' - green: turns in place (the turning itself comes in milestone 16)
  //   'meta'   - purple (experimental): a tile that can be carried in the
  //              inventory and dropped into any empty cell (js/inventory.js).
  //              Only tiles can be meta, never a plain piece.
  //   'rose'   - focus swap prototype: only a colour for a whole puzzle (never
  //              for a piece), used to link boxes to it
  C.TYPES = ['slide', 'swap', 'rotate', 'meta', 'rose'];

  // Builds a puzzle from level data:
  //   { points, types, blocked, cells: [{ at: [row, col], piece, type }  or  { at, id, puzzle }  or  { at, box }] }
  // A cell with `box` (focus swap prototype) holds a linked box: see C.makeBox.
  // A cell with `puzzle` holds a whole sub-puzzle (a tile), which is built the
  // same way, so any depth of nesting works. `where` names the puzzle in errors.
  //
  // `types` gives the type of each connection point, e.g. { left: 'swap' }.
  // A point that isn't listed is a 'slide' point.
  // A piece cell can have `type` ('slide' if left out). A tile has no type of
  // its own: it takes the type of the points its inner puzzle joins (C.tileType).
  C.createPuzzle = function (data, where) {
    where = where || 'puzzle';
    const size = data.size || 5;
    const cells = Array.from({ length: size }, () => Array(size).fill(null));
    const blocked = new Set();
    const pieces = [];
    const points = data.points || [];

    points.forEach((side) => {
      if (!C.SIDES.includes(side)) throw new Error(where + ': unknown point "' + side + '"');
    });
    if (new Set(points).size !== points.length) throw new Error(where + ': a point is listed twice');

    // The type of every active point (pointTypes.left is 'slide', 'swap' or 'rotate').
    const pointTypes = {};
    points.forEach((side) => (pointTypes[side] = 'slide'));
    Object.entries(data.types || {}).forEach(([side, type]) => {
      if (!points.includes(side)) throw new Error(where + ': types names "' + side + '", which is not one of its points');
      if (!C.TYPES.includes(type)) throw new Error(where + ': unknown type "' + type + '" for the ' + side + ' point');
      pointTypes[side] = type;
    });

    (data.blocked || []).forEach((at) => {
      checkCell(at, size, where + ' blocked cell');
      blocked.add(key(at[0], at[1]));
    });

    (data.cells || []).forEach((entry, index) => {
      checkCell(entry.at, size, where + ' cell');
      const [row, col] = entry.at;
      if (blocked.has(key(row, col)) || cells[row][col]) {
        throw new Error(where + ': cell ' + key(row, col) + ' is already taken');
      }

      if (entry.swap !== undefined) {
        throw new Error(where + ': cell ' + key(row, col) + ' has "swap", which is gone: give a piece type: \'swap\', or a tile swap points (types)');
      }

      let piece;
      if (entry.box !== undefined) {
        if (entry.piece !== undefined || entry.puzzle !== undefined) {
          throw new Error(where + ': cell ' + key(row, col) + ' has a box and something else');
        }
        piece = C.makeBox(entry.box, index + 1, row, col);
      } else if (entry.piece !== undefined && entry.puzzle !== undefined) {
        throw new Error(where + ': cell ' + key(row, col) + ' has both a piece and a puzzle');
      } else if (entry.puzzle !== undefined) {
        // A tile: its openings come from its inner wiring (see C.wiringOf).
        // `visited` turns true the first time the player enters it.
        if (!entry.id) throw new Error(where + ': the puzzle at ' + key(row, col) + ' needs an id');
        if (entry.type !== undefined) {
          throw new Error(where + ': tile "' + entry.id + '" has a type, but a tile takes its type from the points its puzzle joins');
        }
        const inner = C.createPuzzle(entry.puzzle, 'puzzle "' + entry.id + '"');
        // `lock: n` (optional): the tile is locked until n other tiles of this puzzle have been
        // solved (see C.updateLocks). `solvedOnce` remembers that this tile has been solved.
        if (entry.lock !== undefined && !(Number.isInteger(entry.lock) && entry.lock > 0)) {
          throw new Error(where + ': tile "' + entry.id + '" has a lock that is not a whole number above 0');
        }
        // `unlock: ['swap', 'rotate']` (optional, instead of `lock`): a colour lock. The tile opens
        // once a solved tile of each listed type is in the same puzzle (see C.unlockNeeds).
        // `counts: false` means this tile never counts towards another tile's colour lock.
        let unlock = null;
        if (entry.unlock !== undefined) {
          const kinds = ['slide', 'swap', 'rotate'];
          if (!Array.isArray(entry.unlock) || entry.unlock.length === 0 || !entry.unlock.every((t) => kinds.includes(t))) {
            throw new Error(where + ': tile "' + entry.id + '" has an unlock that is not a list of slide, swap or rotate');
          }
          if (entry.lock !== undefined) throw new Error(where + ': tile "' + entry.id + '" has both a lock and an unlock');
          unlock = entry.unlock.slice();
        }
        piece = {
          id: index + 1, shape: null, tileId: entry.id, puzzle: inner, visited: false, turns: 0, row, col,
          lock: unlock ? unlock.length : (entry.lock || 0), unlock, counts: entry.counts !== false, solvedType: null,
          opened: false, solvedOnce: false,
        };
      } else {
        if (!C.SHAPES[entry.piece]) throw new Error(where + ': unknown piece "' + entry.piece + '" at ' + key(row, col));
        const type = entry.type === undefined ? 'slide' : entry.type;
        if (!C.TYPES.includes(type)) throw new Error(where + ': unknown type "' + type + '" at ' + key(row, col));
        if (type === 'rose') throw new Error(where + ': the piece at ' + key(row, col) + ' is "rose", which is only a colour for a whole puzzle');
        if (type === 'meta') throw new Error(where + ': the piece at ' + key(row, col) + ' is "meta", but only tiles can be meta (give a puzzle meta points instead)');
        piece = { id: index + 1, shape: entry.piece, type, turns: 0, row, col };
      }
      cells[row][col] = piece;
      pieces.push(piece);
    });

    // `name` is shown above the grid while the player is in this puzzle.
    return { size, points, pointTypes, blocked, cells, pieces, name: data.name || '' };
  };

  // A linked box (focus swap prototype) is a piece whose shape comes from
  // another puzzle, the one with the id `from`. While that puzzle has no valid
  // connection the box is closed: no shape and no openings. Once it is
  // connected, the box has the same shape (a straight or a corner). It follows
  // that puzzle live. A box never moves, closed or open.
  // C.loadLevel fills in `source` (that puzzle) and `colour` (its points' type).
  C.makeBox = function (from, id, row, col) {
    const box = { id, box: from, source: null, colour: null, type: 'slide', turns: 0, row, col };
    // `shape` is worked out each time it is read, so it is never out of date.
    Object.defineProperty(box, 'shape', { enumerable: true, get: () => C.boxShape(box) });
    return box;
  };

  // The shape a box has right now: a name from C.SHAPES, or null while closed.
  C.boxShape = function (box) {
    if (!box.source) return null;
    const joined = C.getConnections(box.source).joinedPoints;
    return Object.keys(C.SHAPES).find((name) =>
      C.SHAPES[name].length === joined.length && joined.every((side) => C.SHAPES[name].includes(side))) || null;
  };

  C.inBounds = function (puzzle, row, col) {
    return row >= 0 && col >= 0 && row < puzzle.size && col < puzzle.size;
  };

  C.isBlocked = function (puzzle, row, col) {
    return puzzle.blocked.has(key(row, col));
  };

  C.isEmpty = function (puzzle, row, col) {
    return C.inBounds(puzzle, row, col) && !C.isBlocked(puzzle, row, col) && !puzzle.cells[row][col];
  };

  C.targetOf = function (piece, dir) {
    const d = C.DIRS[dir];
    return { row: piece.row + d.dr, col: piece.col + d.dc };
  };

  // Basic pieces can always move. A tile can only move while it is powered;
  // unvisited and unpowered tiles act like blocked cells.
  // A linked box never moves.
  C.isMovable = function (piece) {
    if (piece.box || C.isLocked(piece)) return false;
    return !piece.puzzle || C.tileState(piece) === 'powered';
  };

  // ---------------------------------------------------------------------------
  // Locks: a tile with `lock: n` can't be entered, moved, swapped or turned until n tiles
  // in the same puzzle have been solved. "Solved" means it was solved at some point (it
  // stays counted if it breaks again), and a tile that is itself still locked never counts.
  // ---------------------------------------------------------------------------
  C.isLocked = function (piece) {
    return !!piece.lock && !piece.opened;
  };

  // How many more tiles must be solved before this locked tile opens (0 once it has).
  C.lockRemaining = function (puzzle, tile) {
    if (!C.isLocked(tile)) return 0;
    if (tile.unlock) return C.unlockNeeds(puzzle, tile).filter((need) => !need.met).length;
    const solved = puzzle.pieces.filter((p) => p !== tile && p.puzzle && p.solvedOnce && !C.isLocked(p)).length;
    return Math.max(0, tile.lock - solved);
  };

  // Colour locks: one entry per type in the tile's `unlock` list, { type, met }. A need is met
  // when another tile of the puzzle was solved in that type (the type it had when it was last
  // solved) and is not locked itself. One solved tile fills one need, so a list with two swaps
  // needs two solved swap tiles. A tile with `counts: false` and the tile itself never count.
  C.unlockNeeds = function (puzzle, tile) {
    if (!tile.unlock) return [];
    const available = {};
    puzzle.pieces.forEach((p) => {
      if (p !== tile && p.puzzle && p.counts && p.solvedOnce && !C.isLocked(p) && p.solvedType) {
        available[p.solvedType] = (available[p.solvedType] || 0) + 1;
      }
    });
    const used = {};
    return tile.unlock.map((type) => {
      const n = used[type] || 0;
      used[type] = n + 1;
      return { type, met: (available[type] || 0) > n };
    });
  };

  // The type a tile will have once it is solved, judged from its points: the one type they all
  // share, or null when they are mixed (a colour tile).
  C.tileKind = function (tile) {
    const kinds = new Set(tile.puzzle.points.map((side) => tile.puzzle.pointTypes[side]));
    return kinds.size === 1 ? [...kinds][0] : null;
  };

  // Tiles the player could solve to fill the colour lock's open needs: unsolved tiles that count
  // and will have a type that is still needed. (Used for the hint when a locked tile is touched.)
  C.unlockHelpers = function (puzzle, tile) {
    const open = new Set(C.unlockNeeds(puzzle, tile).filter((need) => !need.met).map((need) => need.type));
    return puzzle.pieces.filter((p) => p !== tile && p.puzzle && p.counts && !p.solvedOnce && open.has(C.tileKind(p)));
  };

  // Notes every tile that is solved right now, then opens every lock that has its count
  // (opening one can count towards the next, so it repeats). Returns the tiles that opened.
  C.updateLocks = function (puzzle) {
    const opened = [];
    let again = true;
    while (again) {
      again = false;
      // Inside the loop, so a tile that has just opened and is already solved counts too.
      puzzle.pieces.forEach((p) => {
        if (p.puzzle && !C.isLocked(p) && C.tileState(p) === 'powered') {
          p.solvedOnce = true;
          p.solvedType = C.tileType(p) || 'slide'; // the colour it was solved in (for colour locks)
        }
      });
      puzzle.pieces.forEach((p) => {
        if (C.isLocked(p) && C.lockRemaining(puzzle, p) === 0) {
          p.opened = true;
          opened.push(p);
          again = true;
        }
      });
    }
    return opened;
  };

  // How a piece or tile moves right now: 'slide', 'swap' or 'rotate'.
  // A plain piece keeps the type the level gives it. A tile takes its type from
  // the points its inner puzzle joins, so it can change when the player
  // re-solves it, and it is null while the tile has no valid connection.
  C.moveTypeOf = function (piece) {
    return piece.puzzle ? C.tileType(piece) : piece.type;
  };

  // A piece slides exactly one cell, and only into an empty cell inside the grid.
  // Only 'slide' pieces and tiles slide.
  C.canMove = function (puzzle, piece, dir) {
    const t = C.targetOf(piece, dir);
    return C.isMovable(piece) && C.moveTypeOf(piece) === 'slide' && C.isEmpty(puzzle, t.row, t.col);
  };

  C.movePiece = function (puzzle, piece, dir) {
    if (!C.canMove(puzzle, piece, dir)) return false;
    const t = C.targetOf(piece, dir);
    puzzle.cells[piece.row][piece.col] = null;
    piece.row = t.row;
    piece.col = t.col;
    puzzle.cells[t.row][t.col] = piece;
    return true;
  };

  // ---------------------------------------------------------------------------
  // Swapping: a swap piece (or swap tile) trades places with one other piece
  // or tile anywhere in the same grid. The two don't have to be neighbours,
  // and nothing between them gets in the way. The other one can be any type;
  // swapping never changes how either of them moves.
  // Blocked and empty cells hold nothing, so they can never be swapped with.
  // Both must be ready to move: a tile only while it is powered (plain pieces
  // have no power state, so they always can).
  // ---------------------------------------------------------------------------
  C.canSwap = function (puzzle, swapper, other) {
    if (!swapper || !other || swapper === other) return false;
    // Both must sit in this puzzle's grid.
    if (puzzle.cells[swapper.row][swapper.col] !== swapper) return false;
    if (puzzle.cells[other.row][other.col] !== other) return false;
    return C.isMovable(swapper) && C.isMovable(other) && C.moveTypeOf(swapper) === 'swap';
  };

  // Every piece or tile the swapper could swap with right now
  // (milestone 10 lights these up while the player drags a swap line).
  C.swapTargets = function (puzzle, swapper) {
    return puzzle.pieces.filter((other) => C.canSwap(puzzle, swapper, other));
  };

  // The piece or tile in cell (row, col) if the swapper may swap with it,
  // otherwise null. Input uses this to light up the target under the
  // pointer while the player drags a swap line.
  C.swapTargetAt = function (puzzle, swapper, row, col) {
    if (!C.inBounds(puzzle, row, col)) return null;
    const other = puzzle.cells[row][col];
    return C.canSwap(puzzle, swapper, other) ? other : null;
  };

  // Swaps the two, if allowed. Each ends up exactly in the other's cell.
  C.swapPieces = function (puzzle, swapper, other) {
    if (!C.canSwap(puzzle, swapper, other)) return false;
    const { row, col } = swapper;
    swapper.row = other.row;
    swapper.col = other.col;
    other.row = row;
    other.col = col;
    puzzle.cells[swapper.row][swapper.col] = swapper;
    puzzle.cells[other.row][other.col] = other;
    return true;
  };

  // ---------------------------------------------------------------------------
  // Rotating: a rotation piece (or rotation tile) turns a quarter turn
  // clockwise in place. It never slides or swaps. A tile can only turn while
  // it is powered (plain pieces have no power state, so they always can).
  // Turning a tile turns the whole puzzle inside it: its grid, pieces,
  // blocked cells and connection points (with their types), and every puzzle
  // nested deeper, so its openings one layer up turn with it.
  // ---------------------------------------------------------------------------

  // Where each side ends up after a quarter turn clockwise.
  C.CLOCKWISE = { top: 'right', right: 'bottom', bottom: 'left', left: 'top' };

  // The piece name a shape becomes after a quarter turn clockwise, e.g.
  // 'straight-h' -> 'straight-v', 'corner-top-right' -> 'corner-right-bottom'.
  C.turnedShape = function (shape) {
    const sides = C.SHAPES[shape].map((side) => C.CLOCKWISE[side]);
    return Object.keys(C.SHAPES).find((name) =>
      C.SHAPES[name].length === sides.length && sides.every((side) => C.SHAPES[name].includes(side)));
  };

  // Turns a whole puzzle a quarter turn clockwise, in place (the same puzzle
  // object, so the level's lookups like tileOf still work). The cell at
  // (row, col) moves to (col, size - 1 - row).
  C.turnPuzzle = function (puzzle) {
    const n = puzzle.size;
    const turnCell = (row, col) => [col, n - 1 - row];

    // Connection points move to the next side, keeping their types.
    const pointTypes = {};
    puzzle.points.forEach((side) => (pointTypes[C.CLOCKWISE[side]] = puzzle.pointTypes[side]));
    puzzle.points = C.SIDES.filter((side) => side in pointTypes);
    puzzle.pointTypes = pointTypes;

    // Blocked cells move.
    puzzle.blocked = new Set([...puzzle.blocked].map((k) => {
      const [row, col] = k.split(',').map(Number);
      return turnCell(row, col).join(',');
    }));

    // Every piece moves and turns with the grid.
    puzzle.cells = Array.from({ length: n }, () => Array(n).fill(null));
    puzzle.pieces.forEach((piece) => {
      [piece.row, piece.col] = turnCell(piece.row, piece.col);
      puzzle.cells[piece.row][piece.col] = piece;
      C.turnPiece(piece);
    });
  };

  // Turns one piece or tile a quarter turn clockwise, without checking the
  // rules (C.rotatePiece checks them). `turns` counts quarter turns from the
  // start (0 to 3), so the search can tell orientations apart.
  C.turnPiece = function (piece) {
    if (piece.puzzle) C.turnPuzzle(piece.puzzle);
    else piece.shape = C.turnedShape(piece.shape);
    piece.turns = (piece.turns + 1) % 4;
  };

  // True when the player may turn this piece or tile right now.
  C.canRotate = function (puzzle, piece) {
    if (!piece || puzzle.cells[piece.row][piece.col] !== piece) return false;
    return C.isMovable(piece) && C.moveTypeOf(piece) === 'rotate';
  };

  // The rotate move: turns the piece or tile, if allowed.
  C.rotatePiece = function (puzzle, piece) {
    if (!C.canRotate(puzzle, piece)) return false;
    C.turnPiece(piece);
    return true;
  };

  // ---------------------------------------------------------------------------
  // Wiring: which sides of a cell are joined to each other.
  //
  // A piece's wiring is a list of groups. Sides in the same group are joined
  // inside the piece; sides in different groups are not.
  //   basic piece -> one group: 't-no-left' gives [['top', 'right', 'bottom']]
  //   tile        -> one group per valid network inside its sub-puzzle. A
  //                  sub-puzzle joining top+left and, separately, right+bottom
  //                  gives [['top', 'left'], ['right', 'bottom']]: two corners.
  // An unvisited tile has no wiring. This works at any depth, because the
  // connections inside a sub-puzzle can run through tiles of their own.
  // ---------------------------------------------------------------------------
  const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  const SIDE_TO_DIR = { top: 'up', bottom: 'down', left: 'left', right: 'right' };

  C.wiringOf = function (piece) {
    if (piece.box) {
      const shape = piece.shape; // worked out once
      return shape ? [C.SHAPES[shape]] : [];
    }
    if (piece.shape) return [C.SHAPES[piece.shape]];
    if (!piece.visited) return [];
    return C.getConnections(piece.puzzle).valid.map((n) => n.points);
  };

  // Every side the piece opens to, from all of its groups.
  C.openingsOf = function (piece) {
    return C.wiringOf(piece).flat();
  };

  // A tile is 'unvisited' (never entered), 'unpowered' (entered, but no valid
  // connection inside right now) or 'powered'.
  C.tileState = function (tile) {
    if (!tile.visited) return 'unvisited';
    return C.getConnections(tile.puzzle).solved ? 'powered' : 'unpowered';
  };

  // A tile's type: the type of the points its inner puzzle joins. null while
  // it is unvisited or unpowered (it has no type, and can't move anyway).
  // If the puzzle joins points of two different types at once (two separate
  // valid connections), the tile stays a 'slide' tile. Levels should avoid that.
  C.tileType = function (tile) {
    if (!tile.visited) return null;
    const types = new Set(C.getConnections(tile.puzzle).valid.map((n) => n.type));
    if (types.size === 0) return null;
    return types.size === 1 ? [...types][0] : 'slide';
  };

  // ---------------------------------------------------------------------------
  // Connections
  // ---------------------------------------------------------------------------

  // True when the piece sits in the edge cell that touches the point on `side`
  // (the middle cell of that edge).
  function touchesPoint(puzzle, piece, side) {
    const mid = Math.floor(puzzle.size / 2);
    const last = puzzle.size - 1;
    if (side === 'top') return piece.row === 0 && piece.col === mid;
    if (side === 'bottom') return piece.row === last && piece.col === mid;
    if (side === 'left') return piece.col === 0 && piece.row === mid;
    return piece.col === last && piece.row === mid; // right
  }

  // Groups wires into networks. Current runs through one group of a piece at a
  // time, and two neighbouring pieces are linked when both open towards each
  // other. Each network lists:
  //   wires  - [{ piece, group, sides }]: the groups it runs through
  //   pieces - the pieces it touches, each once
  //   points - the active points it reaches, in the order top, right, bottom, left
  C.findNetworks = function (puzzle) {
    // Work out every piece's wiring once (for tiles this solves the sub-puzzle).
    const wiring = new Map(puzzle.pieces.map((p) => [p, C.wiringOf(p)]));
    const seen = new Set(); // "pieceId:group" for every group already in a network
    const networks = [];

    puzzle.pieces.forEach((startPiece) => {
      wiring.get(startPiece).forEach((startSides, startGroup) => {
        if (seen.has(startPiece.id + ':' + startGroup)) return;
        seen.add(startPiece.id + ':' + startGroup);
        const network = { wires: [], pieces: [], points: [] };
        const stack = [{ piece: startPiece, group: startGroup }];

        while (stack.length) {
          const { piece, group } = stack.pop();
          const sides = wiring.get(piece)[group];
          network.wires.push({ piece, group, sides });
          if (!network.pieces.includes(piece)) network.pieces.push(piece);

          sides.forEach((side) => {
            const d = C.DIRS[SIDE_TO_DIR[side]];
            const row = piece.row + d.dr;
            const col = piece.col + d.dc;

            if (!C.inBounds(puzzle, row, col)) {
              // This opening faces outside the grid: is there an active point here?
              if (puzzle.points.includes(side) && touchesPoint(puzzle, piece, side)) {
                network.points.push(side);
              }
              return;
            }

            // Follow the link into the neighbour's group that opens back towards us.
            const next = puzzle.cells[row][col];
            if (!next) return;
            const nextGroup = wiring.get(next).findIndex((g) => g.includes(OPPOSITE[side]));
            if (nextGroup === -1) return;
            const id = next.id + ':' + nextGroup;
            if (!seen.has(id)) {
              seen.add(id);
              stack.push({ piece: next, group: nextGroup });
            }
          });
        }

        network.points = C.SIDES.filter((s) => network.points.includes(s));
        networks.push(network);
      });
    });

    return networks;
  };

  // A valid connection is a network that reaches two or more active points,
  // all of the same type (a slide point can't connect to a swap point).
  // Each valid network also gets `type`: the type of the points it joins.
  // `joinedPoints` are the sides this puzzle's tile opens to one layer up.
  //
  // Solving is the most expensive thing the game does: a tile's wiring is the
  // solution of its whole inside, so drawing one layer asks for every puzzle
  // beneath it again and again. C.withSolveCache(fn) runs fn with an answer
  // memory switched on: each puzzle is solved once while fn runs, and the memory
  // is thrown away when fn ends. Nothing may change a puzzle's pieces inside fn
  // (the drawing code only reads them). Outside it, every call solves afresh.
  let solved = null; // puzzle -> its connections, only while a withSolveCache runs
  C.withSolveCache = function (fn) {
    if (solved) return fn(); // already inside one
    solved = new Map();
    try {
      return fn();
    } finally {
      solved = null;
    }
  };

  C.getConnections = function (puzzle) {
    if (!solved) return solveConnections(puzzle);
    let answer = solved.get(puzzle);
    if (!answer) solved.set(puzzle, (answer = solveConnections(puzzle)));
    return answer;
  };

  function solveConnections(puzzle) {
    const valid = C.findNetworks(puzzle).filter((n) => {
      if (n.points.length < 2) return false;
      const types = new Set(n.points.map((side) => puzzle.pointTypes[side]));
      if (types.size !== 1) return false;
      n.type = [...types][0];
      return true;
    });
    const joined = new Set();
    valid.forEach((n) => n.points.forEach((p) => joined.add(p)));
    // Not a check, just a lookup for drawing: "pieceId:group" -> the type of
    // the valid connection that wire group is part of (it lights up in that
    // type's colour). Wire groups that aren't in one are left out.
    const liveWires = new Map();
    valid.forEach((n) => n.wires.forEach((w) => liveWires.set(w.piece.id + ':' + w.group, n.type)));
    return {
      valid,
      joinedPoints: C.SIDES.filter((side) => joined.has(side)),
      liveWires,
      solved: valid.length > 0,
    };
  }

  // A valid network as one line, walked from its point `from`: the pieces and
  // tiles in order, [{ piece, group, entry, exit }], with the sides the line
  // comes in and goes out. (Straight and corner pieces only: no branches.)
  C.routeSteps = function (puzzle, network, from) {
    const steps = [];
    let entry = from;
    let piece = network.pieces.find((p) => touchesPoint(puzzle, p, from) && C.wiringOf(p).some((g) => g.includes(from)));
    while (piece && steps.length <= network.pieces.length) {
      const wiring = C.wiringOf(piece);
      const group = wiring.findIndex((g) => g.includes(entry));
      if (group < 0) break;
      const exit = wiring[group].find((side) => side !== entry);
      steps.push({ piece, group, entry, exit });
      const d = C.DIRS[SIDE_TO_DIR[exit]];
      const row = piece.row + d.dr;
      const col = piece.col + d.dc;
      piece = C.inBounds(puzzle, row, col) ? puzzle.cells[row][col] : null;
      entry = OPPOSITE[exit];
    }
    return steps;
  };

  // For the power-up ripple (milestone 19): how far each part of a valid
  // network is from the network's first point, counted in steps. The ripple
  // starts at the left or top point when there is one (reading order), so it
  // runs left to right and top to bottom. The first point is step 0, the wire group touching it
  // step 1, the next one step 2, and so on; a point at the far end of a wire
  // is one step after that wire. Branches spread out at the same time, so
  // parts at the same distance get the same step.
  //   returns { wires: Map("pieceId:group" -> step), points: Map(side -> step), last }
  //   (last is the highest step)
  C.rippleSteps = function (puzzle, network) {
    const steps = { wires: new Map(), points: new Map(), last: 0 };
    const first = ['left', 'top', 'right', 'bottom'].find((side) => network.points.includes(side));
    if (!first) return steps;
    const wiring = new Map(network.pieces.map((p) => [p, C.wiringOf(p)]));
    steps.points.set(first, 0);

    // Start at the wire group of the piece that touches the first point.
    const queue = [];
    network.wires.forEach((w) => {
      if (w.sides.includes(first) && touchesPoint(puzzle, w.piece, first)) {
        steps.wires.set(w.piece.id + ':' + w.group, 1);
        queue.push(w);
      }
    });

    while (queue.length) {
      const w = queue.shift();
      const step = steps.wires.get(w.piece.id + ':' + w.group);
      steps.last = Math.max(steps.last, step);
      w.sides.forEach((side) => {
        const d = C.DIRS[SIDE_TO_DIR[side]];
        const row = w.piece.row + d.dr;
        const col = w.piece.col + d.dc;
        if (!C.inBounds(puzzle, row, col)) {
          // An opening to a point of this network.
          if (network.points.includes(side) && touchesPoint(puzzle, w.piece, side) && !steps.points.has(side)) {
            steps.points.set(side, step + 1);
            steps.last = Math.max(steps.last, step + 1);
          }
          return;
        }
        const next = puzzle.cells[row][col];
        if (!next || !network.pieces.includes(next)) return;
        const group = wiring.get(next).findIndex((g) => g.includes(OPPOSITE[side]));
        if (group === -1 || steps.wires.has(next.id + ':' + group)) return;
        steps.wires.set(next.id + ':' + group, step + 1);
        queue.push({ piece: next, group, sides: wiring.get(next)[group] });
      });
    }
    return steps;
  };
})(window.Circuit);
