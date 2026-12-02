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
  const SWAP_MS = 300; // how long a swap animation takes (keep in step with .piece.swapping in style.css)
  const TURN_MS = 250; // how long a quarter turn takes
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

  // A piece's body sits in two groups: 'piece-body' (the bump nudge moves
  // it) and 'piece-turn' inside it (the turn animation spins it), so the two
  // animations never fight over the same transform.
  function drawPiece(piece, layer) {
    const outer = el('g', { class: pieceClass(piece), 'data-id': piece.id }, layer);
    const inner = el('g', { class: 'piece-body' }, outer);
    const turn = el('g', { class: 'piece-turn' }, inner);
    el('rect', { class: 'piece-base', x: 6, y: 6, width: CELL - 12, height: CELL - 12, rx: 10 }, turn);
    const traces = el('g', { class: 'traces' }, turn);
    drawTraces(piece.shape, traces);
    el('circle', { class: 'node', cx: MID, cy: MID, r: 9 }, turn);
    if (isSlide(piece)) drawSlideMark(turn);
    if (isSwap(piece)) drawSwapMark(turn);
    if (isRotate(piece)) drawRotateMark(turn);
    return { outer, inner, turn, traces, shape: piece.shape };
  }

  // A piece's traces, one from the centre to each side it opens to. Redrawn
  // when a rotation piece turns.
  function drawTraces(shape, parent) {
    parent.innerHTML = '';
    C.SHAPES[shape].forEach((side) => {
      const [x, y] = EDGE[side];
      el('line', { class: 'trace', x1: MID, y1: MID, x2: x, y2: y }, parent);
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
    const turn = el('g', { class: 'piece-turn' }, inner);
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
    return { outer, inner, turn, wires, mini, points };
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
      C.wiringOf(piece).forEach((sides, group) => {
        const type = live.get(piece.id + ':' + group); // undefined when not lit
        if (asTile) {
          // A small tile: short stubs at its edge, like a real tile.
          const stubs = drawStubs(sides, g, type ? 'mini-stubs lit net-' + type : 'mini-stubs');
          return;
        }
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
    drawMiniContent(tile.puzzle, inner, depth + 1);
  }

  // Short stubs on a tile's edge, one per side, ending just outside the
  // miniature (which shows how the sides connect inside). Used twice: for
  // every side the tile could open to ('tile-points'), and for each wire
  // group it opens to right now ('wire', drawn on top).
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
  // returns a view with update() / bump(). `view.root` is the layer's group:
  // it can be moved, scaled and faded while zooming.
  C.createView = function (svg, puzzle) {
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
    function updateTile(tile, live) {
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
        const wire = drawStubs(sides, node.wires);
        const type = live.get(tile.id + ':' + group);
        wire.classList.toggle('powered', !!type);
        setType(wire, 'net', type);
      });
    }

    return {
      root,
      // Redraws piece positions, tile shapes and powered networks.
      // Returns the current connections.
      update() {
        const connections = C.getConnections(puzzle);
        const live = connections.liveWires; // "pieceId:group" -> type

        puzzle.pieces.forEach((piece) => {
          place(piece);
          const outer = nodes.get(piece.id).outer;
          if (piece.puzzle) {
            // A tile can carry two connections (one per wire group); its glow
            // takes the colour of the first one.
            const types = C.wiringOf(piece).map((sides, group) => live.get(piece.id + ':' + group)).filter(Boolean);
            outer.classList.toggle('powered', types.length > 0);
            setType(outer, 'net', types[0] || null);
            updateTile(piece, live);
          } else {
            // A plain piece has one wire group: it glows in its connection's colour.
            const type = live.get(piece.id + ':0');
            outer.classList.toggle('powered', !!type);
            setType(outer, 'net', type);
            // A rotation piece that turned: redraw its traces.
            const node = nodes.get(piece.id);
            if (node.shape !== piece.shape) {
              drawTraces(piece.shape, node.traces);
              node.shape = piece.shape;
            }
          }
        });
        pointNodes.forEach((g, side) => {
          g.classList.toggle('powered', connections.joinedPoints.includes(side));
        });
        root.classList.toggle('solved', connections.solved);
        return connections;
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
        if (swapTarget) nodes.get(swapTarget.id).outer.classList.remove('swap-target');
        swapTarget = null;
        puzzle.pieces.forEach((p) => nodes.get(p.id).outer.classList.remove('swap-source'));
      },

      // Call just before swapping two pieces in the model and calling update():
      // both glide into each other's cells, a little slower than a normal
      // move, drawn on top of the other pieces.
      swapAnimation(a, b) {
        [a, b].forEach((piece) => {
          const outer = nodes.get(piece.id).outer;
          outer.classList.add('swapping');
          pieceLayer.appendChild(outer); // drawn last = drawn on top
          // Moving a node restarts its styles; make the browser note where it
          // is now, so the move to the new cell animates instead of jumping.
          void outer.getBoundingClientRect();
          setTimeout(() => outer.classList.remove('swapping'), SWAP_MS + 50);
        });
      },

      // A small nudge when a piece can't move that way.
      // Call right after turning a piece or tile and calling update(): the
      // piece is already drawn turned, so it starts a quarter turn back
      // (anticlockwise) and spins clockwise into place.
      // It spins around the exact centre of its cell (MID, MID).
      turnAnimation(piece) {
        const turn = nodes.get(piece.id).turn;
        C.animate(TURN_MS, (t) => {
          const angle = -90 * (1 - C.ease(t));
          turn.setAttribute('transform', t < 1 ? 'rotate(' + angle + ' ' + MID + ' ' + MID + ')' : '');
        });
      },
      bump(piece, dir) {
        const inner = nodes.get(piece.id).inner;
        inner.classList.remove('bump-up', 'bump-down', 'bump-left', 'bump-right');
        void inner.getBoundingClientRect(); // restart the animation
        inner.classList.add('bump-' + dir);
      },
    };
  };
})(window.Circuit);
