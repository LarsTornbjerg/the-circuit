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

  // Turning a tile turns every puzzle inside it, so the joined points the game
  // remembers for them are on the wrong sides. Forget them: such a puzzle then
  // counts as unchanged the next time it is entered (no move was made in it).
  //   joinedOf - Map(puzzle -> joined points when last checked)
  //   puzzle   - the turned tile's puzzle
  C.forgetTurned = function (joinedOf, puzzle) {
    joinedOf.delete(puzzle);
    puzzle.pieces.forEach((p) => { if (p.puzzle) C.forgetTurned(joinedOf, p.puzzle); });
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
  //   'enter' - a tile: zoom into it
  //   null    - an empty cell or a piece: nothing (rotation is done by dragging)
  C.tapAction = function (piece) {
    return piece && piece.puzzle ? 'enter' : null;
  };

  // ---- The rotation dial (drag to turn) ----
  // Angles are in degrees and grow clockwise on screen.

  // The shortest way round from angle `from` to angle `to`: -180 to 180. Adding
  // these up as the pointer circles gives how far it has turned, past 180 too.
  C.angleStep = function (from, to) {
    return ((((to - from) % 360) + 540) % 360) - 180;
  };

  // Where a drag of `angle` degrees ends up when it is let go:
  //   turns  - clockwise quarter turns to make (0 to 3)
  //   offset - how far the drawing still is from that quarter turn
  C.snapAngle = function (angle) {
    const quarters = Math.round(angle / 90);
    return { turns: ((quarters % 4) + 4) % 4, offset: angle - quarters * 90 };
  };

  // ---- Focus swap (prototype) ----
  // A level with `focus` (see C.loadLevel) never zooms out. Instead, solving
  // its first puzzle opens the slots below the board, and tapping a slot swaps
  // its puzzle with the one on screen.

  // Call when the puzzle on screen has just been solved. Opens the slots if
  // that was the first puzzle; returns true only the moment they open.
  C.unlockFocus = function (level, puzzle) {
    if (!level.focus || level.focus.unlocked || puzzle !== level.first) return false;
    level.focus.unlocked = true;
    return true;
  };

  // Swaps the puzzle on screen with the one in the slot. Returns the puzzle to
  // show next, or null if the slots aren't open or there is no such slot.
  C.swapFocus = function (level, current, slot) {
    const focus = level.focus;
    if (!focus || !focus.unlocked || !focus.slots[slot]) return null;
    const next = focus.slots[slot];
    focus.slots[slot] = current;
    return next;
  };

  // True when every puzzle that can trade places (the tiles in the top puzzle)
  // is connected at the same time: the level is complete.
  C.focusComplete = function (level) {
    return !!level.focus && level.root.pieces.filter((p) => p.puzzle).every((tile) => C.tileState(tile) === 'powered');
  };

  // The main menu's buttons, one per level set, top to bottom:
  //   (the 5x5 'Play' button is off the menu for now; level 1 is still in js/levels.js)
  //   '3x3'        - the same kind of level with every grid 3x3 (milestone 13)
  //   'flow-juice' - the Flow look prototype (milestone 20)
  //   'rotation'   - the Rotation level, in the Flow look
  //   'meta'       - the meta tile prototype
  //   'focus'      - the focus swap prototype
  //   'focus2', 'focus3' - two longer focus swap levels
  //   'mine'       - My level: the level last saved in the level editor (js/custom-levels.js)
  // Once the player has started a set, its button reads "Continue": going
  // back to the menu keeps that set's level as it was (until the page is
  // reloaded, since progress isn't saved yet). Each set keeps its own place.
  //   started - a Set of the level sets the player has opened, e.g. {'3x3'}
  // Each button: { set, label, note, open } (open: false = can't be chosen).
  C.menuItems = function (started) {
    return [
      { set: '3x3', label: started.has('3x3') ? 'Continue' : 'Mini', note: '3×3 levels', open: true },
      // Milestone 20 prototype: the Flow look (with its feel pass) on a copy of the 3x3 level.
      // The look is only drawn for levels with a `look`, so the buttons above keep today's art.
      // (The earlier 'flow-light' level is still in js/levels.js, without a menu button.)
      { set: 'flow-juice', label: started.has('flow-juice') ? 'Continue' : 'New look', note: 'Flow look (prototype)', open: true },
      // The Rotation level, drawn in the new look.
      { set: 'rotation', label: started.has('rotation') ? 'Continue' : 'Rotation', note: 'Turning, in the new look', open: true },
      // Tiles that change type: connect one colour or the other inside a tile (level colour-1).
      { set: 'colour', label: started.has('colour') ? 'Continue' : 'Colours', note: 'Tiles change type', open: true },
      // The meta tile prototype (experimental): a purple tile carried in the inventory (js/inventory.js).
      { set: 'meta', label: started.has('meta') ? 'Continue' : 'Meta', note: 'Meta tile (prototype)', open: true },
      // A variation on it: four puzzles that trade places between the board and the slots.
      { set: 'focus', label: started.has('focus') ? 'Continue' : 'Focus', note: 'Swap focus (prototype)', open: true },
      { set: 'focus2', label: started.has('focus2') ? 'Continue' : 'Focus 2', note: 'Three colours', open: true },
      { set: 'focus3', label: started.has('focus3') ? 'Continue' : 'Focus 3', note: 'Four colours', open: true },
      // The one button for levels made in the level editor (editor.html): it plays the level
      // saved last. Grey until something has been saved (C.MY_LEVEL comes from js/custom-levels.js).
      C.MY_LEVEL
        ? { set: 'mine', label: started.has('mine') ? 'Continue' : 'My level', note: 'From the level editor', open: true }
        : { set: 'mine', label: 'My level', note: 'Save one in the editor', open: false },
    ];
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
