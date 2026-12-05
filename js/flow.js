// Game flow rules: when the game moves between layers by itself, and when the
// player is allowed to leave a puzzle. No drawing here, so the tests can run it.
window.Circuit = window.Circuit || {};

(function (C) {
  function sameSides(a, b) {
    return a.length === b.length && a.every((side) => b.includes(side));
  }

  // Auto-return rule (design doc, "Game flow and screens"): after a move inside
  // a sub-puzzle, go back up when the move *changed* the set of joined points
  // and the puzzle now has a valid connection. Entering a tile that is already
  // powered doesn't count, because no move happened.
  //   before    - joinedPoints before the move
  //   after     - C.getConnections(puzzle) after the move
  //   hasParent - false on the top layer (connecting it does nothing yet)
  C.shouldAutoReturn = function (before, after, hasParent) {
    return hasParent && after.solved && !sameSides(before, after.joinedPoints);
  };

  // Each layer is hidden until its reveal: the player can only zoom out to a
  // puzzle they have already seen. Before the first solve, Esc, the scroll
  // wheel and pinch can't leave the first puzzle; before the first overview is
  // connected, they can't leave it for layer 3.
  //   parentSeen - has the puzzle one layer up been on screen yet?
  //   hasParent  - false on the top layer (nothing to zoom out to)
  C.canExit = function (parentSeen, hasParent) {
    return hasParent && parentSeen;
  };

  // How many layers the layer indicator shows: only the layers the player has
  // seen, so it doesn't give away a reveal. That is the highest layer of any
  // puzzle that has been on screen.
  //   layerOf - Map(puzzle -> layer number), from C.loadLevel
  //   seen    - the puzzles that have been on screen
  C.shownLayers = function (layerOf, seen) {
    return Math.max(1, ...[...seen].map((p) => layerOf.get(p)));
  };

  // The layer indicator stays hidden until the first reveal: with only one
  // layer seen there is nothing to show, and it would hint that more are coming.
  //   shown - C.shownLayers(...)
  C.showIndicator = function (shown) {
    return shown >= 2;
  };

  // What a two-finger pinch asks for, once the fingers have moved far enough:
  //   'out' - pinched together to 75% of where they started: zoom out
  //   'in'  - spread apart by the same amount (to 1 / 0.75, about 133%):
  //           zoom into the tile the pinch started on
  //   null  - not far enough yet
  //   startDistance, distance - the distance between the two fingers, at the
  //                             start and now (any unit, the same for both)
  C.PINCH = 0.75;
  C.pinchZoom = function (startDistance, distance) {
    if (distance < startDistance * C.PINCH) return 'out';
    if (distance > startDistance / C.PINCH) return 'in';
    return null;
  };

  // What a tap (or click) on a cell does:
  //   'rotate' - a rotation piece, or a powered rotation tile: it turns
  //   'enter'  - any other tile: zoom into it (a rotation tile is entered
  //              by scrolling up over it or a long press instead)
  //   null     - an empty cell or any other piece: nothing
  C.tapAction = function (puzzle, piece) {
    if (!piece) return null;
    if (C.canRotate(puzzle, piece)) return 'rotate';
    return piece.puzzle ? 'enter' : null;
  };

  // The main menu's buttons, one per level set, top to bottom:
  //   '5x5'      - the 5x5 levels (level 1)
  //   '3x3'      - the same kind of level with every grid 3x3 (milestone 13)
  //   'rotation' - a small level to try rotation tiles and pieces (milestone 17)
  // Once the player has started a set, its button reads "Continue": going
  // back to the menu keeps that set's level as it was (until the page is
  // reloaded, since progress isn't saved yet). Each set keeps its own place.
  //   started - a Set of the level sets the player has opened, e.g. {'5x5'}
  // Each button: { set, label, note, open } (open: false = can't be chosen).
  C.menuItems = function (started) {
    const items = [
      { set: '5x5', label: started.has('5x5') ? 'Continue' : 'Play', note: '5×5 levels', open: true },
      { set: '3x3', label: started.has('3x3') ? 'Continue' : 'Mini', note: '3×3 levels', open: true },
      { set: 'rotation', label: started.has('rotation') ? 'Continue' : 'Rotation', note: 'Try rotating', open: true },
      // Milestone 20 prototype: the Flow look (with its feel pass) on a copy of the 3x3 level.
      // The look is only drawn for levels with a `look`, so the three buttons above keep today's art.
      // (The earlier 'flow-light' level, a copy of the Rotation level, is still in js/levels.js, hidden.)
      { set: 'flow-juice', label: started.has('flow-juice') ? 'Continue' : 'New look', note: 'Flow look (prototype)', open: true },
    ];
    // Levels made in the level editor (editor.html) get a button each: any level
    // whose set is not one of the sets above (a new level's set is its own id).
    const known = items.map((item) => item.set);
    (C.LEVELS || []).forEach((level) => {
      if (level.hidden || known.includes(level.set)) return; // `hidden: true` keeps a level out of the menu
      known.push(level.set);
      items.push({ set: level.set, label: started.has(level.set) ? 'Continue' : level.title || level.puzzle.name, note: 'Your level', open: true });
    });
    return items;
  };

  // The menu icon only works while nothing is moving: not during a zoom, and
  // not in the pause before an auto-return or a reveal, so the player never
  // misses one by leaving.
  //   busy - game.busy
  C.canOpenMenu = function (busy) {
    return !busy;
  };

  // What one scroll of the wheel asks for: 'in' (scroll up), 'out' (scroll
  // down) or null (ignore it). One scroll gesture zooms once: trackpads keep
  // sending scroll events for a moment after the finger stops, and those must
  // not zoom again. So after a scroll zooms, more scrolling the SAME way is
  // ignored until the scroll events pause (the gesture has ended). A new
  // scroll after that zooms again straight away, with no fixed wait.
  // Scrolling the other way always works, so you can zoom back out at once.
  //   deltaY        - the wheel event's deltaY (above 0 = scrolling down)
  //   lastDirection - 'in' or 'out': the last zoom, or null if none yet
  //   sameGesture   - true while this scroll is the one that started that
  //                   zoom (no pause in the scroll events since)
  C.wheelZoom = function (deltaY, lastDirection, sameGesture) {
    const direction = deltaY > 0 ? 'out' : deltaY < 0 ? 'in' : null;
    if (!direction) return null;
    if (direction === lastDirection && sameGesture) return null;
    return direction;
  };
})(window.Circuit);
