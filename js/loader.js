// Level loader: turns one level from js/levels.js into ready-to-play puzzles.
// No drawing here, so it also runs in Node for the tests.
window.Circuit = window.Circuit || {};

(function (C) {
  // Walks the puzzle tree and records every sub-puzzle:
  //   puzzles - { id: puzzle }
  //   tileOf  - Map(puzzle -> the tile piece that holds it, one layer up)
  //   parentOf - Map(puzzle -> the puzzle that tile sits in)
  function collectTiles(puzzle, found) {
    puzzle.pieces.forEach((piece) => {
      if (!piece.puzzle) return;
      if (found.puzzles[piece.tileId]) throw new Error('Two puzzles share the id "' + piece.tileId + '"');
      found.puzzles[piece.tileId] = piece.puzzle;
      found.tileOf.set(piece.puzzle, piece);
      found.parentOf.set(piece.puzzle, puzzle);
      collectTiles(piece.puzzle, found); // deeper layers, if any
    });
    return found;
  }

  // Builds a level: { id, set, firstPuzzle, puzzle } ->
  //   { id, set, root, puzzles, tileOf, parentOf, layers, layerOf, first, inventory, hasMeta }
  //   set      - the level set it belongs to ('5x5' or '3x3', for the menu)
  //   root     - the top layer
  //   puzzles  - every sub-puzzle by id
  //   tileOf   - the tile that holds each sub-puzzle
  //   parentOf - the puzzle one layer up from each sub-puzzle
  //   layers   - how many layers the level has (3 for level 1)
  //   layerOf  - each puzzle's layer number: 1 = the deepest, `layers` = the top
  //   first    - the sub-puzzle the game opens on. It and every tile above it
  //              (e.g. the first overview) start visited.
  //   inventory - 3 slots (null = free) for meta tiles (js/inventory.js)
  //   hasMeta  - true when some puzzle has meta points (the inventory shows)
  //   focus    - null, or { unlocked, slots: [puzzle, ...] } (focus swap levels)
  // tileOf, parentOf, layers and layerOf change when a meta tile moves to
  // another puzzle: C.relink (js/inventory.js) works them out again.
  // Throws an error that names the problem if the level data is wrong.
  C.loadLevel = function (data) {
    if (!data || !data.puzzle) throw new Error('A level needs a "puzzle"');
    const where = 'level "' + (data.id || '?') + '"';
    const root = C.createPuzzle(data.puzzle, where);
    const found = collectTiles(root, { puzzles: {}, tileOf: new Map(), parentOf: new Map() });
    const first = found.puzzles[data.firstPuzzle];
    if (!first) throw new Error(where + ': firstPuzzle "' + data.firstPuzzle + '" is not in the level');

    // Linked boxes (see C.makeBox): point each one at its puzzle. A puzzle must
    // never depend on itself, directly or through other boxes.
    const everyPuzzle = [root, ...Object.values(found.puzzles)];
    everyPuzzle.forEach((p) => p.pieces.filter((piece) => piece.box).forEach((box) => {
      box.source = found.puzzles[box.box];
      if (!box.source) throw new Error(where + ': a box is linked to "' + box.box + '", which is not in the level');
      box.colour = box.source.pointTypes[box.source.points[0]];
    }));
    // Every box in a puzzle, including those inside its tiles.
    const boxesIn = (p) => p.pieces.flatMap((piece) => (piece.box ? [piece] : piece.puzzle ? boxesIn(piece.puzzle) : []));
    const needs = (p, target, seen) => boxesIn(p).some((box) => box.source === target ||
      (!seen.has(box.source) && (seen.add(box.source), needs(box.source, target, seen))));
    if (everyPuzzle.some((p) => needs(p, p, new Set()))) throw new Error(where + ': a box depends on its own puzzle');

    // Layer numbers, counted from the bottom: the deepest puzzles (plain
    // sub-puzzles) are layer 1, and the top layer gets the highest number.
    const depthOf = (p) => (found.parentOf.has(p) ? 1 + depthOf(found.parentOf.get(p)) : 0);
    const all = [root, ...Object.values(found.puzzles)];
    const layers = 1 + Math.max(...all.map(depthOf));
    const layerOf = new Map(all.map((p) => [p, layers - depthOf(p)]));
    // A top with a point on all four sides holds the level's end goal: the six trophies.
    root.goal = root.points.length === 4;

    // The game starts inside `first`, so it and all the tiles around it are visited.
    for (let p = first; found.tileOf.has(p); p = found.parentOf.get(p)) {
      found.tileOf.get(p).visited = true;
    }
    // Meta tiles (experimental, js/inventory.js): the inventory, 3 free slots,
    // and whether any puzzle has meta points (only then does it show).
    const inventory = [null, null, null];
    const hasMeta = all.some((p) => Object.values(p.pointTypes).includes('meta'));
    // The focus swap prototype: `focus` lists the tiles that wait in the slots
    // below the board once the first puzzle is solved (see C.unlockFocus).
    const focus = data.focus ? {
      unlocked: false,
      slots: data.focus.map((id) => {
        if (!found.puzzles[id]) throw new Error(where + ': focus puzzle "' + id + '" is not in the level');
        return found.puzzles[id];
      }),
    } : null;
    return { focus, id: data.id, set: data.set, look: data.look, root, puzzles: found.puzzles, tileOf: found.tileOf, parentOf: found.parentOf, layers, layerOf, first, inventory, hasMeta };
  };
})(window.Circuit);
