// Mouse and touch input through pointer events (one code path for both).
// - Drag or swipe a piece towards an empty neighbour cell to move it one step.
//   (Tapping a piece does nothing: dragging is the only way to move.)
// - Tap a tile to zoom into its sub-puzzle (drag still moves a powered tile).
// - Tap a rotation piece or a powered rotation tile to turn it clockwise.
//   A rotation tile is entered by scrolling up over it, or by a long press
//   (holding still on any tile for LONG_PRESS_MS enters it).
// - Drag from a swap piece or swap tile to draw an amber line; let go on a
//   legal target (it lights up) to swap the two. Anywhere else does nothing.
// - Scroll the wheel up over a tile to zoom into it.
// - Esc, scrolling the wheel down, or pinching zooms out one layer.
// - Spreading two fingers apart over a tile (a pinch out) zooms into it.
// `game` holds the current puzzle and view, which change when the layer changes,
// and has enter(tile) / exit() / afterMove(connections). While `game.busy` is
// true (a zoom is running) all input is ignored.
window.Circuit = window.Circuit || {};

(function (C) {
  C.attachInput = function (svg, game) {
    const DRAG_THRESHOLD = C.CELL / 3; // a third of a cell, in board units
    const WHEEL_PAUSE_MS = 150; // a gap this long between scroll events ends a scroll gesture
    const LONG_PRESS_MS = 500; // holding still on a tile this long enters it
    let lastWheelAt = 0; // when the last scroll event came in
    let wheelZoomed = false; // has the current scroll gesture already zoomed?
    let gesture = null; // one finger or the mouse: a drag or a tap
    let pinch = null; // two fingers: { startDistance, tile } (tile: the tile between them at the start, or null)
    const pointers = new Map(); // every finger on the board: pointerId -> { x, y } on screen

    // A new layer is on screen: forget the old gesture.
    game.onShow = () => {
      forgetGesture();
    };

    // Drops the current gesture, and its long-press timer if one is running.
    function forgetGesture() {
      if (gesture) clearTimeout(gesture.longPress);
      gesture = null;
    }

    function toBoard(evt) {
      const pt = svg.createSVGPoint();
      pt.x = evt.clientX;
      pt.y = evt.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse());
    }

    function cellAt(p) {
      return { row: Math.floor(p.y / C.CELL), col: Math.floor(p.x / C.CELL) };
    }

    function pieceAt(row, col) {
      return C.inBounds(game.puzzle, row, col) ? game.puzzle.cells[row][col] : null;
    }

    // Redraws, and tells the game when a move happened (for auto-return).
    //   hint - { breaks: [{ row, col }] }: the cells the move left, so a
    //          connection that broke drains away from there
    function redraw(didMove, hint) {
      const connections = game.view.update(hint);
      if (didMove) game.afterMove(connections);
    }

    // A tap turns a rotation piece or powered rotation tile, enters any
    // other tile, and does nothing anywhere else (see C.tapAction).
    function handleTap(row, col) {
      const piece = pieceAt(row, col);
      const action = C.tapAction(game.puzzle, piece);
      if (action === 'enter') game.enter(piece);
      if (action === 'rotate') {
        C.rotatePiece(game.puzzle, piece);
        redraw(true, { breaks: [{ row: piece.row, col: piece.col }] });
        game.view.turnAnimation(piece);
      }
    }

    function goUp() {
      if (game.busy) return;
      forgetGesture();
      game.exit();
    }

    function fingerDistance() {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    }

    svg.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // Keep getting this pointer's moves even if it leaves the board. (Some
      // browsers refuse for an odd pointer; that's harmless, so we carry on.)
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }

      if (pointers.size === 2) {
        // A second finger: this is a pinch, not a drag or a tap.
        cancelSwap();
        forgetGesture();
        // The tile under the point halfway between the two fingers: a pinch
        // out enters it.
        const [a, b] = [...pointers.values()];
        const middle = toBoard({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
        const { row, col } = cellAt(middle);
        const under = pieceAt(row, col);
        pinch = { startDistance: fingerDistance(), tile: under && under.puzzle ? under : null };
        return;
      }
      if (game.busy || pointers.size > 2) return;
      const start = toBoard(e);
      const { row, col } = cellAt(start);
      // swapping: true while the player draws a swap line from this piece.
      // swapping: true while the player draws a swap line from this piece.
      gesture = { start, row, col, piece: pieceAt(row, col), moved: false, swapping: false, longPress: null };
      // Holding still on a tile enters it (the way into a rotation tile on a
      // touch screen, since a tap turns it). Moving, lifting or a second
      // finger cancels the timer.
      if (gesture.piece && gesture.piece.puzzle) {
        const held = gesture;
        held.longPress = setTimeout(() => {
          if (gesture !== held || held.moved || game.busy) return;
          held.moved = true; // so lifting the finger isn't also a tap
          game.enter(held.piece);
        }, LONG_PRESS_MS);
      }
    });

    svg.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pinch && pointers.size === 2) {
        const want = C.pinchZoom(pinch.startDistance, fingerDistance());
        if (want === 'out') {
          pinch = null; // one zoom per pinch
          goUp();
        } else if (want === 'in') {
          const tile = pinch.tile;
          pinch = null; // one zoom per pinch
          if (tile && !game.busy) game.enter(tile);
        }
        return;
      }

      if (game.busy || !gesture || !gesture.piece) return;
      const p = toBoard(e);

      // Already drawing a swap line: it follows the pointer.
      if (gesture.swapping) {
        drawSwapLine(p);
        return;
      }

      if (gesture.moved) return;
      const dx = p.x - gesture.start.x;
      const dy = p.y - gesture.start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_THRESHOLD) return;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      gesture.moved = true; // one step per drag (and no tap when the finger lifts)
      clearTimeout(gesture.longPress);
      const piece = gesture.piece;

      if (C.moveTypeOf(piece) === 'swap') {
        // A swap piece or (powered) swap tile never slides: dragging draws a
        // swap line instead. An unpowered tile has no type yet, so it never
        // gets here.
        gesture.swapping = true;
        drawSwapLine(p);
        return;
      }
      if (!C.isMovable(piece)) {
        // An unvisited or unpowered tile can't be moved: a locked shake.
        game.view.lockedShake(piece);
        return;
      }
      // A rotation piece or tile never slides and shows nothing when dragged:
      // it turns when it is tapped.
      if (C.moveTypeOf(piece) !== 'slide') return;

      if (C.canMove(game.puzzle, piece, dir)) {
        const landed = game.view.slideAnimation(piece, dir); // before the move
        const from = { row: piece.row, col: piece.col };
        C.movePiece(game.puzzle, piece, dir);
        redraw(true, { breaks: [from] });
        landed(); // after it
      } else {
        game.view.nudge(piece, dir); // blocked: a small push against the wall
      }
    });

    // The legal swap target under board point p, or null.
    function swapTargetUnder(p) {
      const { row, col } = cellAt(p);
      return C.swapTargetAt(game.puzzle, gesture.piece, row, col);
    }

    // Draws the amber swap line from the swapper to the pointer at p,
    // snapping onto (and lighting up) a legal target under it.
    function drawSwapLine(p) {
      game.view.showSwapLine(gesture.piece, p.x, p.y, swapTargetUnder(p));
    }

    // The finger lifted while drawing a swap line: swap if it is on a legal
    // target, otherwise do nothing.
    function finishSwap(e) {
      const target = swapTargetUnder(toBoard(e));
      if (!target) {
        game.view.retractSwapLine(); // the line runs back and fades
        return;
      }
      game.view.collapseSwapLine(); // the line shortens as the pieces move
      const swapped = game.view.swapAnimation(gesture.piece, target); // before the swap
      const breaks = [gesture.piece, target].map((p) => ({ row: p.row, col: p.col }));
      C.swapPieces(game.puzzle, gesture.piece, target);
      redraw(true, { breaks });
      swapped(); // after it
    }

    // Stops a swap line without swapping (a pinch started, or the browser
    // took the pointer away).
    function cancelSwap() {
      if (gesture && gesture.swapping) game.view.hideSwapLine();
    }

    function release(e) {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
    }

    svg.addEventListener('pointerup', (e) => {
      release(e);
      if (gesture && gesture.swapping && !game.busy) finishSwap(e);
      else if (gesture && !gesture.moved && !game.busy) handleTap(gesture.row, gesture.col);
      forgetGesture();
    });

    svg.addEventListener('pointercancel', (e) => {
      release(e);
      cancelSwap();
      forgetGesture();
    });

    // Scrolling the wheel down zooms out; scrolling up over a tile zooms into
    // it. A trackpad pinch arrives as a wheel event with ctrlKey set: we stop
    // the browser from zooming the whole page. One scroll gesture zooms once:
    // C.wheelZoom (js/flow.js) skips the extra scroll events a trackpad keeps
    // sending after a zoom, until they pause.
    svg.addEventListener('wheel', (e) => {
      if (e.ctrlKey) e.preventDefault();
      const now = performance.now();
      if (now - lastWheelAt >= WHEEL_PAUSE_MS) wheelZoomed = false; // a pause: a new gesture
      lastWheelAt = now;
      if (game.busy) return;
      const want = C.wheelZoom(e.deltaY, game.lastZoom, wheelZoomed);
      if (want === 'out') {
        goUp();
        if (game.busy) wheelZoomed = true; // a zoom out started (goUp does nothing when it isn't allowed)
      }
      if (want === 'in') {
        const { row, col } = cellAt(toBoard(e));
        const piece = pieceAt(row, col);
        if (piece && piece.puzzle) {
          game.enter(piece);
          wheelZoomed = true;
        }
      }
    }, { passive: false });

    // Esc zooms out (not while the main menu is open).
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !game.inMenu) goUp();
    });
  };
})(window.Circuit);
