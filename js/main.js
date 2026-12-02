// Starts the game and moves the camera between layers.
// The game stays hidden behind the main menu (js/menu.js) until the player
// picks a level set; menu.js then calls game.play(set).
// `game` remembers which layer is on screen and moves the camera between layers.
// Nothing here knows how many layers there are, or how big the grids are:
//   - play(set) shows a level set's level (and remembers where the other
//     set was, so each set carries on where the player left it)
//   - enter(tile) zooms into a tile, one layer down
//   - exit() zooms back out to the puzzle one layer up
//   - after every move, and every time a puzzle comes back on screen, the game
//     zooms out by itself if that puzzle has just been solved (auto-return)
// Each layer stays hidden until its reveal: the player can only zoom out to a
// puzzle they have already seen. The first zoom out to a puzzle is the reveal.
(function (C) {
  const svg = document.getElementById('board');
  const title = document.getElementById('title'); // the puzzle name above the board
  const layerBar = document.getElementById('layers'); // the layer indicator below it

  // Timings in milliseconds. Tweak these to change the feel.
  const ZOOM_IN_MS = 500; // zooming into a tile
  const ZOOM_MS = 650; // a normal zoom out (design doc: 0.5 to 0.8 s)
  const REVEAL_MS = 1600; // the first zoom out to a layer, slower so the surprise can land
  const RETURN_PAUSE_MS = 500; // after a solve, time to see the glow before zooming out
  const REVEAL_PAUSE_MS = 900; // the same pause before a reveal

  // One record per level set the player has opened:
  //   set -> { level, seen, joinedOf, puzzle }
  //   seen     - every puzzle of that level that has been on screen
  //   joinedOf - puzzle -> its joined points when last checked, to spot changes
  //   puzzle   - the puzzle that was on screen when the player left
  const sets = new Map();
  // The set being played. These three point into its record.
  let level = null;
  let seen = null;
  let joinedOf = null;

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
      if (!sets.has(set)) {
        const data = C.LEVELS.find((l) => l.set === set);
        if (!data) throw new Error('No level for the level set "' + set + '"');
        const loaded = C.loadLevel(data);
        sets.set(set, { level: loaded, seen: new Set(), joinedOf: new Map(), puzzle: loaded.first });
      }
      const record = sets.get(set);
      level = game.level = record.level;
      seen = record.seen;
      joinedOf = record.joinedOf;
      game.lastZoom = null;
      game.show(record.puzzle);
    },

    // Draws a puzzle on its own and makes it the one the player is playing.
    show(puzzle) {
      svg.innerHTML = '';
      game.puzzle = puzzle;
      game.view = C.createView(svg, puzzle);
      C.setCamera(svg, C.boxOf(puzzle));
      seen.add(puzzle);
      showNames(puzzle);
      if (game.onShow) game.onShow();
      // Coming back from a sub-puzzle can finish this puzzle too (the tile
      // changed shape), so check for auto-return here as well as after moves.
      checkReturn(game.view.update());
    },

    // Zooms into a tile, one layer down. Entering an overview (a tile that
    // holds tiles) shows the overview itself, even the first time, with its
    // own tiles still unvisited.
    enter(tile) {
      if (game.busy) return;
      const target = tile.puzzle;
      tile.visited = true; // it loses its "?"
      zoom(game.puzzle, tile, 'in', ZOOM_IN_MS, target).then(() => game.show(target));
    },

    // Zooms out to the puzzle one layer up, if the player is allowed to.
    exit() {
      if (game.busy) return;
      const parent = level.parentOf.get(game.puzzle);
      if (!C.canExit(seen.has(parent), !!parent)) return;
      zoomOut(ZOOM_MS);
    },

    // Input calls this after every move that happened, with the new connections.
    afterMove(connections) {
      checkReturn(connections);
    },
  };

  // Puts the puzzle's name above the board and lights its layer in the
  // indicator below (which only shows the layers seen so far, plus this one,
  // and stays hidden until the first reveal: see C.showIndicator).
  // Called as soon as a zoom starts, so both change straight away.
  function showNames(puzzle) {
    if (title.textContent !== puzzle.name) {
      title.textContent = puzzle.name;
      C.replay(title, 'slide-in');
    }
    const shown = C.shownLayers(level.layerOf, new Set([...seen, puzzle]));
    C.drawLayers(document.getElementById('layer-rings'), document.getElementById('layer-label'),
      level.layerOf.get(puzzle), shown);
    layerBar.classList.toggle('waiting', !C.showIndicator(shown));
  }

  // Auto-return: if the puzzle on screen has just been solved (its joined
  // points changed and it has a valid connection, see C.shouldAutoReturn),
  // pause so the glow can be seen, then zoom out. The first time out to a
  // puzzle is its reveal, with a longer pause and a slower zoom.
  function checkReturn(connections) {
    const puzzle = game.puzzle;
    const parent = level.parentOf.get(puzzle);
    // A puzzle we have no record of (first time on screen) counts as unchanged.
    const before = joinedOf.has(puzzle) ? joinedOf.get(puzzle) : connections.joinedPoints;
    joinedOf.set(puzzle, connections.joinedPoints);
    if (!C.shouldAutoReturn(before, connections, !!parent)) return;

    const isReveal = !seen.has(parent);
    game.busy = true; // no more moves while we pause
    setTimeout(() => zoomOut(isReveal ? REVEAL_MS : ZOOM_MS), isReveal ? REVEAL_PAUSE_MS : RETURN_PAUSE_MS);
  }

  // Zooms from the puzzle on screen out to its parent (no checks).
  function zoomOut(ms) {
    const parent = level.parentOf.get(game.puzzle);
    const tile = level.tileOf.get(game.puzzle);
    zoom(parent, tile, 'out', ms, game.puzzle).then(() => game.show(parent));
  }

  // Animates the camera between a whole puzzle and one of its tiles.
  // For the animation both layers are drawn: the parent at normal size, and
  // `inner` shrunk to fit exactly inside the tile's cell. `inner` is normally
  // the tile's own puzzle, or the puzzle we land on when entering an unvisited
  // overview. As the camera closes in, the parent fades out and `inner` fades in.
  // 'in' goes from the whole parent to the tile; 'out' goes the other way.
  function zoom(parent, tile, direction, ms, innerPuzzle) {
    game.busy = true;
    showNames(direction === 'in' ? innerPuzzle : parent); // where we are going
    svg.innerHTML = '';
    const outer = C.createView(svg, parent);
    const inner = C.createView(svg, innerPuzzle);
    outer.update();
    inner.update();

    const fit = C.fitInto(C.boxOf(innerPuzzle), C.cellBox(tile));
    inner.root.setAttribute('transform', `translate(${fit.dx} ${fit.dy}) scale(${fit.scale})`);

    const wide = C.boxOf(parent);
    const close = C.cellBox(tile);
    return C.animate(ms, (t) => {
      // k: 0 = the whole parent on screen, 1 = only the tile on screen.
      const k = C.ease(direction === 'in' ? t : 1 - t);
      C.setCamera(svg, C.cameraAt(wide, close, k));
      outer.root.style.opacity = 1 - k;
      inner.root.style.opacity = Math.min(1, k * 2);
    }).then(() => {
      game.busy = false;
      game.lastZoom = direction;
    });
  }

  C.attachInput(svg, game);

  // Handy for testing in the browser console.
  C.game = game;
})(window.Circuit);
