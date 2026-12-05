// Level editor logic (no drawing, no page): the helpers behind editor.html.
// They work on level data in the same nested format as js/levels.js:
//   { id, set, firstPuzzle, puzzle: { name, size, points, types, blocked, cells } }
// so they also run in Node for the tests (tests/editor.test.js).
window.Circuit = window.Circuit || {};

(function (C) {
  const E = (C.editor = {});

  E.clone = (data) => JSON.parse(JSON.stringify(data));

  // Every puzzle in a level, top first, depth first:
  //   [{ id, puzzle, parent, depth, layer }]
  // The top puzzle has the id 'top'. `layer` counts from the bottom, like the
  // game does (the deepest puzzles are layer 1).
  E.allPuzzles = function (level) {
    const out = [];
    (function walk(puzzle, id, parent, depth) {
      out.push({ id, puzzle, parent, depth });
      (puzzle.cells || []).forEach((cell) => {
        if (cell.puzzle) walk(cell.puzzle, cell.id, puzzle, depth + 1);
      });
    })(level.puzzle, 'top', null, 0);
    const deepest = Math.max(...out.map((e) => e.depth));
    out.forEach((e) => (e.layer = deepest - e.depth + 1));
    return out;
  };

  E.cellAt = (puzzle, row, col) => puzzle.cells.find((c) => c.at[0] === row && c.at[1] === col) || null;
  E.isBlocked = (puzzle, row, col) => puzzle.blocked.some((b) => b[0] === row && b[1] === col);

  // The first free tile id: a, b, c ... z, then t1, t2 ... Never 'top'.
  E.nextTileId = function (level) {
    const used = new Set(E.allPuzzles(level).map((e) => e.id));
    for (let i = 0; i < 26; i++) {
      const id = String.fromCharCode(97 + i);
      if (!used.has(id)) return id;
    }
    for (let n = 1; ; n++) if (!used.has('t' + n)) return 't' + n;
  };

  // A fresh, empty puzzle for a new tile.
  E.newPuzzle = (name, size) => ({ name, size, points: [], blocked: [], cells: [] });

  // A starting level for the "New level" button: a 3x3 top puzzle with one tile.
  E.newLevel = function (id) {
    return {
      id,
      set: id, // a set of its own, so it gets its own menu button
      title: 'My level',
      firstPuzzle: 'a',
      puzzle: {
        name: 'My level',
        size: 3,
        points: ['left', 'right'],
        blocked: [],
        cells: [{ at: [1, 1], id: 'a', puzzle: E.newPuzzle('First puzzle', 3) }],
      },
    };
  };

  // A point's type, or null when the side is not a point.
  E.pointType = (puzzle, side) => (puzzle.points.includes(side) ? (puzzle.types && puzzle.types[side]) || 'slide' : null);

  // Clicking a point cycles: off -> slide -> swap -> rotate -> off.
  const ORDER = [null, 'slide', 'swap', 'rotate'];
  E.cyclePoint = function (puzzle, side) {
    const next = ORDER[(ORDER.indexOf(E.pointType(puzzle, side)) + 1) % ORDER.length];
    puzzle.points = puzzle.points.filter((s) => s !== side);
    const types = Object.assign({}, puzzle.types);
    delete types[side];
    if (next) {
      puzzle.points.push(side);
      if (next !== 'slide') types[side] = next; // slide is the default: not written
    }
    if (Object.keys(types).length) puzzle.types = types;
    else delete puzzle.types;
  };

  // Puts a plain piece (or an empty tile) in a cell, replacing whatever is there
  // and un-blocking the cell. `entry` is { piece, type } or { id, puzzle }.
  E.setCell = function (puzzle, row, col, entry) {
    E.clearCell(puzzle, row, col);
    puzzle.cells.push(Object.assign({ at: [row, col] }, entry));
  };

  // Empties a cell: removes its piece or tile (and everything inside a tile) and un-blocks it.
  E.clearCell = function (puzzle, row, col) {
    puzzle.cells = puzzle.cells.filter((c) => !(c.at[0] === row && c.at[1] === col));
    puzzle.blocked = puzzle.blocked.filter((b) => !(b[0] === row && b[1] === col));
  };

  E.toggleBlocked = function (puzzle, row, col) {
    const was = E.isBlocked(puzzle, row, col);
    E.clearCell(puzzle, row, col);
    if (!was) puzzle.blocked.push([row, col]);
  };

  // Moves what is in (row, col) to (toRow, toCol); if something is there, they swap places.
  E.moveCell = function (puzzle, row, col, toRow, toCol) {
    const from = E.cellAt(puzzle, row, col);
    const to = E.cellAt(puzzle, toRow, toCol);
    if (!from || E.isBlocked(puzzle, toRow, toCol)) return false;
    if (to) to.at = [row, col];
    from.at = [toRow, toCol];
    return true;
  };

  // How many cells (pieces, tiles, blocked cells) a new size would cut off.
  E.cutOff = function (puzzle, size) {
    const out = (at) => at[0] >= size || at[1] >= size;
    return puzzle.cells.filter((c) => out(c.at)).length + puzzle.blocked.filter(out).length;
  };

  E.resize = function (puzzle, size) {
    const inside = (at) => at[0] < size && at[1] < size;
    puzzle.size = size;
    puzzle.cells = puzzle.cells.filter((c) => inside(c.at));
    puzzle.blocked = puzzle.blocked.filter(inside);
  };

  // Renames a tile everywhere it is mentioned. Returns an error text, or null.
  E.renameTile = function (level, oldId, newId) {
    if (!/^[A-Za-z0-9_-]+$/.test(newId)) return 'An id is letters, digits, - or _';
    if (newId === 'top') return 'The id "top" is taken by the top puzzle';
    if (E.allPuzzles(level).some((e) => e.id === newId)) return 'Another puzzle already has the id "' + newId + '"';
    E.allPuzzles(level).forEach((e) => (e.puzzle.cells || []).forEach((c) => { if (c.id === oldId) c.id = newId; }));
    if (level.firstPuzzle === oldId) level.firstPuzzle = newId;
    return null;
  };

  // JSON with short arrays on one line ([1, 2], ['left', 'top']) so the saved file stays readable.
  function format(value, indent) {
    const flat = (v) => Array.isArray(v) && v.every((x) => typeof x !== 'object' || (Array.isArray(x) && x.every((y) => typeof y !== 'object')));
    if (Array.isArray(value) && flat(value)) return JSON.stringify(value).replace(/,/g, ', ');
    const pad = '  '.repeat(indent + 1);
    const end = '  '.repeat(indent);
    const NL = String.fromCharCode(10); // a new line
    if (Array.isArray(value)) {
      return value.length ? '[' + NL + value.map((v) => pad + format(v, indent + 1)).join(',' + NL) + NL + end + ']' : '[]';
    }
    if (value && typeof value === 'object') {
      const keys = Object.keys(value);
      const body = keys.map((k) => pad + JSON.stringify(k) + ': ' + format(value[k], indent + 1)).join(',' + NL);
      return keys.length ? '{' + NL + body + NL + end + '}' : '{}';
    }
    return JSON.stringify(value);
  }

  // Builds the text of js/custom-levels.js from the levels to save. The game
  // loads it after js/levels.js: a level with an id that already exists
  // replaces that level, any other is added.
  E.customFileText = function (levels) {
    return [
      '// Custom levels: written by the level editor (editor.html). Edit them there, not by hand.',
      '// Each level is added to C.LEVELS; one with the id of a built-in level replaces it.',
      'window.Circuit = window.Circuit || {};',
      '',
      '(function (C) {',
      '  C.CUSTOM_LEVELS = ' + format(levels, 1) + ';',
      '  C.BUILTIN_LEVELS = {}; // the original of every level a custom one replaced (the editor can revert to it)',
      '  C.CUSTOM_LEVELS.forEach((level) => {',
      '    const at = C.LEVELS.findIndex((l) => l.id === level.id);',
      '    if (at >= 0) {',
      '      C.BUILTIN_LEVELS[level.id] = C.LEVELS[at];',
      '      C.LEVELS[at] = level;',
      '    } else {',
      '      C.LEVELS.push(level);',
      '    }',
      '  });',
      '})(window.Circuit);',
      '',
    ].join('\n');
  };

  // ---- Analysis: the fewest moves to each shape a puzzle can make ----

  // Plays one move from tests/search.js ([row, col, 'down'], [row, col, toRow, toCol] or [row, col, 'turn']).
  function play(puzzle, move) {
    const piece = puzzle.cells[move[0]][move[1]];
    if (move[2] === 'turn') C.rotatePiece(puzzle, piece);
    else if (move.length === 3) C.movePiece(puzzle, piece, move[2]);
    else C.swapPieces(puzzle, piece, puzzle.cells[move[2]][move[3]]);
  }

  // The shapes a tile can make, fewest moves first: [{ shape, moves, path }]
  // (not counting "nothing joined"). Its own tiles are completed first, each
  // the quickest way. Leaves the puzzle where it started.
  function shapesOf(tile, maxMoves) {
    tile.puzzle.pieces.forEach((inner) => { if (inner.puzzle) complete(inner, null, maxMoves); });
    const found = C.search(tile.puzzle, { maxMoves });
    return Object.entries(found)
      .filter(([shape]) => shape !== 'nothing joined')
      .map(([shape, r]) => ({ shape, moves: r.moves, path: r.path }))
      .sort((a, b) => a.moves - b.moves);
  }

  // Completes a tile: plays the moves to the shape `want`, or to the quickest
  // one. Returns { options, shape } (what it could make, and what it did).
  function complete(tile, want, maxMoves) {
    const options = shapesOf(tile, maxMoves);
    const pick = options.find((o) => o.shape === want) || options[0];
    if (pick) {
      pick.path.forEach((move) => play(tile.puzzle, move));
      tile.visited = true;
    }
    return { options, shape: pick ? pick.shape : null };
  }

  // Analyses one puzzle of a level. The tiles inside it are completed first
  // (each the quickest way, unless `choices[tileId]` names a shape).
  //   level    - level data
  //   puzzleId - 'top' or a tile id
  //   choices  - { tileId: 'right+left' }
  //   maxMoves - how deep to search
  // Returns { tiles: [{ id, options, shape }], shapes: [{ shape, moves, slides, swaps, turns, path }] }
  // Throws the loader's error if the level is broken.
  E.analyse = function (level, puzzleId, choices, maxMoves) {
    const live = C.loadLevel(E.clone(level));
    const puzzle = puzzleId === 'top' ? live.root : live.puzzles[puzzleId];
    if (!puzzle) throw new Error('No puzzle "' + puzzleId + '"');
    const tiles = [];
    puzzle.pieces.forEach((piece) => {
      if (!piece.puzzle) return;
      const done = complete(piece, (choices || {})[piece.tileId], maxMoves);
      tiles.push({ id: piece.tileId, options: done.options.map((o) => ({ shape: o.shape, moves: o.moves })), shape: done.shape });
    });
    const shapes = Object.entries(C.search(puzzle, { maxMoves }))
      .filter(([shape]) => shape !== 'nothing joined')
      .map(([shape, r]) => ({ shape, moves: r.moves, slides: r.slides, swaps: r.swaps, turns: r.turns, path: r.path }))
      .sort((a, b) => a.moves - b.moves);
    return { tiles, shapes };
  };

  // A move as words, for the analysis list.
  E.describeMove = function (move) {
    if (move[2] === 'turn') return 'turn (' + move[0] + ',' + move[1] + ')';
    if (move.length === 3) return 'slide (' + move[0] + ',' + move[1] + ') ' + move[2];
    return 'swap (' + move[0] + ',' + move[1] + ') with (' + move[2] + ',' + move[3] + ')';
  };
})(window.Circuit);
