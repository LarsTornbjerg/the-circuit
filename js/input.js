// Mouse and touch input through pointer events (one code path for both).
// - Drag or swipe a piece towards an empty neighbour cell to move it one step.
//   (Tapping a piece does nothing: dragging is the only way to move.)
// - Tap a tile to zoom into its sub-puzzle (drag still moves a powered tile).
// - Drag a rotation piece or a powered rotation tile to turn it: it follows
//   the pointer around the middle of its cell like a dial, and snaps to the
//   nearest quarter turn when let go. (Tapping never turns.)
// - Holding still on any tile for LONG_PRESS_MS also enters it.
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
    const TURN_THRESHOLD = C.CELL / 10; // how far a drag goes before a piece starts turning
    const DIAL_DEAD = C.CELL / 10; // this close to the middle the angle is too jumpy to use
    let lastWheelAt = 0; // when the last scroll event came in
    let wheelZoomed = false; // has the current scroll gesture already zoomed?
    let gesture = null; // one finger or the mouse: a drag or a tap
    let pinch = null; // two fingers: { startDistance, tile } (tile: the tile between them at the start, or null)
    const pointers = new Map(); // every finger on the board: pointerId -> { x, y } on screen

    // A new layer is on screen: forget the old gesture.
    game.onShow = () => {
      forgetGesture();
      if (hold) cancelHold();
    };

    // ---- Meta tiles (experimental): drag and drop ----
    // A powered meta tile is dragged for real: it lifts off and follows the
    // pointer (drawn in #held, above everything). Let go over a free inventory
    // slot to put it there, or over an empty cell of the puzzle on screen to
    // move it there. A tile in a slot is dragged out the same way, onto an empty
    // cell. Anywhere else, it flies back. Nothing zooms while a tile is held.
    const heldEl = document.getElementById('held');
    const inventoryEl = game.inventoryEl;
    const HOLD_SCALE = 1.08; // a held tile is a little bigger than its cell
    const FLY_BACK_MS = 220; // flying back after a miss
    const SLOT_DRAG_PX = 8; // how far a finger moves on a slot before it is a drag
    let hold = null; // { tile, fromSlot (null when it came from the board), size, target }
    let slotPress = null; // a press on a full slot that may turn into a drag

    // Where cell (row, col) of the board is on screen, in px.
    function screenCell(row, col) {
      const m = svg.getScreenCTM();
      return { left: m.e + m.a * col * C.CELL, top: m.f + m.d * row * C.CELL, size: m.a * C.CELL };
    }

    function placeHeld(x, y) {
      heldEl.style.left = (x - hold.size / 2) + 'px';
      heldEl.style.top = (y - hold.size / 2) + 'px';
    }

    // Starts holding `tile` at the pointer event e. fromSlot: the inventory slot
    // it came from, or null when it came from the board.
    function startHold(tile, fromSlot, e) {
      forgetGesture();
      const size = screenCell(0, 0).size * HOLD_SCALE;
      hold = { tile, fromSlot, size, target: null };
      heldEl.innerHTML = '';
      heldEl.setAttribute('viewBox', `0 0 ${C.CELL} ${C.CELL}`);
      heldEl.style.width = size + 'px';
      heldEl.style.height = size + 'px';
      heldEl.style.transition = 'none';
      C.drawTileIcon(tile, heldEl);
      heldEl.removeAttribute('hidden'); // (an SVG element has no .hidden property)
      placeHeld(e.clientX, e.clientY);
      if (fromSlot === null) game.view.hidePiece(tile, true);
      else slotEl(fromSlot).classList.add('lifted');
      moveHold(e);
    }

    function slotEl(i) {
      return inventoryEl.querySelector('[data-slot="' + i + '"]');
    }

    // Where the held tile would go if it were let go at pointer event e:
    // { slot } (a free slot; only for a tile from the board), { row, col } (an
    // empty cell), or null.
    function holdTargetAt(e) {
      if (hold.fromSlot === null) {
        const free = [...inventoryEl.querySelectorAll('.slot')].find((s) => {
          const r = s.getBoundingClientRect();
          return game.level.inventory[+s.dataset.slot] === null &&
            e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        });
        if (free) return { slot: +free.dataset.slot };
      }
      const { row, col } = cellAt(toBoard(e));
      const ok = hold.fromSlot === null ? C.canMoveMeta(game.puzzle, hold.tile, row, col)
        : C.canDrop(game.puzzle, game.level.inventory, hold.fromSlot, row, col);
      return ok ? { row, col } : null;
    }

    // The held tile follows the pointer; the legal places glow, the one under it most.
    function moveHold(e) {
      placeHeld(e.clientX, e.clientY);
      hold.target = holdTargetAt(e);
      const empty = [];
      for (let row = 0; row < game.puzzle.size; row++) {
        for (let col = 0; col < game.puzzle.size; col++) {
          if (C.isEmpty(game.puzzle, row, col)) empty.push({ row, col });
        }
      }
      game.view.showDropTargets(empty, hold.target && hold.target.row !== undefined ? hold.target : null);
      inventoryEl.querySelectorAll('.slot').forEach((s) => {
        const i = +s.dataset.slot;
        const free = hold.fromSlot === null && game.level.inventory[i] === null;
        s.classList.toggle('target', free);
        s.classList.toggle('hot', free && !!hold.target && hold.target.slot === i);
      });
    }

    // Takes away the held tile's glow and marks (not the tile itself).
    function clearHoldMarks() {
      game.view.showDropTargets([]);
      inventoryEl.querySelectorAll('.slot').forEach((s) => s.classList.remove('target', 'hot'));
    }

    // Let go: put the tile where it was dropped, or fly it back.
    function endHold(e) {
      const h = hold;
      h.target = holdTargetAt(e);
      clearHoldMarks();
      hold = null;
      const t = h.target;
      let done = false;
      if (t && t.slot !== undefined) done = game.lift(h.tile, t.slot);
      else if (t && h.fromSlot === null) done = game.moveMeta(h.tile, t.row, t.col);
      else if (t) done = game.drop(h.fromSlot, t.row, t.col);
      if (done) {
        heldEl.setAttribute('hidden', '');
        return;
      }
      flyBack(h);
    }

    // The tile glides back to where it came from (its cell or its slot).
    function flyBack(h) {
      let to;
      if (h.fromSlot === null) {
        const c = screenCell(h.tile.row, h.tile.col);
        to = { left: c.left + (c.size - h.size) / 2, top: c.top + (c.size - h.size) / 2 };
      } else {
        const r = slotEl(h.fromSlot).getBoundingClientRect();
        to = { left: r.left + (r.width - h.size) / 2, top: r.top + (r.height - h.size) / 2 };
      }
      heldEl.style.transition = `left ${FLY_BACK_MS}ms ease-out, top ${FLY_BACK_MS}ms ease-out`;
      heldEl.style.left = to.left + 'px';
      heldEl.style.top = to.top + 'px';
      setTimeout(() => {
        heldEl.setAttribute('hidden', '');
        if (h.fromSlot === null) game.view.hidePiece(h.tile, false);
        else if (slotEl(h.fromSlot)) slotEl(h.fromSlot).classList.remove('lifted');
      }, FLY_BACK_MS);
    }

    // Stops holding without dropping (a pinch, the browser took the pointer).
    function cancelHold() {
      const h = hold;
      clearHoldMarks();
      hold = null;
      flyBack(h);
    }

    // Dragging a tile out of a full inventory slot.
    inventoryEl.addEventListener('pointerdown', (e) => {
      const s = e.target.closest('.slot');
      if (!s || e.button > 0 || game.busy || hold) return;
      const slot = +s.dataset.slot;
      if (!game.level.inventory[slot]) return;
      slotPress = { slot, x: e.clientX, y: e.clientY };
      try { inventoryEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    inventoryEl.addEventListener('pointermove', (e) => {
      if (hold) {
        moveHold(e);
        return;
      }
      if (!slotPress || game.busy) return;
      if (Math.hypot(e.clientX - slotPress.x, e.clientY - slotPress.y) < SLOT_DRAG_PX) return;
      const slot = slotPress.slot;
      slotPress = null;
      startHold(game.level.inventory[slot], slot, e);
    });
    inventoryEl.addEventListener('pointerup', (e) => {
      slotPress = null; // a tap on a slot does nothing
      if (hold) endHold(e);
    });
    inventoryEl.addEventListener('pointercancel', () => {
      slotPress = null;
      if (hold) cancelHold();
    });

    // Drops the current gesture, and its long-press timer if one is running.
    // A piece that was being turned swings back without turning.
    function forgetGesture() {
      if (gesture) {
        clearTimeout(gesture.longPress);
        if (gesture.turning) {
          const view = endDial();
          view.update(); // melted into its neighbours again
          view.snapTurn(gesture.piece, C.angleStep(0, gesture.angle), false);
        }
      }
      gesture = null;
    }

    // Is something in the player's hand (a meta tile, or a piece being turned)?
    // Nothing zooms then.
    function holding() {
      return !!(hold || (gesture && gesture.turning));
    }

    // ---- Turning by dragging ----
    function startDial(p) {
      gesture.turning = true;
      gesture.view = game.view;
      gesture.angle = 0; // how far the piece has been turned so far
      gesture.lastAngle = null; // the pointer's direction at the last move
      svg.style.cursor = 'grabbing';
      gesture.view.turnStart(gesture.piece);
      moveDial(p);
    }

    // The piece turns by as much as the pointer has moved round the middle of
    // its cell since the last move.
    function moveDial(p) {
      const dx = p.x - (gesture.col + 0.5) * C.CELL;
      const dy = p.y - (gesture.row + 0.5) * C.CELL;
      if (Math.hypot(dx, dy) < DIAL_DEAD) {
        gesture.lastAngle = null; // pick the direction up again further out
      } else {
        const now = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (gesture.lastAngle !== null) gesture.angle += C.angleStep(gesture.lastAngle, now);
        gesture.lastAngle = now;
      }
      gesture.view.turnDrag(gesture.piece, gesture.angle, p.x, p.y);
    }

    // Ends the dial (without moving the drawing); returns its view.
    function endDial() {
      gesture.turning = false;
      svg.style.cursor = '';
      gesture.view.turnEnd();
      return gesture.view;
    }

    // Let go: make the nearest number of quarter turns and settle into it.
    function finishDial(e) {
      moveDial(toBoard(e));
      const piece = gesture.piece;
      const { turns, offset } = C.snapAngle(gesture.angle);
      const view = endDial();
      if (turns) C.music.effect('turn');
      for (let i = 0; i < turns; i++) C.rotatePiece(game.puzzle, piece);
      if (turns && piece.puzzle) game.turned(piece);
      if (turns) redraw(true, { breaks: [{ row: piece.row, col: piece.col }] });
      else view.update(); // no move: it only melts into its neighbours again
      view.snapTurn(piece, offset, turns > 0);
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

    // A tap enters a tile and does nothing anywhere else (see C.tapAction).
    function handleTap(row, col) {
      const piece = pieceAt(row, col);
      if (C.tapAction(piece) === 'enter') game.enter(piece);
    }

    function goUp() {
      if (game.busy || holding()) return; // no zooming while something is held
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
        if (hold) { // a held meta tile flies back, and the pinch does nothing
          cancelHold();
          return;
        }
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
      // turning: true while the player turns this piece (see startDial).
      gesture = { start, row, col, piece: pieceAt(row, col), moved: false, swapping: false, turning: false, longPress: null };
      // Holding still on a tile enters it. Moving, lifting or a second finger
      // cancels the timer.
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

      if (hold) { // a held meta tile follows the pointer
        moveHold(e);
        return;
      }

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

      // Already turning: the piece follows the pointer round.
      if (gesture.turning) {
        moveDial(p);
        return;
      }

      if (gesture.moved) return;
      const dx = p.x - gesture.start.x;
      const dy = p.y - gesture.start.y;
      // A piece that turns starts following after a shorter drag than a move needs.
      if (C.canRotate(game.puzzle, gesture.piece)) {
        if (Math.hypot(dx, dy) < TURN_THRESHOLD) return;
        gesture.moved = true; // no tap when the finger lifts
        clearTimeout(gesture.longPress);
        startDial(p);
        return;
      }
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_THRESHOLD) return;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      gesture.moved = true; // one step per drag (and no tap when the finger lifts)
      clearTimeout(gesture.longPress);
      const piece = gesture.piece;

      if (C.isMetaTile(piece)) {
        // A powered meta tile lifts off and follows the pointer (see startHold).
        startHold(piece, null, e);
        return;
      }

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
      // Only sliding pieces move from here (rotation ones were handled above).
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
      if (hold) {
        endHold(e);
        return;
      }
      if (gesture && gesture.turning && !game.busy) finishDial(e);
      else if (gesture && gesture.swapping && !game.busy) finishSwap(e);
      else if (gesture && !gesture.moved && !game.busy) handleTap(gesture.row, gesture.col);
      forgetGesture();
    });

    svg.addEventListener('pointercancel', (e) => {
      release(e);
      if (hold) cancelHold();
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
      if (game.busy || holding()) return;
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
