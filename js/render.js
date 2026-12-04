// Draws puzzles as SVG. One cell is CELL units wide; the grid starts at (0, 0)
// and the connection points sit in the margin outside it.
// Each puzzle is drawn into its own group (a "layer"), so while zooming the
// sub-puzzle can sit inside its tile on top of the overview. The camera is
// the SVG's viewBox.
window.Circuit = window.Circuit || {};

(function (C) {
  const NS = 'http://www.w3.org/2000/svg';
  const CELL = 100;
  const MARGIN = 60;
  const MID = CELL / 2;
  // Timings of the feel effects, in milliseconds (milestone 19). Tweak these.
  const SWAP_MS = 300; // how long a swap takes
  const TURN_MS = 250; // how long a quarter turn takes
  const RETRACT_MS = 220; // the swap line running back after a miss
  const NUDGE_MS = 280; // a blocked piece pushing against the wall
  const NUDGE_PX = 9; // how far it pushes
  const LAND_MS = 260; // a piece landing in its new cell
  const SHAKE_MS = 300; // the locked shake of an unpowered tile
  const RIPPLE_STEP_MS = 55; // power-up ripple: time between two steps along the wire
  const RIPPLE_MAX_MS = 420; // ...but a route never takes longer than this in all
  const RIPPLE_SETTLE_MS = 200; // after the last part lights, before the ripple counts as done
  const DRAIN_STEP_MS = 45; // a broken connection drains: time per cell away from the break
  const DRAIN_MAX_MS = 320; // ...at most this long before it starts
  const DRAIN_FLICKER_MS = 320; // how long a flicker lasts before the light goes out
  const CUE_DELAY_MS = 420; // after a zoom out, the tile cue plays this long before the ripple starts
  const ARC_MAX = 22; // the most a swapping piece curves away from the straight line
  C.CELL = CELL;

  function el(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
    if (parent) parent.appendChild(node);
    return node;
  }

  // Where each opening of a piece ends: the middle of that side of the cell.
  const EDGE = {
    top: [MID, 0],
    right: [CELL, MID],
    bottom: [MID, CELL],
    left: [0, MID],
  };

  // Every piece and tile gets the class 'slide' when it slides (blue),
  // 'swap' when it swaps (amber) and 'rotate' when it turns (green), so
  // style.css can colour its mark or outline. A tile's type can change while the player plays, so updateTile
  // sets these classes again on every update.
  function isSwap(piece) {
    return C.moveTypeOf(piece) === 'swap';
  }
  function isRotate(piece) {
    return C.moveTypeOf(piece) === 'rotate';
  }
  function isSlide(piece) {
    return C.moveTypeOf(piece) === 'slide';
  }
  // Colours by type (blue slide, amber swap, green rotate). style.css turns
  // these classes into colours:
  //   net-<type>  - lit by a valid connection of that type (or, on a
  //                 connection point, the point's own type)
  //   move-<type> - how a tile moves (its outline); none while it has no type
  // setType swaps one of these classes on a node: prefix 'net' or 'move',
  // type a type name or null (no class).
  function setType(node, prefix, type) {
    C.TYPES.forEach((t) => node.classList.toggle(prefix + '-' + t, t === type));
  }

  function pieceClass(piece, extra) {
    return 'piece' + (extra ? ' ' + extra : '') + (isSlide(piece) ? ' slide' : '') +
      (isSwap(piece) ? ' swap' : '') + (isRotate(piece) ? ' rotate' : '');
  }

  // The slide piece mark: four small blue dots in the corners, clear of the
  // traces. Round dots, so it can't be mistaken for the swap brackets or the
  // rotation arcs.
  function drawSlideMark(parent) {
    const g = el('g', { class: 'slide-mark' }, parent);
    const a = 18; // how far each dot sits in from the cell edge
    [[a, a], [CELL - a, a], [a, CELL - a], [CELL - a, CELL - a]].forEach(([x, y]) => {
      el('circle', { cx: x, cy: y, r: 4 }, g);
    });
  }

  // The rotation piece mark: four small green quarter-circle arcs in the
  // corners, all curving the same way round (clockwise), clear of the traces.
  // Curved, so it can't be mistaken for the swap mark's straight brackets.
  function drawRotateMark(parent) {
    const g = el('g', { class: 'rotate-mark' }, parent);
    const r = 13; // the radius of each arc
    const a = 14; // how far each arc's corner sits in from the cell edge
    // Each corner: its point, then the arc's start and end (from that point).
    [[a, a, 0, r, r, 0], [CELL - a, a, -r, 0, 0, r], [CELL - a, CELL - a, 0, -r, -r, 0], [a, CELL - a, r, 0, 0, -r]]
      .forEach(([x, y, x1, y1, x2, y2]) => {
        el('path', { d: 'M ' + (x + x1) + ' ' + (y + y1) + ' A ' + r + ' ' + r + ' 0 0 1 ' + (x + x2) + ' ' + (y + y2) }, g);
      });
  }

  // The swap piece mark: four small amber corner brackets just inside the
  // piece's edge, clear of its traces (which run through the middle of each side).
  function drawSwapMark(parent) {
    const g = el('g', { class: 'swap-mark' }, parent);
    const a = 14; // how far each bracket sits in from the cell edge
    const len = 12; // the length of each arm
    [[a, a, 1, 1], [CELL - a, a, -1, 1], [a, CELL - a, 1, -1], [CELL - a, CELL - a, -1, -1]].forEach(([x, y, sx, sy]) => {
      el('path', { d: `M ${x} ${y + sy * len} L ${x} ${y} L ${x + sx * len} ${y}` }, g);
    });
  }

  // A piece's body sits in several groups, so the animations never fight over
  // the same transform:
  //   outer        - puts the piece in its cell (a CSS transform, set by place())
  //   'piece-body' - holds the glow, the bloom and the flicker
  //   'piece-pop'  - the small pop when it lights up and the settle of a solve
  //   'piece-fx'   - landing, squash, nudge and shake (see the effects below)
  //   'piece-turn' - the turn animation spins it
  function drawPiece(piece, layer) {
    const outer = el('g', { class: pieceClass(piece), 'data-id': piece.id }, layer);
    const inner = el('g', { class: 'piece-body' }, outer);
    const pop = el('g', { class: 'piece-pop' }, inner);
    const fx = el('g', { class: 'piece-fx' }, pop);
    const turn = el('g', { class: 'piece-turn' }, fx);
    el('rect', { class: 'piece-base', x: 6, y: 6, width: CELL - 12, height: CELL - 12, rx: 10 }, turn);
    const traces = el('g', { class: 'traces' }, turn);
    drawTraces(piece.shape, traces);
    el('circle', { class: 'node', cx: MID, cy: MID, r: 9 }, turn);
    if (isSlide(piece)) drawSlideMark(turn);
    if (isSwap(piece)) drawSwapMark(turn);
    if (isRotate(piece)) drawRotateMark(turn);
    return { outer, inner, fx, turn, traces, shape: piece.shape, fxState: newFxState() };
  }

  // What the effects group of a piece is doing right now (see applyFx).
  //   x, y    - how far it is from its cell, in board units
  //   sx, sy  - squash and stretch (1 = normal)
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function newFxState() {
    return { x: 0, y: 0, sx: 1, sy: 1 };
  }

  // Puts the effects state on the piece: scaling happens around the middle of
  // the cell.
  function applyFx(node) {
    const s = node.fxState;
    const atRest = s.x === 0 && s.y === 0 && s.sx === 1 && s.sy === 1;
    node.fx.setAttribute('transform', atRest ? '' :
      `translate(${s.x} ${s.y}) translate(${MID} ${MID}) scale(${s.sx} ${s.sy}) translate(${-MID} ${-MID})`);
  }

  // Runs an effect on a piece for `ms` milliseconds: frame(t) changes node.fxState
  // (t goes 0..1) and the piece is redrawn each frame. Starting a new effect
  // on the same piece ends the one before it.
  function tweenFx(node, ms, frame) {
    const id = (node.fxId = (node.fxId || 0) + 1);
    return C.animate(ms, (t) => {
      if (node.fxId !== id) return;
      frame(t);
      applyFx(node);
    });
  }

  // A piece's traces, one from the centre to each side it opens to. Redrawn
  // when a rotation piece turns.
  function drawTraces(shape, parent) {
    parent.innerHTML = '';
    C.SHAPES[shape].forEach((side) => {
      const [x, y] = EDGE[side];
      el('line', { class: 'trace', x1: MID, y1: MID, x2: x, y2: y }, parent);
      // A faint band that slowly travels along the trace while it is lit (style.css).
      // Each one starts at a different moment so they don't pulse in step.
      const shimmer = el('line', { class: 'shimmer', x1: MID, y1: MID, x2: x, y2: y }, parent);
      shimmer.style.animationDelay = -(Math.random() * 2.6) + 's';
    });
  }

  // The square inside a tile where its miniature is drawn (inside the frame line).
  const TILE_FRAME = { x: 14, y: 14, w: CELL - 28, h: CELL - 28 };

  // A tile (a whole sub-puzzle) gets a base, a miniature of its sub-puzzle and
  // an empty layer for its wiring. The miniature and the wiring are redrawn on
  // every update because they change as the sub-puzzle changes.
  function drawTile(piece, layer) {
    const outer = el('g', { class: pieceClass(piece, 'tile'), 'data-id': piece.id }, layer);
    const inner = el('g', { class: 'piece-body' }, outer);
    const pop = el('g', { class: 'piece-pop' }, inner);
    const fx = el('g', { class: 'piece-fx' }, pop);
    const turn = el('g', { class: 'piece-turn' }, fx);
    el('rect', { class: 'tile-base', x: 5, y: 5, width: CELL - 10, height: CELL - 10, rx: 12 }, turn);
    el('rect', { class: 'tile-frame', x: TILE_FRAME.x, y: TILE_FRAME.y, width: TILE_FRAME.w, height: TILE_FRAME.h, rx: 6 }, turn);
    const mini = drawMini(piece.puzzle, turn);
    // Every active point of the sub-puzzle, as a short stub at the tile's edge,
    // outside the miniature: the sides this tile could open to. The openings
    // it has right now are drawn on top in the lit wire's colour. Redrawn on
    // every update, since turning a tile moves its points.
    const points = el('g', { class: 'tile-point-stubs' }, turn);
    const mark = el('text', { class: 'tile-mark', x: MID, y: MID + 2 }, inner); // the "?" never turns
    mark.textContent = '?';
    const wires = el('g', { class: 'tile-wires' }, turn);
    return { outer, inner, fx, turn, wires, mini, points, fxState: newFxState() };
  }

  // The miniature: the sub-puzzle's grid shrunk to fit inside the tile frame.
  // It is drawn in the sub-puzzle's own units (one cell = CELL) inside a
  // scaled group, and redrawn on every update by drawMiniContent.
  function drawMini(puzzle, parent) {
    const span = puzzle.size * CELL;
    const fit = C.fitInto({ x: 0, y: 0, w: span, h: span }, TILE_FRAME);
    const g = el('g', { class: 'tile-mini', transform: `translate(${fit.dx} ${fit.dy}) scale(${fit.scale})` }, parent);
    return el('g', { class: 'mini-content' }, g);
  }

  // How many layers deep a miniature shows tiles as tiles. A tile in layer 3
  // shows its overview's tiles (depth 1), each with its own tiny miniature
  // (depth 2). Deeper than that is too small to see.
  const MINI_DEPTH = 2;

  // Redraws a miniature. Only the important parts are drawn, so it stays
  // readable when small: blocked cells, and every piece's wires with the
  // valid connections lit. A puzzle that holds tiles (an overview) also gets
  // faint cell outlines, and each of its tiles is drawn as a small tile with
  // a miniature of its own, so you can tell an overview from a sub-puzzle.
  //   depth - 1 for a tile's own miniature, 2 for a miniature inside that one
  function drawMiniContent(puzzle, parent, depth) {
    parent.innerHTML = '';
    parent.setAttribute('class', 'mini-content mini-depth-' + depth);
    const holdsTiles = puzzle.pieces.some((p) => p.puzzle);
    for (let row = 0; row < puzzle.size; row++) {
      for (let col = 0; col < puzzle.size; col++) {
        if (C.isBlocked(puzzle, row, col)) {
          el('rect', { class: 'mini-blocked', x: col * CELL + 8, y: row * CELL + 8, width: CELL - 16, height: CELL - 16, rx: 10 }, parent);
        } else if (holdsTiles) {
          el('rect', { class: 'mini-cell', x: col * CELL + 4, y: row * CELL + 4, width: CELL - 8, height: CELL - 8, rx: 8 }, parent);
        }
      }
    }

    const live = C.getConnections(puzzle).liveWires; // "pieceId:group" -> type
    puzzle.pieces.forEach((piece) => {
      const g = el('g', { transform: `translate(${piece.col * CELL} ${piece.row * CELL})` }, parent);
      const asTile = piece.puzzle && depth < MINI_DEPTH;
      if (asTile) drawMiniTile(piece, g, depth);
      // Every wire group, tile or plain piece, is a line from the middle of the
      // cell to each side it opens to, so a lit connection runs on as one
      // continuous line through the whole miniature, like in layer 1.
      C.wiringOf(piece).forEach((sides, group) => {
        const type = live.get(piece.id + ':' + group); // undefined when not lit
        sides.forEach((side) => {
          const [x, y] = EDGE[side];
          el('line', { class: type ? 'mini-trace lit net-' + type : 'mini-trace', x1: MID, y1: MID, x2: x, y2: y }, g);
        });
      });
    });
  }

  // A tile inside a miniature: a base in its state's colour and, once it has
  // been visited, its own miniature one layer deeper.
  function drawMiniTile(tile, parent, depth) {
    const state = C.tileState(tile);
    const type = C.moveTypeOf(tile);
    el('rect', { class: 'mini-tile ' + state + (type ? ' move-' + type : '') + (isSlide(tile) ? ' slide' : '') + (isSwap(tile) ? ' swap' : '') + (isRotate(tile) ? ' rotate' : ''), x: 6, y: 6, width: CELL - 12, height: CELL - 12, rx: 12 }, parent);
    if (state === 'unvisited') return;
    const inner = drawMini(tile.puzzle, parent);
    inner.parentNode.classList.add('mini-inner'); // dimmed: the wire on top is what counts
    drawMiniContent(tile.puzzle, inner, depth + 1);
  }

  // Short stubs on a tile's edge, one per side, ending just outside the
  // miniature (which shows how the sides connect inside). Used for every side
  // the tile could open to ('tile-points'); the openings it has right now are
  // drawn on top as full wires (drawWire).
  const STUB = TILE_FRAME.x - 3; // how far a stub reaches into the tile
  function drawStubs(sides, parent, className) {
    const g = el('g', { class: className || 'wire' }, parent);
    sides.forEach((side) => {
      const [x, y] = EDGE[side];
      const ix = x === 0 ? STUB : x === CELL ? CELL - STUB : x; // the inner end of the stub
      const iy = y === 0 ? STUB : y === CELL ? CELL - STUB : y;
      el('line', { class: 'trace', x1: x, y1: y, x2: ix, y2: iy }, g);
    });
    return g;
  }

  // A tile's wire group drawn like a layer 1 piece: a line from the middle of
  // the cell to each side it opens to, with a dot in the middle. It sits on top
  // of the tile's miniature, and runs on into the next piece or tile, so a
  // lit connection is one continuous glowing wire on every layer.
  function drawWire(sides, parent) {
    const g = el('g', { class: 'wire' }, parent);
    sides.forEach((side) => {
      const [x, y] = EDGE[side];
      el('line', { class: 'trace', x1: MID, y1: MID, x2: x, y2: y }, g);
    });
    el('circle', { class: 'node', cx: MID, cy: MID, r: 9 }, g);
    return g;
  }

  function drawPoint(side, type, size, layer) {
    const mid = (size * CELL) / 2;
    const far = size * CELL;
    const pad = { long: 30, short: 18, gap: 18 };
    const shapes = {
      top: { x: mid - pad.long / 2, y: -pad.gap - pad.short, w: pad.long, h: pad.short, line: [mid, -pad.gap, mid, 0] },
      bottom: { x: mid - pad.long / 2, y: far + pad.gap, w: pad.long, h: pad.short, line: [mid, far + pad.gap, mid, far] },
      left: { x: -pad.gap - pad.short, y: mid - pad.long / 2, w: pad.short, h: pad.long, line: [-pad.gap, mid, 0, mid] },
      right: { x: far + pad.gap, y: mid - pad.long / 2, w: pad.short, h: pad.long, line: [far + pad.gap, mid, far, mid] },
    };
    const s = shapes[side];
    const g = el('g', { class: 'point net-' + type, 'data-side': side }, layer);
    el('line', { class: 'point-lead', x1: s.line[0], y1: s.line[1], x2: s.line[2], y2: s.line[3] }, g);
    el('rect', { class: 'point-pad', x: s.x, y: s.y, width: s.w, height: s.h, rx: 4 }, g);
    g.center = [s.x + s.w / 2, s.y + s.h / 2]; // where its ring is drawn
    return g;
  }

  // ---------------------------------------------------------------------------
  // Layer indicator (below the board)
  // ---------------------------------------------------------------------------

  // Draws one square per layer, nested inside each other like the layers of
  // the game: the smallest is layer 1, the biggest the highest layer seen so
  // far. The layer the player is in is lit.
  // It never redraws from scratch: squares stay where they are, the lit one
  // changes (style.css fades the colour), and a newly revealed layer's square
  // is added around the others (and fades in). The indicator only takes the
  // room the squares shown need, so it doesn't hint at layers still hidden.
  //   current - the layer on screen
  //   shown   - how many squares to draw (see C.shownLayers)
  C.drawLayers = function (svg, label, current, shown) {
    const STEP = 7; // gap between two squares, in px
    const sideOf = (layer) => 8 + 2 * STEP * (layer - 1);
    const box = sideOf(shown) + 6; // the biggest square, plus room for its glow
    svg.setAttribute('viewBox', `${-box / 2} ${-box / 2} ${box} ${box}`);
    svg.setAttribute('width', box);
    svg.setAttribute('height', box);
    for (let layer = 1; layer <= shown; layer++) {
      let ring = svg.querySelector('[data-layer="' + layer + '"]');
      if (!ring) {
        const side = sideOf(layer);
        ring = el('rect', { class: 'layer-ring', 'data-layer': layer, x: -side / 2, y: -side / 2, width: side, height: side, rx: 2 }, svg);
      }
      ring.classList.toggle('current', layer === current);
    }
    const text = 'Layer ' + current;
    if (label.textContent !== text) {
      label.textContent = text;
      C.replay(label, 'slide-in');
    }
  };

  // Restarts a CSS animation class on an element (used for the quick slide-in
  // when the name or the layer text changes).
  C.replay = function (node, className) {
    node.classList.remove(className);
    void node.getBoundingClientRect(); // makes the browser notice the class was removed
    node.classList.add(className);
  };

  // ---------------------------------------------------------------------------
  // Camera
  // ---------------------------------------------------------------------------

  // The box that shows a whole puzzle, margin and connection points included.
  C.boxOf = function (puzzle) {
    const span = puzzle.size * CELL + 2 * MARGIN;
    return { x: -MARGIN, y: -MARGIN, w: span, h: span };
  };

  // The box of the cell a piece (or tile) sits in.
  C.cellBox = function (piece) {
    return { x: piece.col * CELL, y: piece.row * CELL, w: CELL, h: CELL };
  };

  // Points the camera at a box.
  C.setCamera = function (svg, box) {
    svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
  };

  // Runs onFrame(t) every frame with t going from 0 to 1 over `ms`
  // milliseconds, then resolves. With reduced motion it jumps to the end.
  C.animate = function (ms, onFrame) {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || ms <= 0) {
      onFrame(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      function frame(now) {
        const t = Math.min(1, (now - start) / ms);
        onFrame(t);
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  };

  // ---------------------------------------------------------------------------
  // Views
  // ---------------------------------------------------------------------------

  // Builds a puzzle's board once, in a new layer at the end of the SVG, and
  // returns a view with update() and the effects. `view.root` is the layer's
  // group: it can be moved, scaled and faded while zooming.
  //   options - optional, for a view built as the camera comes back to a puzzle:
  //     before  - view.snapshot() from when the player left it: what lit up or
  //               went dark since then ripples or drains
  //     cueTile - the tile the player just came out of: if its shape changed,
  //               it plays the tile cue (see tileCue)
  C.createView = function (svg, puzzle, options) {
    const span = puzzle.size * CELL;
    const root = el('g', { class: 'layer' }, svg);

    el('rect', { class: 'board', x: -4, y: -4, width: span + 8, height: span + 8, rx: 10 }, root);

    const cellLayer = el('g', { class: 'cells' }, root);
    for (let row = 0; row < puzzle.size; row++) {
      for (let col = 0; col < puzzle.size; col++) {
        const blocked = C.isBlocked(puzzle, row, col);
        el('rect', {
          class: blocked ? 'cell blocked' : 'cell',
          x: col * CELL + 2, y: row * CELL + 2, width: CELL - 4, height: CELL - 4, rx: 8,
        }, cellLayer);
      }
    }

    const pointLayer = el('g', { class: 'points' }, root);
    const pointNodes = new Map();
    puzzle.points.forEach((side) => pointNodes.set(side, drawPoint(side, puzzle.pointTypes[side], puzzle.size, pointLayer)));

    const pieceLayer = el('g', { class: 'pieces' }, root);
    const nodes = new Map();
    puzzle.pieces.forEach((piece) => {
      nodes.set(piece.id, piece.puzzle ? drawTile(piece, pieceLayer) : drawPiece(piece, pieceLayer));
    });

    // Rings and flashes (turns, swaps, pads) are drawn above the pieces.
    const ringLayer = el('g', { class: 'ring-layer' }, root);

    // The swap line sits on top of everything, and only shows while dragging.
    const swapLayer = el('g', { class: 'swap-line-layer' }, root);
    const swapLine = el('line', { class: 'swap-line' }, swapLayer);
    const swapEnd = el('circle', { class: 'swap-end', r: 6 }, swapLayer);
    swapLayer.style.display = 'none';
    let swapTarget = null; // the piece or tile lit up as the target right now

    function place(piece) {
      nodes.get(piece.id).outer.style.transform = `translate(${piece.col * CELL}px, ${piece.row * CELL}px)`;
    }

    // Put every piece in its cell straight away, so a new layer never shows
    // its pieces sliding in from the top left corner.
    puzzle.pieces.forEach(place);

    // Redraws a tile's state and wiring. `live` maps "pieceId:group" to the
    // type of the valid connection on this layer that the wire group is part of.
    // `delays` holds the power-up ripple delays (see update below).
    function updateTile(tile, live, delays) {
      setType(nodes.get(tile.id).outer, 'move', C.moveTypeOf(tile));
      nodes.get(tile.id).outer.classList.toggle('rotate', isRotate(tile));
      nodes.get(tile.id).outer.classList.toggle('slide', isSlide(tile));
      const pointStubs = nodes.get(tile.id).points;
      pointStubs.innerHTML = '';
      drawStubs(tile.puzzle.points, pointStubs, 'tile-points');
      const node = nodes.get(tile.id);
      const state = C.tileState(tile);
      node.outer.classList.toggle('unvisited', state === 'unvisited');
      node.outer.classList.toggle('unpowered', state === 'unpowered');
      node.outer.classList.toggle('lit', state === 'powered');
      node.outer.classList.toggle('swap', isSwap(tile));
      // Unvisited tiles keep their "?" and show no miniature (see style.css).
      if (state !== 'unvisited') drawMiniContent(tile.puzzle, node.mini, 1);
      node.wires.innerHTML = '';
      C.wiringOf(tile).forEach((sides, group) => {
        const wire = drawWire(sides, node.wires);
        const type = live.get(tile.id + ':' + group);
        setType(wire, 'net', type);
        const delay = delays.get('w:' + tile.id + ':' + group);
        if (type && delay !== undefined) {
          wire.classList.remove('powered');
          later(delay, () => wire.classList.add('powered'));
        } else {
          wire.classList.toggle('powered', !!type);
        }
      });
    }

    // ---- Effects that run on timers (the ripple, the drain and the tile cue) ----
    let pending = []; // timers that have not fired yet
    function later(ms, fn) {
      pending.push(setTimeout(fn, ms));
    }
    // A new update ends the effects of the one before: the screen then shows
    // the true state straight away, never a ripple that is out of date.
    function cancelPending() {
      pending.forEach(clearTimeout);
      pending = [];
      root.querySelectorAll('.draining').forEach((n) => n.classList.remove('draining'));
    }
    // Adds a class for `ms` milliseconds (it triggers a CSS animation).
    function flash(node, className, ms) {
      node.classList.add(className);
      setTimeout(() => node.classList.remove(className), ms);
    }

    // What lit the last time update() ran: "w:pieceId:group" for wire groups and
    // "p:side" for pads. null until the first update, which never ripples (a
    // new view shows what is already lit), unless it was given `before`.
    let lastLive = options && options.before ? options.before.live : null;
    let cueTile = options && options.cueTile ? options.cueTile : null; // see tileCue
    const beforeSigns = options && options.before ? options.before.signs : null;
    const byId = new Map(puzzle.pieces.map((p) => [String(p.id), p]));

    // A short text that changes when a tile's wiring or type changes.
    function signOf(tile) {
      return JSON.stringify(C.wiringOf(tile)) + '|' + C.tileType(tile);
    }

    // After the camera has come back to this overview: the tile that was just
    // solved or re-wired pulses its outline, sparks at each opening it has
    // now, and snaps the lit wire in its miniature. `muted` plays a quieter
    // version, when the new shape broke a connection (the drain says that).
    function tileCue(tile, muted) {
      const node = nodes.get(tile.id);
      flash(node.outer, 'cue', 600);
      if (muted) {
        flash(node.outer, 'muted', 600);
        return;
      }
      flash(node.outer, 'snap', 520);
      const type = C.moveTypeOf(tile) || 'slide';
      C.openingsOf(tile).forEach((side, i) => {
        const [x, y] = EDGE[side];
        later(120 + i * 90, () => view.ring(tile.col * CELL + x, tile.row * CELL + y, type, { from: 3, to: 20, ms: 380 }));
      });
    }

    const api = {
      root,
      // How long the power-up ripple of the last update() takes (0 when
      // nothing lit up): the game waits that long before an auto-return.
      rippleMs: 0,

      // A record of what is lit now, so a view built later for this puzzle can
      // tell what changed while the player was away (see createView's options).
      snapshot() {
        const signs = new Map();
        puzzle.pieces.forEach((p) => { if (p.puzzle) signs.set(p.id, signOf(p)); });
        return { live: lastLive || new Set(), signs };
      },

      // Redraws piece positions, tile shapes and powered networks.
      // Returns the current connections.
      //   hint - optional: { breaks: [{ row, col }] }, the cells a move just
      //          left, so a connection that broke drains away from there
      update(hint) {
        const calm = reducedMotion();
        const connections = C.getConnections(puzzle);
        const live = connections.liveWires; // "pieceId:group" -> type

        const nowLive = new Set();
        live.forEach((type, key) => nowLive.add('w:' + key));
        connections.joinedPoints.forEach((side) => nowLive.add('p:' + side));
        const before = lastLive || nowLive;
        const cue = !!(cueTile && beforeSigns && lastLive && beforeSigns.get(cueTile.id) !== signOf(cueTile));
        cancelPending();

        // Power-up ripple: every part that has just lit up waits for its turn,
        // by how far it is from the first point. A route of any length takes
        // at most RIPPLE_MAX_MS. After a tile cue the ripple starts later.
        const delays = new Map(); // "w:..." or "p:..." -> ms
        let rippleEnd = 0;
        const base = cue ? CUE_DELAY_MS : 0;
        if (!calm) {
          connections.valid.forEach((network) => {
            const steps = C.rippleSteps(puzzle, network);
            const stepMs = Math.min(RIPPLE_STEP_MS, RIPPLE_MAX_MS / Math.max(1, steps.last));
            const add = (key, step) => {
              if (before.has(key)) return; // it was lit already
              delays.set(key, base + step * stepMs);
              rippleEnd = Math.max(rippleEnd, base + step * stepMs);
            };
            steps.wires.forEach((step, k) => add('w:' + k, step));
            steps.points.forEach((step, side) => add('p:' + side, step));
          });
        }
        api.rippleMs = delays.size ? rippleEnd + RIPPLE_SETTLE_MS : 0;

        // Drain: parts that were lit and are not any more keep their light
        // for a moment, flicker, and go out, the nearer to the break the
        // sooner. (A new update ends this too and shows the true state.)
        const drains = new Map(); // "w:..." or "p:..." -> ms
        if (!calm) {
          before.forEach((key) => {
            if (nowLive.has(key)) return;
            let delay = DRAIN_MAX_MS;
            if (key.startsWith('w:') && hint && hint.breaks) {
              const piece = byId.get(key.slice(2, key.lastIndexOf(':')));
              if (piece) {
                const far = Math.min(...hint.breaks.map((b) => Math.abs(b.row - piece.row) + Math.abs(b.col - piece.col)));
                delay = Math.min(DRAIN_MAX_MS, far * DRAIN_STEP_MS);
              }
            }
            drains.set(key, delay);
          });
        }
        const goOut = (node, delay, done) => {
          later(delay, () => node.classList.add('draining'));
          later(delay + DRAIN_FLICKER_MS, () => { node.classList.remove('draining'); done(); });
        };

        puzzle.pieces.forEach((piece) => {
          place(piece);
          const outer = nodes.get(piece.id).outer;
          // 'active' pieces can be acted on right now (they get a hover and a
          // grab cursor); unvisited and unpowered tiles can only be entered.
          outer.classList.toggle('active', C.isMovable(piece));
          if (!piece.puzzle) setType(outer, 'move', piece.type);

          // Which of this piece's wire groups are lit, and how they ripple or drain.
          const groups = piece.puzzle ? C.wiringOf(piece).length : 1;
          const keys = [];
          for (let g = 0; g < groups; g++) keys.push('w:' + piece.id + ':' + g);
          const types = keys.map((k) => live.get(k.slice(2))).filter(Boolean);
          const litDelays = keys.filter((k) => delays.has(k)).map((k) => delays.get(k));
          const wasLit = keys.some((k) => before.has(k));
          const lostDelays = [...drains.entries()].filter(([k]) => k.startsWith('w:' + piece.id + ':')).map(([, d]) => d);

          if (types.length) {
            // A tile can carry two connections (one per wire group); its glow
            // takes the colour of the first one.
            setType(outer, 'net', types[0]);
            if (!wasLit && litDelays.length) {
              outer.classList.remove('powered');
              later(Math.min(...litDelays), () => { outer.classList.add('powered'); flash(outer, 'pop', 300); });
            } else {
              outer.classList.add('powered');
            }
          } else if (lostDelays.length) {
            goOut(outer, Math.min(...lostDelays), () => { outer.classList.remove('powered'); setType(outer, 'net', null); });
          } else {
            outer.classList.remove('powered');
            setType(outer, 'net', null);
          }

          if (piece.puzzle) {
            updateTile(piece, live, delays);
          } else {
            // A rotation piece that turned: redraw its traces.
            const node = nodes.get(piece.id);
            if (node.shape !== piece.shape) {
              drawTraces(piece.shape, node.traces);
              node.shape = piece.shape;
            }
          }
        });

        // The pads pop and send a ring when the ripple reaches them, and
        // flicker out like the wires when their connection breaks.
        pointNodes.forEach((g, side) => {
          const key = 'p:' + side;
          if (connections.joinedPoints.includes(side)) {
            if (delays.has(key)) {
              g.classList.remove('powered');
              later(delays.get(key), () => {
                g.classList.add('powered');
                flash(g, 'pop', 320);
                view.ring(g.center[0], g.center[1], puzzle.pointTypes[side], { from: 6, to: 30, ms: 380 });
              });
            } else {
              g.classList.add('powered');
            }
          } else if (drains.has(key)) {
            goOut(g, drains.get(key), () => g.classList.remove('powered'));
          } else {
            g.classList.remove('powered');
          }
        });

        root.classList.toggle('solved', connections.solved);
        lastLive = nowLive;
        if (cue) tileCue(cueTile, drains.size > 0);
        cueTile = null; // only the first update after the zoom
        return connections;
      },

      // The puzzle has just been solved (the game calls this as the ripple
      // ends): the lit wire blooms, the board edge flashes in the connection's
      // colour and the pieces seat with a tiny settle. `big` is for a reveal.
      solveMoment(big) {
        const first = C.getConnections(puzzle).valid[0];
        setType(root, 'net', first ? first.type : 'slide');
        flash(root, 'bloom', big ? 900 : 600);
        flash(root, 'edge-flash', big ? 900 : 600);
        puzzle.pieces.forEach((p) => {
          const outer = nodes.get(p.id).outer;
          if (outer.classList.contains('powered')) flash(outer, 'seat', 280);
        });
      },
      // Shows the amber swap line from the swapper's centre to (x, y), in board
      // units. When `target` (a legal piece or tile) is given, the line snaps
      // to its centre and the target lights up.
      showSwapLine(swapper, x, y, target) {
        if (target) {
          x = target.col * CELL + MID;
          y = target.row * CELL + MID;
        }
        swapLayer.style.display = '';
        swapLine.setAttribute('x1', swapper.col * CELL + MID);
        swapLine.setAttribute('y1', swapper.row * CELL + MID);
        swapLine.setAttribute('x2', x);
        swapLine.setAttribute('y2', y);
        swapEnd.setAttribute('cx', x);
        swapEnd.setAttribute('cy', y);
        swapLayer.classList.toggle('on-target', !!target);
        if (swapTarget !== target) {
          if (swapTarget) nodes.get(swapTarget.id).outer.classList.remove('swap-target');
          if (target) nodes.get(target.id).outer.classList.add('swap-target');
          swapTarget = target;
        }
        nodes.get(swapper.id).outer.classList.add('swap-source');
      },

      // Hides the swap line and the target light.
      hideSwapLine() {
        swapLayer.style.display = 'none';
        swapLayer.style.opacity = '';
        if (swapTarget) nodes.get(swapTarget.id).outer.classList.remove('swap-target');
        swapTarget = null;
        puzzle.pieces.forEach((p) => nodes.get(p.id).outer.classList.remove('swap-source'));
      },

      // The swap line was let go on a legal target: its start slides along it
      // to the target while the swap plays, so the line seems to pull the two
      // pieces along. Call it before swapping in the model.
      collapseSwapLine() {
        const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => +swapLine.getAttribute(k));
        C.animate(SWAP_MS, (t) => {
          const e = C.ease(t);
          swapLine.setAttribute('x1', x1 + (x2 - x1) * e);
          swapLine.setAttribute('y1', y1 + (y2 - y1) * e);
          swapLayer.style.opacity = 1 - 0.7 * e;
          if (t === 1) view.hideSwapLine();
        });
      },

      // The swap line was let go somewhere that isn't a legal target: its end
      // runs back to the swapper and it fades out (nothing is swapped).
      retractSwapLine() {
        const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => +swapLine.getAttribute(k));
        swapLayer.classList.remove('on-target');
        C.animate(RETRACT_MS, (t) => {
          const e = C.ease(t);
          swapLine.setAttribute('x2', x2 + (x1 - x2) * e);
          swapLine.setAttribute('y2', y2 + (y1 - y2) * e);
          swapEnd.setAttribute('cx', x2 + (x1 - x2) * e);
          swapEnd.setAttribute('cy', y2 + (y1 - y2) * e);
          swapLayer.style.opacity = 1 - e;
          if (t === 1) view.hideSwapLine();
        });
      },

      // Call just before swapping two pieces in the model; it returns a
      // function to call right after the swap and update(). The two pieces then
      // curve around each other (one above the straight line between the
      // cells, one below) so they never cross on top of each other, and each
      // flashes amber where it lands.
      swapAnimation(a, b) {
        const before = [a, b].map((p) => ({ x: p.col * CELL, y: p.row * CELL }));
        return () => {
          [a, b].forEach((piece, i) => {
            const node = nodes.get(piece.id);
            node.outer.classList.add('no-glide'); // the arc is drawn here, not by the CSS glide
            pieceLayer.appendChild(node.outer); // drawn last = drawn on top
            // Where the piece was, relative to the cell it now sits in.
            const dx = before[i].x - piece.col * CELL;
            const dy = before[i].y - piece.row * CELL;
            const length = Math.hypot(dx, dy) || 1;
            const side = i === 0 ? 1 : -1; // the two curve opposite ways
            const arc = Math.min(ARC_MAX, length * 0.22);
            const s = node.fxState;
            s.x = dx;
            s.y = dy;
            applyFx(node);
            tweenFx(node, SWAP_MS, (t) => {
              const e = C.ease(t);
              const bend = Math.sin(Math.PI * e) * arc * side;
              s.x = dx * (1 - e) + (-dy / length) * bend;
              s.y = dy * (1 - e) + (dx / length) * bend;
              if (t === 1) {
                node.outer.classList.remove('no-glide');
                view.ring(piece.col * CELL + MID, piece.row * CELL + MID, 'swap', { from: 24, to: 58, ms: 320 });
              }
            });
          });
        };
      },

      // Call right after turning a piece or tile and calling update(): the
      // piece is already drawn turned, so it starts a quarter turn back
      // (anticlockwise) and spins clockwise into place, a little past 90
      // degrees before it settles, with a green ring from the middle of the
      // cell. A turning tile also brightens its miniature, since its whole
      // inside turned too. It spins around the exact centre of its cell.
      turnAnimation(piece) {
        const node = nodes.get(piece.id);
        const cx = piece.col * CELL + MID;
        const cy = piece.row * CELL + MID;
        view.ring(cx, cy, 'rotate', { from: 14, to: 52, ms: 380 });
        if (piece.puzzle) {
          node.outer.classList.add('flash');
          setTimeout(() => node.outer.classList.remove('flash'), TURN_MS + 150);
        }
        C.animate(TURN_MS, (t) => {
          const angle = -90 * (1 - C.easeOutBack(t, 1.2));
          node.turn.setAttribute('transform', t < 1 ? 'rotate(' + angle + ' ' + MID + ' ' + MID + ')' : '');
        });
      },

      // A thin ring that grows from (x, y) and fades: the shared "something
      // happened here" flash (turns, swap landings, pads, reveals).
      //   type - 'slide', 'swap' or 'rotate': the colour
      //   opts - { from, to, ms, width } radii in board units, the time and the
      //          line width at the start
      ring(x, y, type, opts) {
        const { from = 12, to = 50, ms = 350, width = 3 } = opts || {};
        const circle = el('circle', { class: 'ring net-' + type, cx: x, cy: y, r: from }, ringLayer);
        C.animate(ms, (t) => {
          const e = C.ease(t);
          circle.setAttribute('r', from + (to - from) * e);
          circle.style.opacity = 0.9 * (1 - t);
          circle.setAttribute('stroke-width', width * (1 - t) + 0.5);
          if (t === 1) circle.remove();
        });
      },

      // A slide that is blocked: the piece pushes a little way towards the
      // wall and springs back with a small wobble.
      //   dir - the direction it was pushed
      nudge(piece, dir) {
        const node = nodes.get(piece.id);
        const s = node.fxState;
        const d = C.DIRS[dir];
        tweenFx(node, NUDGE_MS, (t) => {
          // out fast, then back past the start and settle
          const push = t < 0.35 ? C.ease(t / 0.35) : 1 - C.easeOutBack((t - 0.35) / 0.65, 2.6);
          s.x = d.dc * NUDGE_PX * push;
          s.y = d.dr * NUDGE_PX * push;
        });
      },

      // Call just before moving a piece in the model; it returns a function to
      // call right after the move and update(). The piece then travels from
      // its old cell into the new one, a little past the middle before it
      // settles, stretched along the move while it travels and squashed as it
      // lands.
      //   dir - the direction it moved
      slideAnimation(piece, dir) {
        const node = nodes.get(piece.id);
        node.outer.classList.add('no-glide'); // this animation moves it, not the CSS glide
        const s = node.fxState;
        const d = C.DIRS[dir];
        return () => {
          // update() put the piece one cell on: start from the old cell.
          const x = -d.dc * CELL;
          const y = -d.dr * CELL;
          s.x = x;
          s.y = y;
          applyFx(node); // show the starting offset straight away
          tweenFx(node, LAND_MS, (t) => {
            const e = C.easeOutBack(t, 2.0);
            s.x = x * (1 - e);
            s.y = y * (1 - e);
            // Stretch while it travels, flatten as it lands, then settle.
            const along = t < 0.6 ? 1 + 0.07 * Math.sin((Math.PI * t) / 0.6) : 1 - 0.06 * Math.sin((Math.PI * (t - 0.6)) / 0.4);
            const across = 1 / along;
            s.sx = d.dc !== 0 ? along : across;
            s.sy = d.dr !== 0 ? along : across;
            if (t === 1) {
              s.sx = 1;
              s.sy = 1;
              node.outer.classList.remove('no-glide');
            }
          });
        };
      },

      // A tile that isn't powered can't be moved: it gives a quick locked
      // shake, side to side, which dies away.
      lockedShake(piece) {
        const node = nodes.get(piece.id);
        const s = node.fxState;
        tweenFx(node, SHAKE_MS, (t) => {
          s.x = 5 * Math.sin(t * Math.PI * 6) * (1 - t);
          s.y = 0;
        });
      },
    };
    const view = api;
    return api;
  };
})(window.Circuit);
