// Starts the game and moves the camera between layers.
// The game stays hidden behind the main menu (js/menu.js) until the player
// picks a level set; menu.js then calls game.play(set).
// `game` remembers which layer is on screen and moves the camera between layers.
// Nothing here knows how many layers there are, or how big the grids are:
//   - play(set) shows a level set's level (and remembers where the other
//     set was, so each set carries on where the player left it)
//   - enter(tile) zooms into a tile, one layer down
//   - exit() zooms back out to the puzzle one layer up
//   - focusOn(slot) swaps the puzzle on screen with one in a slot below the
//     board (focus swap levels only; they never zoom)
//   - after every move, and every time a puzzle comes back on screen, the game
//     zooms out by itself if that puzzle has just been solved (auto-return)
// Each layer stays hidden until its reveal: the player can only zoom out to a
// puzzle they have already seen. The first zoom out to a puzzle is the reveal.
(function (C) {
  const svg = document.getElementById('board');
  const title = document.getElementById('title'); // the puzzle name above the board
  const layerBar = document.getElementById('layers'); // the layer indicator below it
  const gameEl = document.getElementById('game');
  // The blurred backgrounds behind the board, and what each one has drawn:
  //   near - the parent of the puzzle on screen
  //   far  - only while zooming: the background of the layer further out
  const near = { el: document.getElementById('parent-bg'), parent: null, tile: null };
  const far = { el: document.getElementById('parent-bg-far'), parent: null, tile: null };
  const vignette = document.getElementById('vignette'); // darkens the screen edges while zooming

  // Timings in milliseconds. Tweak these to change the feel.
  const ZOOM_IN_MS = 500; // zooming into a tile
  const ZOOM_MS = 650; // a normal zoom out (design doc: 0.5 to 0.8 s)
  const REVEAL_MS = 1600; // the first zoom out to a layer, slower so the surprise can land
  const RETURN_PAUSE_MS = 420; // after a solve, time to see the glow before zooming out (counted from the end of the power-up ripple)
  const VIGNETTE = 0.85; // how dark the screen edges get at the middle of a zoom (0 to 1)
  const FOCUS_MS = 520; // focus swap: the two puzzles trading places (see C.focusPath)
  const TYPE_MS = 32; // a reveal writes the new puzzle name one letter every this many ms
  const REVEAL_PAUSE_MS = 1000; // the same pause before a reveal

  const trophyRow = document.getElementById('trophies'); // below the board (only levels with a goal layer)
  // One record per level set the player has opened:
  //   set -> { level, seen, joinedOf, trophies, puzzle }
  //   trophies - Map(shape -> { route, span }) of the shapes made on the goal layer
  //   connected - the shapes connected there right now, to spot one made again
  //   seen     - every puzzle of that level that has been on screen
  //   joinedOf - puzzle -> its joined points when last checked, to spot changes
  //   puzzle   - the puzzle that was on screen when the player left
  const sets = new Map();
  // puzzle -> view.snapshot() from when the player zoomed into one of its tiles.
  // When the camera comes back, the view uses it to ripple what lit up (or
  // drain what went dark) while the player was away, and to cue the tile.
  const snapshots = new Map();
  // The set being played. These three point into its record.
  let level = null;
  let seen = null;
  let joinedOf = null;
  let trophies = null;
  let connected = null;

  const game = {
    level: null,
    puzzle: null,
    view: null,
    busy: false, // true while zooming (or about to): input waits
    inMenu: true, // true while the main menu covers the game (js/menu.js): keys wait
    lastZoom: null, // 'in' or 'out': the direction of the last zoom
    onShow: null, // input sets this to forget its gesture when the layer changes

    // Shows a level set ('5x5' or '3x3'): its level from js/levels.js. The
    // first time, the game starts on the level's first sub-puzzle; after
    // that it carries on exactly where the player left that set.
    play(set) {
      if (game.puzzle) sets.get(game.level.set).puzzle = game.puzzle; // remember where we were
      const fresh = !sets.has(set); // the first time this set is opened
      if (fresh) {
        const data = C.LEVELS.find((l) => l.set === set);
        if (!data) throw new Error('No level for the level set "' + set + '"');
        const loaded = C.loadLevel(data);
        sets.set(set, { level: loaded, seen: new Set(), joinedOf: new Map(), trophies: new Map(), connected: new Set(), puzzle: loaded.first });
      }
      const record = sets.get(set);
      level = game.level = record.level;
      seen = record.seen;
      joinedOf = record.joinedOf;
      trophies = record.trophies;
      connected = record.connected;
      trophyRow.innerHTML = '';
      trophyRow.hidden = !level.root.goal;
      gameEl.classList.toggle('with-trophies', !!level.root.goal);
      game.lastZoom = null;
      if (fresh) warmUp(level, record.puzzle);
      // The look of this level: 'flow-light' or 'flow-juice' (milestone 20), or
      // none for today's art. render.js reads C.look, style.css reads data-look.
      C.look = level.look || null;
      if (C.look) document.body.dataset.look = C.look;
      else document.body.removeAttribute('data-look');
      game.show(record.puzzle);
    },

    // Draws a puzzle on its own and makes it the one the player is playing.
    //   cueTile - the tile the player has just come out of, if any
    show(puzzle, cueTile) {
      svg.innerHTML = '';
      game.puzzle = puzzle;
      // Back from a tile: what was lit when the player left, or (the first
      // time this puzzle is ever on screen, a reveal) nothing, so everything
      // that is lit now ripples and the tile that was just solved gets its cue.
      const before = snapshots.get(puzzle) || (cueTile ? { live: new Set(), signs: new Map() } : undefined);
      snapshots.delete(puzzle); // used once
      // The board, the lock check, the background and the first update all ask for the same
      // solutions: solve each puzzle once for all of them (see C.withSolveCache).
      const connections = C.withSolveCache(() => {
        game.view = C.createView(svg, puzzle, before ? { before, cueTile } : undefined);
        C.setCamera(svg, C.boxOf(puzzle));
        C.updateLocks(puzzle); // tiles solved while the player was away may open locks (drawn on the update below)
        seen.add(puzzle);
        showNames(puzzle);
        showBackground(puzzle);
        showInventory();
        showTrophies(puzzle);
        if (game.onShow) game.onShow();
        return game.view.update();
      });
      // Coming back from a sub-puzzle can finish this puzzle too (the tile
      // changed shape), so check for auto-return here as well as after moves.
      checkReturn(connections);
      game.view.openBoxes(); // linked boxes that have opened since last time
    },

    // Zooms into a tile, one layer down. Entering an overview (a tile that
    // holds tiles) shows the overview itself, even the first time, with its
    // own tiles still unvisited.
    enter(tile) {
      if (game.busy) return;
      if (C.isLocked(tile)) { // a locked tile can't be entered: it shakes
        game.view.lockedShake(tile);
        return;
      }
      const target = tile.puzzle;
      tile.visited = true; // it loses its "?"
      snapshots.set(game.puzzle, game.view.snapshot());
      if (level.focus) showInventory(undefined, false, true);
      zoom(game.puzzle, tile, 'in', ZOOM_IN_MS, target).then(() => game.show(target));
    },

    // Zooms out to the puzzle one layer up, if the player is allowed to.
    exit() {
      if (game.busy) return;
      const parent = level.parentOf.get(game.puzzle);
      if (!C.canExit(seen.has(parent), !!parent)) return;
      zoomOut(ZOOM_MS, false);
    },

    // Input calls this when the player has turned a tile (before afterMove).
    turned(tile) {
      C.forgetTurned(joinedOf, tile.puzzle);
    },

    // Focus swap: the puzzle in the slot comes up to the board and the one on
    // the board goes down into that slot: they swing past each other on two
    // arcs, covering each other as little as they can (C.focusPath).
    focusOn(slot) {
      if (game.busy) return;
      const outgoing = game.puzzle;
      const slotEl = inventoryEl.children[slot];
      const next = C.swapFocus(level, outgoing, slot);
      if (!next || !slotEl) return;
      game.busy = true;

      // Where the board's square and the slot are on screen.
      const square = (r) => ({ cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: Math.min(r.width, r.height) });
      const big = square(svg.getBoundingClientRect());
      const small = square(slotEl.getBoundingClientRect());

      // Draw the incoming one first, so it leaves the slot as it looked there.
      const up = C.createGhost(next, level.tileOf.get(next));
      level.tileOf.get(next).visited = true;
      const down = C.createGhost(outgoing, level.tileOf.get(outgoing));
      svg.style.visibility = 'hidden';
      slotEl.style.visibility = 'hidden';
      showNames(next);

      // Moves and sizes a ghost. Small it is drawn as a tile, big as a board.
      const place = (ghost, at) => {
        ghost.el.style.left = at.cx - at.w / 2 + 'px';
        ghost.el.style.top = at.cy - at.w / 2 + 'px';
        ghost.el.style.width = ghost.el.style.height = at.w + 'px';
        const k = (at.w - small.w) / (big.w - small.w);
        const full = Math.max(0, Math.min(1, (k - 0.2) / 0.6)); // cross-fade tile <-> board
        ghost.board.style.opacity = full;
        ghost.tile.style.opacity = 1 - full;
      };
      C.animate(FOCUS_MS, (t) => {
        const at = C.focusPath(t, big, small);
        place(up, at.up);
        place(down, at.down);
      }).then(() => {
        up.el.remove();
        down.el.remove();
        svg.style.visibility = '';
        game.busy = false;
        game.show(next); // also redraws the slots
      });
    },

    // DEBUG ONLY (the T key, js/debug.js): awards the next trophy not earned yet.
    debugTrophy() {
      const next = C.TROPHY_SHAPES.find((shape) => !trophies.has(shape));
      if (game.puzzle.goal && next) award([next], [], 0); // no real route: the plain shape
    },

    // Input calls this after every move that happened, with the new connections.
    afterMove(connections) {
      checkReturn(connections);
    },

    // ---- Meta tiles (experimental, js/inventory.js) ----
    // A meta tile can leave its puzzle, so the view is built again after it
    // moves (a view only knows the pieces it was built with). What lit up or
    // went dark ripples or drains as after any move.
    //   hint - { breaks: [{ row, col }] }, as for view.update
    // Returns the connections. (The C debug key uses it too.)
    refresh(hint) {
      const before = game.view.snapshot();
      svg.innerHTML = '';
      game.view = C.createView(svg, game.puzzle, { before });
      C.setCamera(svg, C.boxOf(game.puzzle));
      showNames(game.puzzle); // layer numbers may have changed
      showInventory();
      const connections = game.view.update(hint);
      game.view.openBoxes();
      return connections;
    },

    // Lifts a meta tile on screen into the inventory slot. Returns true if it did.
    lift(tile, slot) {
      const from = { row: tile.row, col: tile.col };
      if (C.liftTile(game.puzzle, tile, level.inventory, slot) < 0) return false;
      C.relink(level);
      game.afterMove(game.refresh({ breaks: [from] }));
      showInventory(slot); // the slot pops
      return true;
    },

    // Drops the tile from an inventory slot into cell (row, col) of the
    // puzzle on screen. Returns true if it did.
    drop(slot, row, col) {
      const tile = C.dropTile(game.puzzle, level.inventory, slot, row, col);
      if (!tile) return false;
      C.relink(level);
      game.afterMove(game.refresh());
      game.view.settle(tile);
      return true;
    },

    // Moves a meta tile straight to another empty cell of the puzzle on
    // screen (no slot needed). Returns true if it did.
    moveMeta(tile, row, col) {
      const from = { row: tile.row, col: tile.col };
      if (!C.moveMeta(game.puzzle, tile, row, col)) return false;
      game.afterMove(game.refresh({ breaks: [from] }));
      game.view.settle(tile);
      return true;
    },
  };

  // The inventory below the board: only in levels with meta points (in a focus
  // swap level it holds the waiting puzzles, once unlocked). The game
  // gets the class 'with-inventory' so the board leaves room for it.
  //   popSlot - optional: a slot a tile has just gone into
  //   fadeIn  - focus swap: the slots have just opened
  const inventoryEl = document.getElementById('inventory');
  //   away    - focus swap: the camera is leaving for a smaller tile
  function showInventory(popSlot, fadeIn, away) {
    const on = !!(level && (level.hasMeta || level.focus));
    const focus = level && level.focus;
    inventoryEl.hidden = !on;
    inventoryEl.classList.toggle('focus', !!focus);
    inventoryEl.classList.toggle('fade-slots', !!fadeIn);
    gameEl.classList.toggle('with-inventory', on);
    if (!on) return;
    // Before it opens, a focus level keeps the room empty (the board never jumps).
    let slots = level.inventory;
    // Inside a smaller tile there is nothing to trade with: zoom out first.
    const trading = !!focus && !away && level.parentOf.get(game.puzzle) === level.root;
    if (focus) slots = focus.unlocked && trading ? focus.slots.map((p) => level.tileOf.get(p)) : [];
    C.drawInventory(inventoryEl, slots, popSlot);
    // All of them connected at once: everything lights up (style.css).
    const done = trading && C.focusComplete(level);
    gameEl.classList.toggle('all-connected', done);
    if (!done) return;
    [...inventoryEl.children].forEach((slot, i) => slot.classList.add('move-' + C.tileType(slots[i])));
    C.TYPES.forEach((t) => svg.classList.toggle('move-' + t, t === C.tileType(level.tileOf.get(game.puzzle))));
  }
  // A tap on a slot swaps focus (meta levels drag from the slots instead, see input.js).
  inventoryEl.addEventListener('click', (e) => {
    const slot = e.target.closest('[data-slot]');
    if (slot && level.focus && !game.inMenu) game.focusOn(+slot.dataset.slot);
  });
  game.inventoryEl = inventoryEl; // input reads the slots from here

  // Warm-up: the first zoom out is the slowest, because the browser runs the drawing code and
  // matches the stylesheet against these shapes for the first time right then. So when a level
  // is opened for the first time, the layers a first zoom out will need (every puzzle above the
  // starting one, as a board and as a blurred background) are drawn once, off screen, in the
  // browser's idle time, one per slice, and thrown away. Nothing of the game changes: the
  // views are never shown, and the one thing drawing touches in the data (`shownMet`, which
  // tells a lock's rings apart from the ones that have just filled) is put back as it was.
  function warmUp(warmLevel, start) {
    const jobs = [];
    for (let p = warmLevel.parentOf.get(start); p; p = warmLevel.parentOf.get(p)) {
      jobs.push([p, false], [p, true]);
    }
    if (!jobs.length) return;
    const idle = window.requestIdleCallback ? (f) => window.requestIdleCallback(f, { timeout: 3000 }) : (f) => setTimeout(f, 400);
    const stage = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); // in the page, so styles apply, but out of sight
    Object.assign(stage.style, { position: 'fixed', left: '-9999px', top: '0', width: '300px', height: '300px', visibility: 'hidden', pointerEvents: 'none' });
    stage.setAttribute('aria-hidden', 'true');
    const next = () => {
      if (level !== warmLevel) { stage.remove(); return; } // another level was opened: no point
      if (game.busy || game.inMenu) { idle(next); return; } // never in the way of a zoom
      const job = jobs.shift();
      if (!job) { stage.remove(); return; }
      const [puzzle, backdrop] = job;
      const met = puzzle.pieces.map((piece) => piece.shownMet);
      stage.innerHTML = '';
      document.body.appendChild(stage);
      C.withSolveCache(() => C.createView(stage, puzzle, backdrop ? { backdrop: true } : undefined).update());
      stage.getBoundingClientRect(); // lets the browser work out the styles now
      puzzle.pieces.forEach((piece, i) => { piece.shownMet = met[i]; });
      stage.innerHTML = '';
      idle(next);
    };
    idle(next);
  }

  // The parent puzzle (the layer this one is nested in) as an abstract, soft
  // background behind the board: only blurred, faint shapes of its pieces and
  // tiles (style.css hides every detail), and without the tile the player is
  // inside, so it never previews the level on screen. It is part of the zoom:
  // it is the same world as the board, follows the camera, and fades in as
  // the player zooms in (the layer above going soft), so it is already there
  // when the zoom ends. It stays hidden until the player has seen that parent,
  // so it never spoils a reveal. Tapping the empty screen around the board
  // zooms out to it (see below).
  const BG_OPACITY = 0.5; // how faint it is when the zoom has ended

  // Draws `parent` into a background (`near` or `far`), without `tile`, the tile
  // that holds the puzzle on screen. Drawing the same thing again changes nothing.
  function buildBackground(bg, parent, tile) {
    if (bg.parent === parent && bg.tile === tile) return;
    bg.el.innerHTML = '';
    bg.parent = parent;
    bg.tile = tile;
    C.createView(bg.el, parent, { backdrop: true }).update();
    const own = bg.el.querySelector('[data-id="' + CSS.escape(String(tile.id)) + '"]');
    if (own) own.style.display = 'none';
    if (bg === near) gameEl.classList.add('bg-on');
  }

  function clearBackground(bg) {
    bg.parent = null;
    bg.tile = null;
    bg.el.innerHTML = '';
    bg.el.style.opacity = '0';
    if (bg === near) gameEl.classList.remove('bg-on');
  }

  // Points a background's camera. It shows the same world as the board, so
  // wherever the board's camera is (`box`, in that background's units; the
  // tile's C.zoomBox when the zoom has ended), the background is scaled to match and
  // simply continues beyond the board's edges to fill the screen.
  //   board - optional: the board's on-screen rectangle. A zoom measures it once and passes it
  //           on every frame; asking the browser each frame, right after the camera moved,
  //           would make it lay the page out again 60 times a second.
  function placeBackground(bg, box, board) {
    if (!bg.tile) return;
    board = board || svg.getBoundingClientRect();
    if (!board.width) return;
    const cam = box || C.zoomBox(bg.tile);
    const scale = board.width / cam.w; // screen pixels per parent unit
    const x = cam.x - board.left / scale;
    const y = cam.y - board.top / scale;
    bg.el.setAttribute('viewBox', `${x} ${y} ${window.innerWidth / scale} ${window.innerHeight / scale}`);
  }

  // Called when a puzzle is on screen after a zoom (or at the start): the
  // background is already there after a zoom; otherwise it fades in.
  function showBackground(puzzle) {
    const parent = level.parentOf.get(puzzle);
    if (!parent || !seen.has(parent)) {
      clearBackground(near);
      clearBackground(far);
      return;
    }
    const tile = level.tileOf.get(puzzle);
    const has = (bg) => bg.parent === parent && bg.tile === tile;
    // After zooming out, the far background already shows it: no fade then.
    const fresh = !has(near) && !has(far);
    near.el.style.transition = fresh ? 'opacity 400ms ease' : 'none';
    buildBackground(near, parent, tile);
    placeBackground(near);
    near.el.style.opacity = BG_OPACITY;
    clearBackground(far);
  }
  const replaceBackground = () => placeBackground(near); // the window changed size
  if (window.ResizeObserver) new ResizeObserver(replaceBackground).observe(svg);
  window.addEventListener('resize', replaceBackground);

  // Tapping or clicking the empty screen around the board zooms out, like
  // Esc (game.exit ignores it while zooming or when that layer isn't seen).
  gameEl.addEventListener('click', (e) => {
    if ((e.target === gameEl || layerBar.contains(e.target)) && near.tile && !game.inMenu) game.exit(); // the empty screen or the layer indicator
  });

  // Puts the puzzle's name above the board and lights its layer in the
  // indicator below (which only shows the layers seen so far, plus this one,
  // and stays hidden until the first reveal: see C.showIndicator).
  // Called as soon as a zoom starts, so both change straight away.
  // The new name normally slides in at once. For a reveal (typeAfter: ms) the
  // old name stays until then, and the new one is written one letter at a
  // time, so the new layer announces itself.
  let typing = []; // timers of a name being typed
  function showNames(puzzle, typeAfter) {
    typing.forEach(clearTimeout);
    typing = [];
    if (title.textContent !== puzzle.name && typeAfter !== undefined) {
      typing.push(setTimeout(() => {
        title.textContent = '';
        [...puzzle.name].forEach((_, i) => {
          typing.push(setTimeout(() => { title.textContent = puzzle.name.slice(0, i + 1); }, i * TYPE_MS));
        });
      }, typeAfter));
    } else if (title.textContent !== puzzle.name) {
      title.textContent = puzzle.name;
      C.replay(title, 'slide-in');
    }
    const shown = C.shownLayers(level.layerOf, new Set([...seen, puzzle]));
    C.drawLayers(document.getElementById('layer-rings'), document.getElementById('layer-label'),
      level.layerOf.get(puzzle), shown);
    layerBar.classList.toggle('waiting', !C.showIndicator(shown));
    C.music.setLayer(level.layerOf.get(puzzle)); // each layer has its own notes
  }

  // The trophy row shows only on the goal layer, once the first one is earned.
  // It keeps its room otherwise, so the board never changes size.
  const flying = new Set(); // earned shapes whose capture hasn't landed yet
  function showTrophies(puzzle) {
    // the layer changed: drop any capture still on its way
    gameEl.querySelectorAll('.capture').forEach((n) => n.remove());
    flying.clear();
    trophyRow.classList.remove('greys-hidden');
    const on = !!puzzle.goal && trophies.size > 0;
    trophyRow.classList.toggle('waiting', !on);
    if (on) C.drawTrophies(trophyRow, trophies, flying);
  }

  // These shapes, already earned, have just been made again.
  function bounce(shapes, wait) {
    const playing = level;
    setTimeout(() => {
      if (level !== playing || !game.puzzle.goal || game.busy) return;
      shapes.forEach((shape) => C.bounceTrophy(trophyRow.querySelector('[data-shape="' + shape + '"]')));
      game.view.fadeFill(); // as it bounces
    }, wait);
  }

  // Earns these shapes. A photo of the board is taken for each at once, and
  // after `wait` ms flies down to its trophy (if the player is still on the
  // goal layer then; if not, they show as earned next time).
  //   networks - the connections on screen (C.getConnections(..).valid), for the routes
  function award(fresh, networks, wait) {
    if (!fresh.length) return;
    const first = trophies.size === 0;
    const puzzle = game.puzzle;
    const playing = level;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const captures = fresh.map((shape) => {
      const network = networks.find((n) => shape.split('-').every((side) => n.points.includes(side)));
      trophies.set(shape, { route: network ? C.routeOf(puzzle, network) : null, span: puzzle.size * C.CELL });
      if (!calm) flying.add(shape);
      return calm ? null : C.createCapture(puzzle, gameEl, svg);
    });
    setTimeout(() => {
      if (level !== playing || game.puzzle !== puzzle || game.busy) return;
      // the very first time the grey ones stay away until the copy has landed
      if (first && !calm) trophyRow.classList.add('greys-hidden');
      trophyRow.classList.remove('waiting');
      C.drawTrophies(trophyRow, trophies, flying);
      if (calm) return;
      fresh.forEach((shape, i) => {
        const slot = trophyRow.querySelector('[data-shape="' + shape + '"]');
        captures[i].fly(slot, i * 450, () => {
          flying.delete(shape);
          C.drawTrophies(trophyRow, trophies, flying);
          C.replay(slot, 'landed');
          C.burstTrophy(trophyRow, slot);
          if (!flying.size && trophyRow.classList.contains('greys-hidden')) revealGreys(playing);
          else if (!first) game.view.fadeFill(); // as it lands
        });
      });
    }, wait);
  }

  // The last beat of the first trophy: the grey ones arrive, showing what is left.
  function revealGreys(playing) {
    setTimeout(() => {
      if (level !== playing || !trophyRow.classList.contains('greys-hidden')) return; // the player moved on
      trophyRow.classList.remove('greys-hidden');
      C.drawTrophies(trophyRow, trophies, flying, true);
      game.view.fadeFill(); // as the grey ones arrive
    }, 650); // after the burst
  }

  // Auto-return: if the puzzle on screen has just been solved (its joined
  // points changed and it has a valid connection, see C.shouldAutoReturn),
  // pause so the glow can be seen, then zoom out. The first time out to a
  // puzzle is its reveal, with a longer pause and a slower zoom.
  function checkReturn(connections) {
    const puzzle = game.puzzle;
    const parent = level.parentOf.get(puzzle);
    // The goal layer: any new shape connected here earns its trophy, after the
    // outline has drawn itself (or the connection has lit up).
    // One made again (broken, then connected anew) bounces its trophy.
    if (puzzle.goal) {
      const wait = game.view.sweepMs || game.view.rippleMs;
      const now = C.newTrophies(new Map(), connections.valid);
      const again = now.filter((shape) => trophies.has(shape) && !connected.has(shape));
      connected.clear();
      now.forEach((shape) => connected.add(shape));
      const fresh = C.newTrophies(trophies, connections.valid);
      award(fresh, connections.valid, wait);
      if (again.length) bounce(again, wait);
      // Nothing to celebrate (the route changed, the shape didn't): the purple just fades.
      const view = game.view;
      if (!fresh.length && !again.length) setTimeout(() => view.fadeFill(), wait);
    }
    // Focus swap: a move can change the puzzles waiting below (linked boxes).
    if (level.focus && level.focus.unlocked) showInventory();
    // A puzzle we have no record of (first time on screen) counts as unchanged.
    const before = joinedOf.has(puzzle) ? joinedOf.get(puzzle) : connections.joinedPoints;
    joinedOf.set(puzzle, connections.joinedPoints);
    if (!C.shouldAutoReturn(before, connections, !!parent)) return;
    if (level.focus && parent === level.root) { // the trading puzzles stay put
      focusSolved(puzzle);
      return;
    }

    const isReveal = !seen.has(parent);
    game.busy = true; // no more moves while we pause
    // Let the power-up ripple finish, then the solve moment (bloom, edge flash,
    // settle), then pause and zoom out.
    const view = game.view;
    const ripple = view.rippleMs;
    setTimeout(() => { if (game.view === view) view.solveMoment(isReveal); }, Math.max(0, ripple - 120));
    // Flow look: zoom out the moment the outline's two lines meet; otherwise pause after the ripple.
    const leave = view.sweepMs || ripple + (isReveal ? REVEAL_PAUSE_MS : RETURN_PAUSE_MS);
    setTimeout(() => zoomOut(isReveal ? REVEAL_MS : ZOOM_MS, isReveal), leave);
  }

  // Focus swap: a puzzle on screen has just been solved. It gets its solve
  // moment, and the first time the other puzzles fade in below.
  function focusSolved(puzzle) {
    const view = game.view;
    const playing = level;
    setTimeout(() => { if (game.view === view) view.solveMoment(false); }, Math.max(0, view.rippleMs - 120));
    if (!C.unlockFocus(level, puzzle)) return;
    setTimeout(() => {
      if (level === playing) showInventory(undefined, true);
    }, view.sweepMs || view.rippleMs + RETURN_PAUSE_MS); // when the outline's lines meet
  }

  // Zooms from the puzzle on screen out to its parent (no checks).
  //   reveal - true for the first zoom out to a layer (the extra effects)
  function zoomOut(ms, reveal) {
    const parent = level.parentOf.get(game.puzzle);
    const tile = level.tileOf.get(game.puzzle);
    const child = game.puzzle;
    zoom(parent, tile, 'out', ms, child, reveal).then(() => game.show(parent, tile));
  }

  // Animates the camera between a whole puzzle and one of its tiles.
  // For the animation both layers are drawn: the parent at normal size, and
  // `inner` (the tile's own puzzle) shrunk to fit onto the tile (C.tileFit).
  // As the camera closes in, the parent fades out and `inner` fades in.
  // 'in' goes from the whole parent to the tile; 'out' goes the other way.
  //   reveal - true for the first zoom out to a layer: a ring ripples out from
  //            the solved tile, the zoom slows down in the middle, and the new
  //            name is typed (see C.zoomK and showNames)
  function zoom(parent, tile, direction, ms, innerPuzzle, reveal) {
    game.busy = true;
    showNames(direction === 'in' ? innerPuzzle : parent, reveal ? ms * 0.45 : undefined); // where we are going
    // The whistle glides from the layer we leave to the layer we reach.
    const leaving = direction === 'in' ? parent : innerPuzzle;
    const reaching = direction === 'in' ? innerPuzzle : parent;
    C.music.zoom(direction, ms, level.layerOf.get(leaving), level.layerOf.get(reaching), reveal);
    showTrophies(direction === 'in' ? innerPuzzle : parent);
    svg.innerHTML = '';
    // Zooming out to a puzzle that was not solved when the player left it: its outline stays
    // neutral during the zoom, and game.show() then draws it in (Flow look).
    const left = snapshots.get(parent);
    const holdOutline = direction === 'out' && !(left && left.solved);
    // Up to four views are built here in one go (the two layers and the two backgrounds), and
    // they all need the same solutions: solve each puzzle once (see C.withSolveCache).
    const { outer, inner, wide, close, fromParent } = C.withSolveCache(() => {
      const outer = C.createView(svg, parent, { holdOutline });
      const inner = C.createView(svg, innerPuzzle);
      outer.update();
      inner.update();

      const fit = C.tileFit(tile); // inner is the tile's own puzzle
      inner.root.setAttribute('transform', `translate(${fit.dx} ${fit.dy}) scale(${fit.scale})`);

      // The backgrounds are part of the zoom: they follow the camera and
      // cross-fade. `near` (the parent, soft) is strongest with the tile on
      // screen; `far` (the layer around the parent) with the parent on screen.
      // A layer not seen yet gets none, so a reveal isn't spoiled.
      near.el.style.transition = far.el.style.transition = 'none';
      if (seen.has(parent)) buildBackground(near, parent, tile); else clearBackground(near);
      const above = level.parentOf.get(parent);
      let fromParent = null; // turns the parent's units into the layer above's
      if (above && seen.has(above)) {
        const parentTile = level.tileOf.get(parent);
        buildBackground(far, above, parentTile);
        fromParent = C.tileFit(parentTile);
      } else {
        clearBackground(far);
      }
      return { outer, inner, wide: C.boxOf(parent), close: C.zoomBox(tile), fromParent };
    });
    const boardRect = svg.getBoundingClientRect(); // measured once, not on every frame
    if (reveal && !C.look) { // (not in the Flow look: no circles)
      // A ring grows out from the tile that was just solved, across the new board.
      outer.ring(close.x + close.w / 2, close.y + close.h / 2, C.moveTypeOf(tile) || 'slide',
        { from: 30, to: 900, ms: ms * 0.9, width: 1.4 });
    }
    const clamp = (v) => Math.max(0, Math.min(1, v));
    return C.animate(ms, (t) => {
      // k: 0 = the whole parent on screen, 1 = only the tile on screen (see C.zoomK).
      const k = C.zoomK(t, direction, reveal);
      const cam = C.cameraAt(wide, close, k);
      C.setCamera(svg, cam);
      if (near.tile) {
        placeBackground(near, cam, boardRect);
        near.el.style.opacity = (BG_OPACITY * clamp(k)).toFixed(3);
      }
      if (fromParent) {
        const { scale, dx, dy } = fromParent;
        placeBackground(far, { x: dx + cam.x * scale, y: dy + cam.y * scale, w: cam.w * scale, h: cam.h * scale }, boardRect);
        far.el.style.opacity = (BG_OPACITY * clamp(1 - k)).toFixed(3);
      }
      outer.root.style.opacity = clamp(1 - k);
      inner.root.style.opacity = clamp(k * 2);
      vignette.style.opacity = (VIGNETTE * Math.sin(Math.PI * t)).toFixed(3); // darker edges while moving
    }).then(() => {
      vignette.style.opacity = '';
      game.busy = false;
      game.lastZoom = direction;
    });
  }

  C.attachInput(svg, game);

  // Handy for testing in the browser console.
  C.game = game;
})(window.Circuit);
