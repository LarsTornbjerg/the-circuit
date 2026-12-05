// Meta tiles and the inventory (experimental, see the "Meta Tile - Experimental
// Spec" doc). Game logic only, no drawing, so the tests can run it.
//
// A meta tile is a tile whose inner puzzle has a valid connection between
// purple 'meta' points (C.tileType(tile) === 'meta'). It never slides or turns.
// Instead the player can:
//   - lift it off the board into the inventory (3 slots, one per level),
//   - drop it from the inventory into ANY empty cell of ANY puzzle in the level,
//   - or move it straight to another empty cell of the puzzle it is in.
// Everything inside the tile travels with it, unchanged.
//
// The inventory is a plain array of slots, made by C.loadLevel as
// `level.inventory`: each slot is null (free) or a tile.
window.Circuit = window.Circuit || {};

(function (C) {
  C.INVENTORY_SLOTS = 3;

  // True for a tile that is a meta tile right now. Unvisited and unpowered
  // tiles have no type, so they are never meta.
  C.isMetaTile = function (piece) {
    return !!piece && !!piece.puzzle && C.tileType(piece) === 'meta';
  };

  // True when the piece really sits in this puzzle's grid.
  function sitsIn(puzzle, piece) {
    return C.inBounds(puzzle, piece.row, piece.col) && puzzle.cells[piece.row][piece.col] === piece;
  }

  // The first free slot, or -1 when the inventory is full.
  C.freeSlot = function (inventory) {
    return inventory.indexOf(null);
  };

  // Can this tile be lifted into the inventory? It must be a meta tile in this
  // puzzle, and the slot must be free (any free slot when `slot` is left out).
  C.canLift = function (puzzle, tile, inventory, slot) {
    if (!C.isMetaTile(tile) || !sitsIn(puzzle, tile)) return false;
    return slot === undefined ? C.freeSlot(inventory) >= 0 : inventory[slot] === null;
  };

  // Takes the tile off the board into the inventory. Returns the slot it went
  // to, or -1 when that isn't allowed. Its cell becomes empty.
  C.liftTile = function (puzzle, tile, inventory, slot) {
    if (!C.canLift(puzzle, tile, inventory, slot)) return -1;
    const at = slot === undefined ? C.freeSlot(inventory) : slot;
    puzzle.cells[tile.row][tile.col] = null;
    puzzle.pieces.splice(puzzle.pieces.indexOf(tile), 1);
    inventory[at] = tile;
    return at;
  };

  // Can the tile in this slot be dropped into cell (row, col)? Any empty cell
  // (not blocked, not taken) of any puzzle.
  C.canDrop = function (puzzle, inventory, slot, row, col) {
    return !!inventory[slot] && C.isEmpty(puzzle, row, col);
  };

  // Puts the tile from the slot into cell (row, col). Returns the tile, or null
  // when that isn't allowed. Piece ids are only unique inside one puzzle, so
  // the tile gets a new id that is free in its new puzzle.
  C.dropTile = function (puzzle, inventory, slot, row, col) {
    if (!C.canDrop(puzzle, inventory, slot, row, col)) return null;
    const tile = inventory[slot];
    inventory[slot] = null;
    tile.id = 1 + Math.max(0, ...puzzle.pieces.map((p) => p.id));
    tile.row = row;
    tile.col = col;
    puzzle.cells[row][col] = tile;
    puzzle.pieces.push(tile);
    return tile;
  };

  // A meta tile can also go straight to another empty cell of its own puzzle,
  // without using a slot (so it still works when the inventory is full).
  C.canMoveMeta = function (puzzle, tile, row, col) {
    return C.isMetaTile(tile) && sitsIn(puzzle, tile) && C.isEmpty(puzzle, row, col);
  };

  C.moveMeta = function (puzzle, tile, row, col) {
    if (!C.canMoveMeta(puzzle, tile, row, col)) return false;
    puzzle.cells[tile.row][tile.col] = null;
    tile.row = row;
    tile.col = col;
    puzzle.cells[row][col] = tile;
    return true;
  };

  // Works out a level's maps again after a tile has moved to another puzzle
  // (C.loadLevel made them once): tileOf, parentOf, layers and layerOf. The
  // maps are changed in place, so everything that holds them sees the change.
  // Layers are still counted from the bottom (1 = the deepest puzzle on the
  // board), so a tile dropped on another layer takes that puzzle's layer, and
  // the layers inside it are numbered again from there.
  // Tiles in the inventory sit in no puzzle: they have no parent, and their
  // puzzles keep the layer numbers they had when they were lifted.
  C.relink = function (level) {
    const depth = new Map();
    level.tileOf.clear();
    level.parentOf.clear();
    (function walk(puzzle, d) {
      depth.set(puzzle, d);
      puzzle.pieces.forEach((piece) => {
        if (!piece.puzzle) return;
        level.tileOf.set(piece.puzzle, piece);
        level.parentOf.set(piece.puzzle, puzzle);
        walk(piece.puzzle, d + 1);
      });
    })(level.root, 0);
    // The tiles in the inventory still hold their own puzzles.
    level.inventory.forEach((tile) => {
      if (!tile) return;
      level.tileOf.set(tile.puzzle, tile);
      (function walk(puzzle) {
        puzzle.pieces.forEach((piece) => {
          if (!piece.puzzle) return;
          level.tileOf.set(piece.puzzle, piece);
          level.parentOf.set(piece.puzzle, puzzle);
          walk(piece.puzzle);
        });
      })(tile.puzzle);
    });
    level.layers = 1 + Math.max(...depth.values());
    depth.forEach((d, puzzle) => level.layerOf.set(puzzle, level.layers - d));
  };

  // Is the puzzle on the board right now (not inside a tile in the inventory)?
  C.onBoard = function (level, puzzle) {
    for (let p = puzzle; p; p = level.parentOf.get(p)) {
      if (p === level.root) return true;
    }
    return false;
  };
})(window.Circuit);
