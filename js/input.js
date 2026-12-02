// Mouse and touch input through pointer events (one code path for both).
// - Drag or swipe a piece towards an empty neighbour cell to move it one step.
//   (Tapping a piece does nothing: dragging is the only way to move.)
// - Tap a tile to zoom into its sub-puzzle (drag still moves a powered tile).
// - Drag from a swap piece or swap tile to draw an amber line; let go on a
//   legal target (it lights up) to swap the two. Anywhere else does nothing.
// - Scroll the wheel up over a tile to zoom into it.
// - Esc, scrolling the wheel down, or pinching zooms out one layer.
// `game` holds the current puzzle and view, which change when the layer changes,
// and has enter(tile) / exit() / afterMove(connections). While `game.busy` is
// true (a zoom is running) all input is ignored.
window.Circuit = window.Circuit || {};

(function (C) {
  C.attachInput = function (svg, game) {
    const DRAG_THRESHOLD = C.CELL / 3; // a third of a cell, in board units
    const PINCH_OUT = 0.75; // fingers closer than 75% of where they started = zoom out
    const WHEEL_PAUSE_MS = 150; // a gap this long between scroll events ends a scroll gesture
    let lastWheelAt = 0; // when the last scroll event came in
    let wheelZoomed = false; // has the current scroll gesture already zoomed?
    let gesture = null; // one finger or the mouse: a drag or a tap
    let pinch = null; // two fingers: { startDistance }
    const pointers = new Map(); // every finger on the board: pointerId -> { x, y } on screen

    // A new layer is on screen: forget the old gesture.
    game.onShow = () => {
      gesture = null;
    };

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

    function tryMove(piece, dir) {
      if (C.movePiece(game.puzzle, piece, dir)) return true;
      game.view.bump(piece, dir);
      return false;
    }

    // Redraws, and tells the game when a move happened (for auto-return).
    function redraw(didMove) {
      const connections = game.view.update();
      if (didMove) game.afterMove(connections);
    }

    // A tap only does something on a tile: it zooms into it.
    function handleTap(row, col) {
      const piece = pieceAt(row, col);
      if (piece && piece.puzzle) game.enter(piece);
    }

    function goUp() {
      if (game.busy) return;
      gesture = null;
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
        gesture = null;
        pinch = { startDistance: fingerDistance() };
        return;
      }
      if (game.busy || pointers.size > 2) return;
      const start = toBoard(e);
      const { row, col } = cellAt(start);
      // swapping: true while the player draws a swap line from this piece.
      gesture = { start, row, col, piece: pieceAt(row, col), moved: false, swapping: false };
    });

    svg.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pinch && pointers.size === 2) {
        if (fingerDistance() < pinch.startDistance * PINCH_OUT) {
          pinch = null; // one zoom per pinch
          goUp();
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

      if (C.moveTypeOf(gesture.piece) === 'swap') {
        // A swap piece or (powered) swap tile never slides: dragging draws a
        // swap line instead. An unpowered tile has no type yet, so it never
        // gets here: it just bumps when tryMove fails below.
        gesture.swapping = true;
        drawSwapLine(p);
        return;
      }
      redraw(tryMove(gesture.piece, dir));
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
      game.view.hideSwapLine();
      if (!target) return;
      game.view.swapAnimation(gesture.piece, target);
      C.swapPieces(game.puzzle, gesture.piece, target);
      redraw(true);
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
      gesture = null;
    });

    svg.addEventListener('pointercancel', (e) => {
      release(e);
      cancelSwap();
      gesture = null;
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
