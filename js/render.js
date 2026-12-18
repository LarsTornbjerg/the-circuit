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
  const SNAP_MS = 220; // settling into a quarter turn after a turning drag
  const RETRACT_MS = 220; // the swap line running back after a miss
  const NUDGE_MS = 280; // a blocked piece pushing against the wall
  const NUDGE_PX = 9; // how far it pushes
  const LAND_MS = 260; // a piece landing in its new cell
  const SHAKE_MS = 300; // the locked shake of an unpowered tile
  const LOCK_DOT_GAP = 17; // distance between the rings of a colour lock
  const LOCK_DOT_DELAY_MS = 350; // a ring fills this long after the puzzle shows
  const LOCK_OPEN_MS = 600; // from the shackle starting to open to the padlock fading
  const LOCK_HINT_MS = 1100; // the pulse on tiles that could fill a ring
  const RIPPLE_STEP_MS = 55; // power-up ripple: time between two steps along the wire
  const RIPPLE_MAX_MS = 420; // ...but a route never takes longer than this in all
  const RIPPLE_SETTLE_MS = 200; // after the last part lights, before the ripple counts as done
  const DRAIN_STEP_MS = 45; // a broken connection drains: time per cell away from the break
  const DRAIN_MAX_MS = 320; // ...at most this long before it starts
  const DRAIN_FLICKER_MS = 320; // how long a flicker lasts before the light goes out
  const CUE_DELAY_MS = 420; // after a zoom out, the tile cue plays this long before the ripple starts
  const ARC_MAX = 22; // the most a swapping piece curves away from the straight line
  const BOX_OPEN_DELAY_MS = 300; // a linked box waits this long before it opens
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

  // The Flow look (milestone 20): set by js/main.js from the level (C.look is
  // 'flow-light' or null). It keeps today's board, cells, pieces and marks, in a
  // light palette with rounder shapes (style.css), and draws connection points
  // as round end nodes.
  const flow = () => !!C.look;
  // 'flow-juice' is the Flow look plus the feel pass (springier melt, a pop when pieces
  // join, a lit line that brightens along the connection, a lift on hover).
  const juice = () => C.look === 'flow-juice';

  // The state a tile is DRAWN in. The Flow look has no "?": a tile that was never
  // entered looks like one that has been (its miniature and connectors). Only the
  // look: the rules still use C.tileState.
  function drawnState(tile) {
    const state = C.tileState(tile);
    return flow() && state === 'unvisited' ? 'unpowered' : state;
  }

  // The body of a piece or tile in the Flow look: a rounded square that fills
  // its cell. Corners on a side in `melted` are square, so two pieces joined
  // by a valid connection melt together into one shape.
  const INSET = 3; // the hover outline is 6 wide and runs along the inside of the edge: its centre is 3 in
  const CORNER = 16; // the radius of a rounded corner
  const MELT_MS = 200; // how long corners take to square off or round again

  // The four corner radii [top left, top right, bottom right, bottom left] of a
  // body whose sides in `melted` are joined to a neighbour: those corners are 0.
  function radiiFor(melted) {
    const has = (...s) => (s.some((x) => melted.includes(x)) ? 0 : CORNER);
    return [has('top', 'left'), has('top', 'right'), has('bottom', 'right'), has('bottom', 'left')];
  }

  // How far a body stays inside its cell on a side that is not joined (the grid line is 2 wide, so
  // this is also the gap that shows the grid behind): a body stays this far inside
  // its cell on a side that is not joined, so it never covers a grid line. A joined side runs
  // on to the cell's edge (a hair past it), so two joined bodies leave no gap.
  const GRID_HALF = 5;

  // inset: draw the same shape this much further in (for the hover outline)
  //   melted: the sides joined to a neighbour or connector
  //   flush: the joined sides that face the board's outline (a connection point): the body
  //          stops at the cell's edge there, so it never covers the outline
  const BOARD_IN = 1; // the board's outline (5 wide, centred 1.5 outside the cells) reaches this far into the edge cells
  function bodyPath(radii, inset, melted, flush) {
    const g = inset || 0;
    const m = melted || [];
    const f = flush || [];
    const T = (m.includes('top') ? (f.includes('top') ? BOARD_IN : -1) : GRID_HALF) + g;
    const B = (m.includes('bottom') ? CELL + (f.includes('bottom') ? -BOARD_IN : 1) : CELL - GRID_HALF) - g;
    const L = (m.includes('left') ? (f.includes('left') ? BOARD_IN : -1) : GRID_HALF) + g;
    const R = (m.includes('right') ? CELL + (f.includes('right') ? -BOARD_IN : 1) : CELL - GRID_HALF) - g;
    const [tl, tr, br, bl] = radii.map((v) => Math.max(0, v - GRID_HALF - g));
    return `M ${L + tl} ${T} L ${R - tr} ${T} A ${tr} ${tr} 0 0 1 ${R} ${T + tr} L ${R} ${B - br} ` +
      `A ${br} ${br} 0 0 1 ${R - br} ${B} L ${L + bl} ${B} A ${bl} ${bl} 0 0 1 ${L} ${B - bl} L ${L} ${T + tl} ` +
      `A ${tl} ${tl} 0 0 1 ${L + tl} ${T} Z`;
  }

  // The outline of a layer 1 piece (Flow look): the same shape as bodyPath, drawn
  // as separate edges and corners, without the edges on joined (melted) sides, so
  // joined pieces share one outline. Its centre line runs RING/2 inside the cell.
  const RING = 3; // the outline's thickness (same as the board outline)
  const LINE_GAP = 6; // the gap between the outline and the line in the middle
  const LINE_W = 18; // sizes the outline's gap around an opening and a tile's connectors (lines are 10, style.css)
  // opens: the piece's open sides. The outline has a gap around each, where the line leaves.
  //   elbows: concave corners of a merged shape, e.g. 'bottom-left': where this piece is joined to the
  //           pieces on its left and below, the outline turns the corner inside this cell
  function ringPath(radii, melted, opens, flush, elbows) {
    const f = flush || [];
    const i = RING / 2 + GRID_HALF; // the outline's centre line is inside the body, which is inside the cell
    const a = i, b = CELL - i;
    const [tl, tr, br, bl] = radii.map((v) => Math.max(0, v - i));
    // an edge runs to the cell's edge where its corner is square (joined pieces meet there)
    // (never past the cell's edge on a side that faces the board's outline)
    const loX = (r) => (r > 0 ? a + r : f.includes('left') ? BOARD_IN : -1);
    const hiX = (r) => (r > 0 ? b - r : CELL + (f.includes('right') ? -BOARD_IN : 1));
    const loY = (r) => (r > 0 ? a + r : f.includes('top') ? BOARD_IN : -1);
    const hiY = (r) => (r > 0 ? b - r : CELL + (f.includes('bottom') ? -BOARD_IN : 1));
    const parts = [];
    const W = LINE_W / 2 + LINE_GAP; // half the gap in the outline around an opening
    // one straight edge from p to q (along one axis), with a gap in the middle if it is open
    const edge = (side, fixed, p, q, horizontal) => {
      if (melted.includes(side)) return;
      const pt = (v) => (horizontal ? `${v} ${fixed}` : `${fixed} ${v}`);
      const dir = q > p ? 1 : -1;
      if ((opens || []).includes(side)) {
        parts.push(`M ${pt(p)} L ${pt(MID - dir * W)}`, `M ${pt(MID + dir * W)} L ${pt(q)}`);
      } else {
        parts.push(`M ${pt(p)} L ${pt(q)}`);
      }
    };
    (elbows || []).forEach((corner) => {
      const [v, h] = corner.split('-');
      const r = 5; // the inside corner is rounded (the stubs of the neighbours' edges limit how big)
      const x = h === 'left' ? a : b;
      const y = v === 'top' ? a : b;
      // where it starts and ends: the cell edge of each joined side (never past it where that
      // side faces a connection point, so it stops at the board's outline)
      const sx = h === 'left' ? loX(0) : hiX(0);
      const sy = v === 'top' ? loY(0) : hiY(0);
      const dx = h === 'left' ? 1 : -1; // the horizontal part runs this way into the corner
      const dy = v === 'top' ? -1 : 1; // and the vertical part runs this way out of it
      // turning right (clockwise on screen) or left decides the arc's sweep flag
      const sweep = (dx === 1) === (dy === 1) ? 1 : 0;
      parts.push(`M ${sx} ${y} L ${x - dx * r} ${y} A ${r} ${r} 0 0 ${sweep} ${x} ${y + dy * r} L ${x} ${sy}`);
    });
    edge('top', a, loX(tl), hiX(tr), true);
    edge('right', b, loY(tr), hiY(br), false);
    edge('bottom', b, hiX(br), loX(bl), true);
    edge('left', a, hiY(bl), loY(tl), false);
    if (tr > 0) parts.push(`M ${b - tr} ${a} A ${tr} ${tr} 0 0 1 ${b} ${a + tr}`);
    if (br > 0) parts.push(`M ${b} ${b - br} A ${br} ${br} 0 0 1 ${b - br} ${b}`);
    if (bl > 0) parts.push(`M ${a + bl} ${b} A ${bl} ${bl} 0 0 1 ${a} ${b - bl}`);
    if (tl > 0) parts.push(`M ${a} ${a + tl} A ${tl} ${tl} 0 0 1 ${a + tl} ${a}`);
    return parts.join(' ');
  }

  // The open sides of a piece or tile node (where its line leaves)
  function opensFor(piece, node) {
    // a tile: every point, open or not (see updateTile), except while it shows a "?" (it must not give them away)
    if (piece.puzzle) return drawnState(piece) === 'unvisited' ? [] : piece.puzzle.points;
    return C.SHAPES[node.shape] || []; // (a closed box has no shape)
  }

  // A wire as ONE path (Flow look): a straight line, or one line that bends at
  // the middle of the cell, with no dot in the middle (style.css rounds the bend).
  // Any other number of sides: lines from the middle.
  //   at - optional: writes a point of the cell somewhere else (see realLine)
  function flowPath(sides, inset, at = (x, y) => `${x} ${y}`) {
    // inset: stop this far short of the cell edge (a piece's line stays inside it)
    // (a function: a different inset for each side)
    const p = sides.map((side) => {
      const d = (typeof inset === 'function' ? inset(side) : inset) || 0;
      return EDGE[side].map((v) => (v === 0 ? d : v === CELL ? CELL - d : v));
    });
    if (p.length === 2) return `M ${at(...p[0])} L ${at(MID, MID)} L ${at(...p[1])}`;
    return p.map(([x, y]) => `M ${at(MID, MID)} L ${at(x, y)}`).join(' ');
  }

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
  // type a type name or null (no class). 'goal' is the top layer's violet.
  function setType(node, prefix, type) {
    [...C.TYPES, 'goal'].forEach((t) => node.classList.toggle(prefix + '-' + t, t === type));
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
    const base = flow() ? el('path', { class: 'piece-base', d: bodyPath(radiiFor([])) }, turn)
      : el('rect', { class: 'piece-base', x: 6, y: 6, width: CELL - 12, height: CELL - 12, rx: 10 }, turn);
    const inset = juice() ? el('path', { class: 'flow-inset', d: bodyPath(radiiFor([]), INSET) }, turn) : null;
    // Flow look: the outline in the piece's colour (see ringPath)
    const ring = flow() ? el('path', { class: 'piece-ring', d: ringPath(radiiFor([]), [], C.SHAPES[piece.shape]) }, turn) : null;
    const traces = el('g', { class: 'traces' }, turn);
    drawTraces(piece.shape, traces, []);
    el('circle', { class: 'node', cx: MID, cy: MID, r: 9 }, turn);
    if (isSlide(piece)) drawSlideMark(turn);
    if (isSwap(piece)) drawSwapMark(turn);
    if (isRotate(piece)) drawRotateMark(turn);
    if (piece.box) drawBox(piece, outer, turn);
    return { outer, inner, fx, turn, base, inset, ring, traces, shape: piece.shape, fxState: newFxState() };
  }

  // A linked box (focus swap prototype): outlined in the colour of its puzzle,
  // with a lid that hides the inside. The lid is on while the box is closed, and
  // until the player has seen it open (view.openBoxes lifts it).
  function drawBox(piece, outer, parent) {
    outer.classList.add('box', 'move-' + piece.colour);
    outer.classList.toggle('lidded', !piece.shape || !piece.seenOpen);
    el('rect', { class: 'box-lid', x: 6.5, y: 6.5, width: CELL - 13, height: CELL - 13, rx: 11 }, parent);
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
  //   melted - Flow look: the sides joined to a neighbour or connector. The line
  //            runs on to the cell's edge there, and stops a gap short of the outline elsewhere.
  function drawTraces(shape, parent, melted) {
    parent.innerHTML = '';
    if (flow()) {
      const d = flowPath(C.SHAPES[shape] || [], (side) => ((melted || []).includes(side) ? -1.5 : GRID_HALF));
      el('path', { class: 'trace', d }, parent);
      el('path', { class: 'shimmer', d }, parent).style.animationDelay = -(Math.random() * 2.6) + 's';
      return;
    }
    (C.SHAPES[shape] || []).forEach((side) => {
      const [x, y] = EDGE[side];
      el('line', { class: 'trace', x1: MID, y1: MID, x2: x, y2: y }, parent);
      // A faint band that slowly travels along the trace while it is lit (style.css).
      // Each one starts at a different moment so they don't pulse in step.
      const shimmer = el('line', { class: 'shimmer', x1: MID, y1: MID, x2: x, y2: y }, parent);
      shimmer.style.animationDelay = -(Math.random() * 2.6) + 's';
    });
  }

  // How a piece or tile joins its neighbours in the Flow look (used by the board
  // and by the miniatures):
  //   melted - the sides joined to a neighbour's opening or to a connection point
  //   toEdge - the ones of those that face a connection point on the board's outline
  //   elbows - concave corners of the merged shape (see ringPath)
  //   turning - a piece the player is turning by hand: it stands on its own
  const OPPOSITE_SIDE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  const SIDE_DIR = { top: 'up', bottom: 'down', left: 'left', right: 'right' };
  function joinsOf(puzzle, piece, turning) {
    const mid = (puzzle.size - 1) / 2; // the row or column a connection point sits in front of
    const toEdge = [];
    const melted = C.openingsOf(piece).filter((side) => {
      if (piece === turning) return false;
      const d = C.DIRS[SIDE_DIR[side]];
      const row = piece.row + d.dr;
      const col = piece.col + d.dc;
      if (!C.inBounds(puzzle, row, col)) {
        // off the board: only a connection point can be there
        const centred = side === 'left' || side === 'right' ? piece.row === mid : piece.col === mid;
        const toPoint = centred && puzzle.points.includes(side);
        if (toPoint) toEdge.push(side);
        return toPoint;
      }
      const other = puzzle.cells[row][col];
      return other && other !== turning && C.openingsOf(other).includes(OPPOSITE_SIDE[side]);
    });
    // Concave corners: joined on a horizontal side (h) and on a vertical side (v), to a
    // piece or a connection point, the outlines on those sides don't meet without help.
    // That is so unless the piece diagonally between them is joined to BOTH (a closed
    // 2x2 loop has no inside corner).
    // If it is joined to only one (a U-turn), the two corners close the end of the slot.
    const elbows = [];
    ['top', 'bottom'].forEach((v) => ['left', 'right'].forEach((h) => {
      if (!melted.includes(v) || !melted.includes(h)) return;
      const dv = C.DIRS[SIDE_DIR[v]], dh = C.DIRS[SIDE_DIR[h]];
      const at = (r, c) => (C.inBounds(puzzle, r, c) ? puzzle.cells[r][c] : null);
      const nh = at(piece.row + dh.dr, piece.col + dh.dc);
      const nv = at(piece.row + dv.dr, piece.col + dv.dc);
      const d = at(piece.row + dv.dr + dh.dr, piece.col + dv.dc + dh.dc);
      const has = (p, side) => !!p && C.openingsOf(p).includes(side);
      const nhJoined = has(nh, v) && has(d, OPPOSITE_SIDE[v]);
      const nvJoined = has(nv, h) && has(d, OPPOSITE_SIDE[h]);
      if (!(nhJoined && nvJoined)) elbows.push(v + '-' + h);
    }));
    return { melted, toEdge, elbows };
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
    const base = flow() ? el('path', { class: 'tile-base', d: bodyPath(radiiFor([])) }, turn)
      : el('rect', { class: 'tile-base', x: 5, y: 5, width: CELL - 10, height: CELL - 10, rx: 12 }, turn);
    el('rect', { class: 'tile-frame', x: TILE_FRAME.x, y: TILE_FRAME.y, width: TILE_FRAME.w, height: TILE_FRAME.h, rx: 6 }, turn);
    const inset = juice() ? el('path', { class: 'flow-inset', d: bodyPath(radiiFor([]), INSET) }, turn) : null;
    // Flow look: a lit tile is drawn like a layer 1 piece: an outline in its colour (see ringPath)
    const ring = flow() ? el('path', { class: 'piece-ring', d: ringPath(radiiFor([]), [], []) }, turn) : null;
    const mini = drawMini(piece.puzzle, turn);
    // Every active point of the sub-puzzle, as a short stub at the tile's edge,
    // outside the miniature: the sides this tile could open to. The openings
    // it has right now are drawn on top in the lit wire's colour. Redrawn on
    // every update, since turning a tile moves its points.
    const points = el('g', { class: 'tile-point-stubs' }, turn);
    const mark = el('text', { class: 'tile-mark', x: MID, y: MID + 2 }, inner); // the "?" never turns
    mark.textContent = '?';
    const wires = el('g', { class: 'tile-wires' }, turn);
    // A padlock with the number of tiles that still have to be solved (see C.lockRemaining).
    // Only a tile that is locked right now gets one (drawing it on every tile and hiding it
    // afterwards made it flash during zooms). It fades away when the lock opens, and never turns.
    let lock = null;
    let lockCount = null;
    let dots = null;
    if (C.isLocked(piece)) {
      lock = el('g', { class: 'tile-lock' }, inner);
      // A colour lock (`unlock`) sits a little higher to make room for its rings below it.
      const body = piece.unlock ? el('g', { transform: 'translate(0 -6)' }, lock) : lock;
      el('path', { class: 'lock-shackle', d: 'M 41 44 V 37 a 9 9 0 0 1 18 0 V 44' }, body);
      el('rect', { class: 'lock-body', x: 34, y: 44, width: 32, height: 24, rx: 5 }, body);
      if (piece.unlock) {
        // One ring per colour still needed: hollow until a solved tile of that colour exists, then
        // filled (see the update below). `shownMet` is what was last drawn, so a ring that was
        // filled while the player was away still pops when the puzzle comes back on screen.
        const was = piece.shownMet || [];
        dots = piece.unlock.map((type, i) => {
          const x = MID + (i - (piece.unlock.length - 1) / 2) * LOCK_DOT_GAP;
          const dot = el('circle', { class: 'lock-dot net-' + type + (was[i] ? ' met' : ''), cx: x, cy: 73, r: 6 }, lock);
          return dot;
        });
      } else {
        lockCount = el('text', { class: 'lock-count', x: MID, y: 56 }, body);
      }
    }
    return { outer, inner, fx, turn, base, inset, ring, wires, mini, points, lock, lockCount, dots, fxState: newFxState() };
  }

  // Flow look: where a puzzle goes inside a tile whose cell starts at (x, y), as
  // C.fitInto's { scale, dx, dy }. The puzzle's board outline (centred 1.5 outside
  // its cells) lands exactly on the tile's outline (see ringPath), so zooming
  // between the two never changes size.
  function flowTileFit(puzzle, x, y) {
    const span = puzzle.size * CELL;
    const out = 1.5; // the board outline, outside its cells
    const inset = RING / 2 + GRID_HALF; // the tile's outline, inside its cell
    return C.fitInto(
      { x: -out, y: -out, w: span + 2 * out, h: span + 2 * out },
      { x: x + inset, y: y + inset, w: CELL - 2 * inset, h: CELL - 2 * inset },
    );
  }

  // The miniature: the sub-puzzle's grid shrunk to fit inside the tile frame.
  // It is drawn in the sub-puzzle's own units (one cell = CELL) inside a
  // scaled group, and redrawn on every update by drawMiniContent.
  //   ox, oy - optional: the cell's corner, when the miniature is drawn straight into a
  //            miniature (Flow look) instead of into a group placed on the cell
  function drawMini(puzzle, parent, ox = 0, oy = 0) {
    const span = puzzle.size * CELL;
    const fit = flow() ? flowTileFit(puzzle, 0, 0) : C.fitInto({ x: 0, y: 0, w: span, h: span }, TILE_FRAME);
    const g = el('g', { class: 'tile-mini', transform: `translate(${fit.dx + ox} ${fit.dy + oy}) scale(${fit.scale})` }, parent);
    return el('g', { class: 'mini-content' }, g);
  }

  // How many layers deep a miniature shows tiles as tiles. A tile in layer 3
  // shows its overview's tiles (depth 1), each with its own tiny miniature
  // (depth 2). Deeper than that is too small to see.
  const MINI_DEPTH = 2;

  // A blocked cell in a Flow miniature: the whole cell, rounded only where it is a
  // corner of the board.
  const MINI_CORNER = 30;
  function miniBlockedD(puzzle, row, col) {
    const last = puzzle.size - 1;
    const x = col * CELL, y = row * CELL, X = x + CELL, Y = y + CELL;
    const r = (isCorner) => (isCorner ? MINI_CORNER : 0);
    const tl = r(row === 0 && col === 0), tr = r(row === 0 && col === last);
    const br = r(row === last && col === last), bl = r(row === last && col === 0);
    return `M ${x + tl} ${y} L ${X - tr} ${y} Q ${X} ${y} ${X} ${y + tr} L ${X} ${Y - br} Q ${X} ${Y} ${X - br} ${Y} ` +
      `L ${x + bl} ${Y} Q ${x} ${Y} ${x} ${Y - bl} L ${x} ${y + tl} Q ${x} ${y} ${x + tl} ${y} Z`;
  }
  function miniBlocked(puzzle, row, col, parent) {
    el('path', { class: 'mini-blocked', d: miniBlockedD(puzzle, row, col) }, parent);
  }

  // true: Flow miniatures also draw the grid and the outlines of the pieces and tiles
  // inside. false: only blocked cells, lines and connectors.
  const MINI_OUTLINES = false;

  // Redraws a miniature.
  // Flow look: a faint copy of the real board: full blocked cells and every line,
  // plus the grid and the outlines (joined ones melted together) if MINI_OUTLINES.
  // A miniature inside a miniature keeps only blocked cells and lines.
  // Old art: blocked cells and wires; a puzzle that holds tiles also gets faint
  // cell outlines, and each tile is drawn as a small tile with its own miniature.
  //   depth - 1 for a tile's own miniature, 2 for a miniature inside that one
  function drawMiniContent(puzzle, parent, depth) {
    parent.innerHTML = '';
    parent.setAttribute('class', 'mini-content mini-depth-' + depth);
    const outlines = MINI_OUTLINES && flow() && depth === 1;
    if (flow() && !outlines) return drawMiniFlow(puzzle, parent, depth);
    const holdsTiles = puzzle.pieces.some((p) => p.puzzle);
    if (outlines) {
      for (let i = 1; i < puzzle.size; i++) {
        el('line', { class: 'mini-grid', x1: i * CELL, y1: 0, x2: i * CELL, y2: puzzle.size * CELL }, parent);
        el('line', { class: 'mini-grid', x1: 0, y1: i * CELL, x2: puzzle.size * CELL, y2: i * CELL }, parent);
      }
    }
    for (let row = 0; row < puzzle.size; row++) {
      for (let col = 0; col < puzzle.size; col++) {
        if (flow()) {
          if (C.isBlocked(puzzle, row, col)) miniBlocked(puzzle, row, col, parent);
        } else if (C.isBlocked(puzzle, row, col)) {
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
      const joins = flow() ? joinsOf(puzzle, piece) : null;
      if (outlines) {
        const opens = piece.puzzle ? piece.puzzle.points : C.SHAPES[piece.shape];
        el('path', { class: 'mini-ring', d: ringPath(radiiFor(joins.melted), joins.melted, opens, joins.toEdge, joins.elbows) }, g);
      }
      if (piece.box) el('rect', { class: 'mini-box move-' + piece.colour + (piece.shape ? '' : ' closed'), x: 14, y: 14, width: CELL - 28, height: CELL - 28, rx: 12 }, g);
      // Every wire group, tile or plain piece, is a line from the middle of the
      // cell to each side it opens to, so a lit connection runs on as one
      // continuous line through the whole miniature, like in layer 1.
      C.wiringOf(piece).forEach((sides, group) => {
        const type = live.get(piece.id + ':' + group); // undefined when not lit
        const cls = type ? 'mini-trace lit net-' + type : 'mini-trace';
        if (flow()) {
          // Flow look: one wire group is ONE path (a corner bends instead of two separate lines),
          // running to the cell's edge only where it is joined, as on the board
          // (joined lines meet exactly: they are see-through, so an overlap would show as a darker tick)
          el('path', { class: cls, d: flowPath(sides, (side) => (joins.melted.includes(side) ? 0 : GRID_HALF)) }, g);
          return;
        }
        sides.forEach((side) => {
          const [x, y] = EDGE[side];
          el('line', { class: cls, x1: MID, y1: MID, x2: x, y2: y }, g);
        });
      });
    });
  }

  // The Flow look's miniature, drawn with as few elements as it can: a layer 3 board has
  // hundreds of lines and connectors in its tiles' miniatures, and the browser paints every
  // element again on every frame of a zoom. So all the blocked cells are ONE path, all the
  // unused connectors ONE path, and all the lines of one kind (lit in a type's colour, or
  // not) ONE path; every cell's offset is written into the coordinates, with no group per
  // piece. Looks the same (the classes are the ones style.css already styles); the lines
  // of one kind are now one shape, so where two meet they no longer paint a darker tick.
  function drawMiniFlow(puzzle, parent, depth) {
    const blocked = [];
    const pads = [];
    const traces = new Map(); // class -> path pieces
    const tiles = []; // the tiles that show a miniature of their own
    for (let row = 0; row < puzzle.size; row++) {
      for (let col = 0; col < puzzle.size; col++) {
        if (C.isBlocked(puzzle, row, col)) blocked.push(miniBlockedD(puzzle, row, col));
      }
    }
    const live = C.getConnections(puzzle).liveWires; // "pieceId:group" -> type
    puzzle.pieces.forEach((piece) => {
      const ox = piece.col * CELL, oy = piece.row * CELL;
      const joins = joinsOf(puzzle, piece);
      if (piece.puzzle && depth < MINI_DEPTH) {
        if (depth === 1) pads.push(...tilePadRects(piece).map((r) => `M ${ox + r.x} ${oy + r.y} h ${r.w} v ${r.h} h ${-r.w} Z`));
        if (drawnState(piece) !== 'unvisited') tiles.push({ piece, ox, oy });
      }
      if (piece.box) el('rect', { class: 'mini-box move-' + piece.colour + (piece.shape ? '' : ' closed'), x: ox + 14, y: oy + 14, width: CELL - 28, height: CELL - 28, rx: 12 }, parent);
      // One wire group is one path (a corner bends), running to the cell's edge only where it is joined
      C.wiringOf(piece).forEach((sides, group) => {
        const type = live.get(piece.id + ':' + group); // undefined when not lit
        const cls = type ? 'mini-trace lit net-' + type : 'mini-trace';
        if (!traces.has(cls)) traces.set(cls, []);
        traces.get(cls).push(flowPath(sides, (side) => (joins.melted.includes(side) ? 0 : GRID_HALF), (x, y) => `${ox + x} ${oy + y}`));
      });
    });
    if (blocked.length) el('path', { class: 'mini-blocked', d: blocked.join(' ') }, parent);
    if (pads.length) el('path', { class: 'mini-pad', d: pads.join(' ') }, parent);
    // the miniatures of the tiles inside this one (a tile's own puzzle, one layer deeper)
    tiles.forEach(({ piece, ox, oy }) => {
      const inner = drawMini(piece.puzzle, parent, ox, oy);
      inner.parentNode.classList.add('mini-inner'); // dimmed: the wire on top is what counts
      drawMiniContent(piece.puzzle, inner, depth + 1);
    });
    traces.forEach((d, cls) => el('path', { class: cls, d: d.join(' ') }, parent));
  }

  // A short text that changes whenever drawMiniContent would draw something different for
  // this puzzle: where every piece sits and how it is wired, and for the tiles drawn as
  // tiles (down to MINI_DEPTH) their state, type and own contents. Wiring already follows
  // everything deeper, so a change anywhere inside shows up here. updateTile compares it
  // with the last one and redraws the miniature only when it changed.
  function miniKey(puzzle, depth) {
    return puzzle.pieces.map((piece) => {
      let key = piece.id + '@' + piece.row + ',' + piece.col + ':' + JSON.stringify(C.wiringOf(piece));
      if (piece.box) key += piece.colour;
      if (piece.puzzle && depth < MINI_DEPTH) {
        const state = drawnState(piece);
        key += '/' + state + '/' + C.moveTypeOf(piece);
        if (state !== 'unvisited') key += '{' + miniKey(piece.puzzle, depth + 1) + '}';
      }
      return key;
    }).join(';');
  }

  // A tile inside a miniature: a base in its state's colour and, once it has
  // been visited, its own miniature one layer deeper.
  function drawMiniTile(tile, parent, depth) {
    const state = drawnState(tile);
    const type = C.moveTypeOf(tile);
    if (flow()) {
      if (depth === 1) drawTilePads(tile, parent, () => 'mini-pad');
    } else {
      el('rect', { class: 'mini-tile ' + state + (type ? ' move-' + type : '') + (isSlide(tile) ? ' slide' : '') + (isSwap(tile) ? ' swap' : '') + (isRotate(tile) ? ' rotate' : ''), x: 6, y: 6, width: CELL - 12, height: CELL - 12, rx: 12 }, parent);
    }
    if (state === 'unvisited') return;
    const inner = drawMini(tile.puzzle, parent);
    inner.parentNode.classList.add('mini-inner'); // dimmed: the wire on top is what counts
    drawMiniContent(tile.puzzle, inner, depth + 1);
  }

  // Flow look: each point of a tile that is not open right now is a small
  // connector on the tile's outline. classOf(side) names each one's class.
  function drawTilePads(tile, parent, classOf) {
    tilePadRects(tile).forEach((r) => {
      el('rect', { class: classOf(r.side), x: r.x, y: r.y, width: r.w, height: r.h }, parent);
    });
  }

  // Where those connectors sit inside the tile's cell: [{ side, x, y, w, h }]
  function tilePadRects(tile) {
    const open = C.openingsOf(tile);
    return tile.puzzle.points.filter((side) => !open.includes(side)).map((side) => {
      const D = 8, W = LINE_W; // depth into the tile and width of the connector (as wide as the tile's line)
      const x = side === 'left' ? GRID_HALF : side === 'right' ? CELL - GRID_HALF - D : MID - W / 2;
      const y = side === 'top' ? GRID_HALF : side === 'bottom' ? CELL - GRID_HALF - D : MID - W / 2;
      const horizontal = side === 'top' || side === 'bottom';
      return { side, x, y, w: horizontal ? W : D, h: horizontal ? D : W };
    });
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
  // Flow look: a line ends at the cell's edge, and a hair past it where it is joined (no seam)
  function wireInset(melted) {
    return (side) => ((melted || []).includes(side) ? -1.5 : GRID_HALF);
  }

  // Flow look: a tile's line is the path really connected inside its puzzle,
  // shrunk into the tile (the same place as its miniature), instead of a plain
  // straight or corner. From the inner board's edge it runs on to the tile's own
  // edge, so it meets the neighbour.
  //   group - which of the tile's connections (the order of C.wiringOf)
  //   end   - side -> how far short of the cell's edge the line stops (wireInset)
  function realLine(tile, group, end) {
    const puzzle = tile.puzzle;
    const fit = flowTileFit(puzzle, 0, 0);
    const network = C.getConnections(puzzle).valid[group];
    const parts = network.wires.map(({ piece, sides }) => {
      const { melted } = joinsOf(puzzle, piece);
      return flowPath(sides, (side) => (melted.includes(side) ? -1.5 : GRID_HALF), (x, y) =>
        `${fit.dx + (piece.col * CELL + x) * fit.scale} ${fit.dy + (piece.row * CELL + y) * fit.scale}`);
    });
    const near = fit.dx + 0.3; // just inside the inner board's edges, so the two parts overlap
    const far = CELL - near;
    network.points.forEach((side) => {
      const d = end(side);
      if (side === 'left') parts.push(`M ${near} ${MID} L ${d} ${MID}`);
      if (side === 'right') parts.push(`M ${far} ${MID} L ${CELL - d} ${MID}`);
      if (side === 'top') parts.push(`M ${MID} ${near} L ${MID} ${d}`);
      if (side === 'bottom') parts.push(`M ${MID} ${far} L ${MID} ${CELL - d}`);
    });
    return parts.join(' ');
  }

  function drawWire(tile, group, sides, parent, melted) {
    const g = el('g', { class: 'wire' }, parent);
    g.group = group;
    if (flow()) {
      el('path', { class: 'trace', d: realLine(tile, group, wireInset(melted)) }, g);
    } else {
      sides.forEach((side) => {
        const [x, y] = EDGE[side];
        el('line', { class: 'trace', x1: MID, y1: MID, x2: x, y2: y }, g);
      });
    }
    el('circle', { class: 'node', cx: MID, cy: MID, r: 9 }, g);
    return g;
  }

  // ---- The board's outline (Flow look) ----
  // The outline's centre sits 1.5 outside the cells, with rounded corners of radius 17.5, and
  // it is cut away for GAP_HALF either side of each connector (half of the connector's
  // length, 24, plus the 8 of padding drawPoint leaves around it).
  const OUT_R = 17.5;
  const GAP_HALF = 20;

  // The outline as a path that is open at every side in `sides`: it starts at the middle of the
  // top, goes clockwise, and lifts the pen at each gap. With no gap at the top it closes.
  function outlinePath(span, sides) {
    const x0 = -1.5, y0 = -1.5, x1 = span + 1.5, y1 = span + 1.5, r = OUT_R, mid = span / 2;
    const gap = (side) => (sides.includes(side) ? GAP_HALF : 0);
    const arc = (x, y) => `A ${r} ${r} 0 0 1 ${x} ${y}`;
    const top = gap('top');
    // Each run is one unbroken stretch of the outline, written as "M x y L ...".
    const runs = [`M ${mid + top} ${y0} L ${x1 - r} ${y0} ${arc(x1, y0 + r)} L ${x1} ${mid - gap('right')}`];
    if (gap('right')) runs.push(`M ${x1} ${mid + GAP_HALF}`);
    runs[runs.length - 1] += ` L ${x1} ${y1 - r} ${arc(x1 - r, y1)} L ${mid + gap('bottom')} ${y1}`;
    if (gap('bottom')) runs.push(`M ${mid - GAP_HALF} ${y1}`);
    runs[runs.length - 1] += ` L ${x0 + r} ${y1} ${arc(x0, y1 - r)} L ${x0} ${mid + gap('left')}`;
    if (gap('left')) runs.push(`M ${x0} ${mid - GAP_HALF}`);
    runs[runs.length - 1] += ` L ${x0} ${y0 + r} ${arc(x0 + r, y0)} L ${mid - top} ${y0}`;
    if (top) return runs.join(' '); // a gap at the top: the first and last runs end apart
    if (runs.length === 1) return runs[0] + ' Z'; // no gaps at all: a closed loop
    // Gaps elsewhere but none at the top: the last run carries on into the first one, so the
    // line is unbroken across the top middle (a Z would draw a stray line back to the last gap).
    const last = runs.pop();
    runs[0] = last + runs[0].replace(/^M [^L]*/, ' ');
    return runs.join(' ');
  }

  // A clip (even-odd) that covers everything except the cuts at the connectors. Only the outline's
  // draw-on animation uses it (sweepOutline), because it draws the whole outline and needs the
  // same gaps; the resting outline has them built in.
  function gapClipPath(span, sides) {
    const big = span + 400;
    let d = `M -200 -200 h ${big} v ${big} h ${-big} Z`;
    sides.forEach((side) => {
      const horizontal = side === 'top' || side === 'bottom';
      const x = side === 'left' ? -1.5 : side === 'right' ? span + 1.5 : span / 2;
      const y = side === 'top' ? -1.5 : side === 'bottom' ? span + 1.5 : span / 2;
      const w = horizontal ? 2 * GAP_HALF : 20, h = horizontal ? 20 : 2 * GAP_HALF; // 20 deep: wider than the 5 thick line
      d += ` M ${x - w / 2} ${y - h / 2} h ${w} v ${h} h ${-w} Z`;
    });
    return d;
  }

  // A blocked cell in the Flow look: the whole cell, with the board's rounded corner (radius 16,
  // the inside of the outline) where it sits in a corner of the board.
  function cornerCellPath(row, col, size) {
    const last = size - 1, R = 16;
    const x = col * CELL, y = row * CELL, X = x + CELL, Y = y + CELL;
    const tl = row === 0 && col === 0 ? R : 0, tr = row === 0 && col === last ? R : 0;
    const br = row === last && col === last ? R : 0, bl = row === last && col === 0 ? R : 0;
    const arc = (r, px, py) => (r ? `A ${r} ${r} 0 0 1 ${px} ${py}` : '');
    return `M ${x + tl} ${y} H ${X - tr} ${arc(tr, X, y + tr)} V ${Y - br} ${arc(br, X - br, Y)} ` +
      `H ${x + bl} ${arc(bl, x, Y - bl)} V ${y + tl} ${arc(tl, x + tl, y)} Z`;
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
    // Flow look: the lead stops at the board's outline, it never goes into the board.
    if (flow()) {
      const out = side === 'top' || side === 'left' ? -1.5 : far + 1.5; // stops at the outline
      if (side === 'top' || side === 'bottom') s.line[3] = out; else s.line[2] = out;
    }
    const g = el('g', { class: 'point net-' + type, 'data-side': side }, layer);
    el('line', { class: 'point-lead', x1: s.line[0], y1: s.line[1], x2: s.line[2], y2: s.line[3] }, g);
    if (flow()) {
      // Flow look: a plain rectangle ON the outline (centred on it), with padding
      // around it drawn in CSS. Same colour as the line in the middle of the tiles.
      const THICK = 9, LONG = 24, OUT = 1.5; // LONG: along the outline (a bit wider than the line inside a piece, 18) // OUT: the outline's centre is 1.5 outside the cells
      const horizontal = side === 'top' || side === 'bottom';
      const w = horizontal ? LONG : THICK, h = horizontal ? THICK : LONG;
      const x = side === 'left' ? -OUT - THICK / 2 : side === 'right' ? far + OUT - THICK / 2 : mid - LONG / 2;
      const y = side === 'top' ? -OUT - THICK / 2 : side === 'bottom' ? far + OUT - THICK / 2 : mid - LONG / 2;
      // The padding is its own rectangle UNDER the pieces, so it never cuts the pieces' line.
      const PAD = 8; // the padding around the connector: the board's outline is cut away there
      // (the gap in the board's outline: see outlinePath, which uses the same sizes)
      el('rect', { class: 'point-pad', x, y, width: w, height: h }, g);
      s.x = x; s.y = y; s.w = w; s.h = h; // where its ring is drawn
    } else {
      el('rect', { class: 'point-pad', x: s.x, y: s.y, width: s.w, height: s.h, rx: 4 }, g);
    }
    g.center = [s.x + s.w / 2, s.y + s.h / 2]; // where its ring is drawn
    return g;
  }

  // ---------------------------------------------------------------------------
  // Meta tiles and the inventory (experimental, see js/inventory.js)
  // ---------------------------------------------------------------------------

  // Draws a tile on its own, the way a powered tile looks on the board, into
  // `parent` (an SVG element whose viewBox is one cell: 0 0 CELL CELL). Used for
  // the tile the player is holding and for the tiles in the inventory slots.
  C.drawTileIcon = function (tile, parent) {
    const node = drawTile(tile, parent);
    const type = C.moveTypeOf(tile);
    node.outer.classList.add(drawnState(tile) === 'powered' ? 'lit' : drawnState(tile));
    setType(node.outer, 'move', type);
    if (drawnState(tile) !== 'unvisited') drawMiniContent(tile.puzzle, node.mini, 1);
    C.wiringOf(tile).forEach((sides, group) => drawWire(tile, group, sides, node.wires, []));
    // Flow look: its unused connectors, as on the board
    if (flow() && drawnState(tile) !== 'unvisited') {
      drawTilePads(tile, node.points, (side) => 'tile-pad net-' + (tile.puzzle.pointTypes[side] || 'slide'));
    }
    if (node.ring) node.ring.setAttribute('d', ringPath(radiiFor([]), [], opensFor(tile, node)));
    return node.outer;
  };

  // Focus swap: a floating copy of a puzzle that can be moved and sized freely
  // while it trades places. It holds both looks, stacked, to cross-fade:
  //   board - the whole puzzle, as on the board
  //   tile  - its tile, as in a slot
  // Returns { el, board, tile }. The caller removes el when done.
  C.createGhost = function (puzzle, tile) {
    const box = document.createElement('div');
    box.className = 'focus-ghost';
    const board = document.createElementNS(NS, 'svg');
    C.setCamera(board, C.boxOf(puzzle));
    const icon = document.createElementNS(NS, 'svg');
    icon.setAttribute('viewBox', `-8 -8 ${CELL + 16} ${CELL + 16}`);
    box.append(board, icon);
    document.body.appendChild(box);
    C.createView(board, puzzle).update();
    C.drawTileIcon(tile, icon);
    return { el: box, board, tile: icon };
  };

  // Draws the inventory: one small square per slot, empty or holding a tile.
  //   container - the #inventory element
  //   inventory - level.inventory (null = a free slot)
  //   popSlot   - optional: the slot a tile has just gone into (it pops)
  C.drawInventory = function (container, inventory, popSlot) {
    container.innerHTML = '';
    inventory.forEach((tile, i) => {
      const slot = document.createElementNS(NS, 'svg');
      slot.setAttribute('viewBox', `-8 -8 ${CELL + 16} ${CELL + 16}`);
      slot.setAttribute('class', 'slot' + (tile ? ' full' : '') + (i === popSlot ? ' pop' : ''));
      slot.dataset.slot = i;
      el('rect', { class: 'slot-frame', x: -4, y: -4, width: CELL + 8, height: CELL + 8, rx: 18 }, slot);
      if (tile) C.drawTileIcon(tile, slot);
      container.appendChild(slot);
    });
  };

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

  // The path a network takes across a puzzle, as the board draws it (a tile's
  // part is its real line, see realLine): one { x, y, d } per wire, in board units.
  // A trophy keeps it, so it shows the route the player really made.
  C.routeOf = function (puzzle, network) {
    return network.wires.map(({ piece, group, sides }) => ({
      x: piece.col * CELL,
      y: piece.row * CELL,
      d: piece.puzzle ? realLine(piece, group, () => 0) : flowPath(sides, 0),
    }));
  };

  // The route across a puzzle as points in board units, starting at the edge by
  // the connection point `from`. A tile's part is the path inside its puzzle,
  // shrunk onto the tile. Like realLine it goes only one layer deep (a tile inside
  // that tile is a plain bend), so it lies exactly on the line the board shows.
  //   spans  - optional: gets { piece, a, b } per piece: its first and last point
  //   inside - true while walking a tile's own puzzle
  function routePoints(puzzle, network, from, spans, inside) {
    const points = [];
    C.routeSteps(puzzle, network, from).forEach(({ piece, group, entry, exit }) => {
      const x = piece.col * CELL;
      const y = piece.row * CELL;
      const at = ([px, py]) => [x + px, y + py];
      const a = points.length;
      points.push(at(EDGE[entry]));
      if (piece.puzzle && !inside) {
        const fit = flowTileFit(piece.puzzle, 0, 0);
        routePoints(piece.puzzle, C.getConnections(piece.puzzle).valid[group], entry, null, true)
          .forEach(([px, py]) => points.push(at([fit.dx + px * fit.scale, fit.dy + py * fit.scale])));
      } else {
        points.push(at([MID, MID]));
      }
      points.push(at(EDGE[exit]));
      if (spans) spans.push({ piece, a, b: points.length - 1 });
    });
    return points;
  }

  // The goal layer's purple fill for one connection: the line it follows, and
  // for each piece on it the moment (0 - 0.5) the fill reaches it from either end.
  function goalRoute(puzzle, network) {
    const spans = [];
    const points = routePoints(puzzle, network, network.points[0], spans);
    const lengths = [0];
    for (let i = 1; i < points.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    const total = lengths[lengths.length - 1];
    return {
      d: 'M ' + points.map((p) => p.map((v) => +v.toFixed(2)).join(' ')).join(' L '),
      stops: spans.map(({ piece, a, b }) => ({ piece, at: Math.min(lengths[a] / total, 1 - lengths[b] / total) })),
    };
  }

  // A trophy that was made again: a slight bounce.
  C.bounceTrophy = function (slot) {
    if (reducedMotion()) return;
    slot.animate([
      { transform: 'none' }, { transform: 'translateY(-14px) scale(1.06)', offset: 0.3 },
      { transform: 'scale(1.08, 0.92)', offset: 0.55 }, { transform: 'translateY(-5px)', offset: 0.75 },
      { transform: 'none' },
    ], { duration: 600, easing: 'ease-out' });
  };

  // A photo has just landed on a trophy: small violet squares burst from it and
  // the other trophies get nudged away.
  C.burstTrophy = function (container, slot) {
    if (reducedMotion()) return;
    const box = slot.getBoundingClientRect();
    const slots = [...container.querySelectorAll('.trophy')];
    const own = slots.indexOf(slot);
    slots.forEach((other, i) => {
      if (i === own) return;
      const push = 9 / (i - own); // away from it, less the further off
      other.animate([{ transform: 'none' }, { transform: 'translateX(' + push + 'px)', offset: 0.25 }, { transform: 'none' }],
        { duration: 450, easing: 'ease-out' });
    });
    const COUNT = 16;
    for (let i = 0; i < COUNT; i++) {
      const spark = document.createElement('div');
      spark.className = 'spark';
      const size = i % 2 ? 5 : 8;
      Object.assign(spark.style, { width: size + 'px', height: size + 'px', left: box.left + box.width / 2 - size / 2 + 'px', top: box.top + box.height / 2 - size / 2 + 'px' });
      container.parentNode.appendChild(spark);
      const angle = (i / COUNT) * 2 * Math.PI + 0.2;
      const far = box.width * (i % 2 ? 1.25 : 0.95);
      spark.animate([
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
        { transform: 'translate(' + Math.cos(angle) * far + 'px, ' + Math.sin(angle) * far + 'px) rotate(' + (i % 2 ? 180 : -120) + 'deg)', opacity: 0 },
      ], { duration: 650, easing: 'cubic-bezier(0.15, 0.7, 0.3, 1)', fill: 'forwards' });
      setTimeout(() => spark.remove(), 700);
    }
  };

  // The trophies below the board (see C.newTrophies): each is a small copy of
  // the board, with its outline, connectors and line. Grey until earned, then
  // violet with the route the player made. The six frames are drawn once.
  //   earned - Map(shape -> { route, span }): route from C.routeOf (null: the
  //            plain shape), span the board's width in its own units
  //   flying - Set of earned shapes whose capture hasn't landed yet (still grey)
  //   enter  - true the very first time: the grey ones arrive, after the landing
  C.drawTrophies = function (container, earned, flying, enter) {
    if (!container.children.length) C.TROPHY_SHAPES.forEach((shape) => drawTrophy(shape, container));
    [...container.children].forEach((svg, i) => {
      const shape = svg.dataset.shape;
      const on = earned.has(shape) && !flying.has(shape);
      svg.classList.toggle('earned', on);
      const line = svg.querySelector('.trophy-route');
      line.innerHTML = '';
      const made = on && earned.get(shape);
      if (made && made.route) {
        const k = 100 / made.span; // board units -> trophy units
        made.route.forEach(({ x, y, d }) => {
          el('path', { class: 'trophy-line', d, transform: 'scale(' + k + ') translate(' + x + ' ' + y + ')', 'vector-effect': 'non-scaling-stroke' }, line);
        });
      }
      svg.classList.toggle('own-route', !!(made && made.route));
      if (enter && !on) {
        svg.style.setProperty('--enter-delay', i * 60 + 'ms');
        C.replay(svg, 'enter');
        setTimeout(() => svg.classList.remove('enter'), 900);
      }
    });
    container.setAttribute('aria-label', 'Trophies: ' + earned.size + ' of ' + C.TROPHY_SHAPES.length);
  };

  // One trophy frame: a board 100 wide with the shape's two connectors. The
  // outline has a gap around each connector, as on the board.
  function drawTrophy(shape, container) {
    const sides = shape.split('-');
    const svg = el('svg', { class: 'trophy', viewBox: '-9 -9 118 118', 'data-shape': shape }, container);
    const pads = sides.map((side) => {
      const [x, y] = EDGE_100[side];
      const flat = y === 0 || y === 100; // on the top or bottom edge
      return { x: x - (flat ? 8 : 3), y: y - (flat ? 3 : 8), width: flat ? 16 : 6, height: flat ? 6 : 16 };
    });
    const id = 'trophy-gaps-' + shape;
    const mask = el('mask', { id, maskUnits: 'userSpaceOnUse', x: -20, y: -20, width: 140, height: 140 }, svg);
    el('rect', { x: -20, y: -20, width: 140, height: 140, fill: 'white' }, mask);
    const GAP = 4;
    pads.forEach((p) => el('rect', { x: p.x - GAP, y: p.y - GAP, width: p.width + 2 * GAP, height: p.height + 2 * GAP, fill: 'black' }, mask));
    el('rect', { class: 'trophy-fill', x: 0, y: 0, width: 100, height: 100, rx: 8 }, svg);
    el('rect', { class: 'trophy-frame', x: 0, y: 0, width: 100, height: 100, rx: 8, mask: 'url(#' + id + ')' }, svg);
    // the plain shape: like a board's line, to the middle and on (bent there for a corner)
    const d = 'M ' + EDGE_100[sides[0]].join(' ') + ' L 50 50 L ' + EDGE_100[sides[1]].join(' ');
    el('path', { class: 'trophy-line trophy-plain', d, 'vector-effect': 'non-scaling-stroke' }, svg);
    el('g', { class: 'trophy-route' }, svg);
    pads.forEach((p) => el('rect', Object.assign({ class: 'trophy-pad' }, p), svg));
  }
  // Where each side's middle is on a trophy's 100 x 100 board.
  const EDGE_100 = { top: [50, 0], right: [100, 50], bottom: [50, 100], left: [0, 50] };

  // A copy of the puzzle as it looks right now, to glide down to a trophy.
  // Take it at once (the player may move on), then call fly() when it's time.
  //   fly(slot, delay, landed) - adds it over the board and shrinks it onto the
  //   trophy `slot`; landed() is called as it arrives
  C.createCapture = function (puzzle, container, board) {
    const photo = el('svg', { class: 'capture' });
    C.setCamera(photo, C.boxOf(puzzle));
    C.createView(photo, puzzle, { filled: true }).update();
    const span = puzzle.size * CELL;
    const FLY_MS = 900;
    return {
      fly(slot, delay, landed) {
        const from = board.getBoundingClientRect();
        const to = slot.getBoundingClientRect();
        Object.assign(photo.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
        container.appendChild(photo);
        // the board inside the photo and inside the trophy (both have a margin around them)
        const scale = (to.width * 100 / 118) / (from.width * span / C.boxOf(puzzle).w);
        const dx = to.left + to.width / 2 - (from.left + from.width / 2);
        const dy = to.top + to.height / 2 - (from.top + from.height / 2);
        photo.style.opacity = '0';
        photo.animate([
          { opacity: 0, transform: 'none', offset: 0, easing: 'cubic-bezier(0.55, 0, 0.25, 1)' },
          { opacity: 1, offset: 0.12 },
          { opacity: 1, offset: 0.8 },
          { opacity: 0, transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + scale + ')', offset: 1 },
        ], { duration: FLY_MS, delay, fill: 'forwards' });
        setTimeout(() => { if (photo.isConnected) landed(); }, delay + FLY_MS * 0.85);
        setTimeout(() => photo.remove(), delay + FLY_MS + 50);
      },
    };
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

  // For zooming: how the puzzle inside a tile is placed in the layer above.
  // Old art: its whole view (margins and all) fills the tile's cell.
  C.tileFit = function (tile) {
    const cell = C.cellBox(tile);
    return flow() ? flowTileFit(tile.puzzle, cell.x, cell.y) : C.fitInto(C.boxOf(tile.puzzle), cell);
  };

  // The part of the layer above that is on screen when the camera is all the
  // way into a tile: the tile's puzzle's view, placed as C.tileFit says.
  C.zoomBox = function (tile) {
    const { scale, dx, dy } = C.tileFit(tile);
    const view = C.boxOf(tile.puzzle);
    return { x: dx + view.x * scale, y: dy + view.y * scale, w: view.w * scale, h: view.h * scale };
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
  //     holdOutline - Flow look, the layer shown while zooming out: leave the board's
  //               outline neutral, so the draw-on animation can run once the camera is there
  C.createView = function (svg, puzzle, options) {
    return C.withSolveCache(() => buildView(svg, puzzle, options));
  };

  //     backdrop - the view is a blurred background: tiles skip their miniatures and wires
  function buildView(svg, puzzle, options) {
    const backdrop = !!(options && options.backdrop);
    // The goal layer (see C.newTrophies) shows its connectors and connections in
    // one colour of their own (violet), whatever their type. Only a look.
    const shownType = (type) => (puzzle.goal && type ? 'goal' : type);
    const span = puzzle.size * CELL;
    const root = el('g', { class: 'layer' }, svg);

    // Flow look: the outline (3 wide) sits just outside the cells, its inner edge
    // exactly on the cells' edge, so pieces fit inside it without overlapping.
    const bo = flow() ? -1.5 : -4;
    if (flow()) {
      // The outline is a path that already has a gap at each connector (see outlinePath), so
      // nothing has to be cut away while it is drawn: masks and clips are slow on a phone,
      // and a zoom redraws the board on every frame.
      el('path', { class: 'board', d: outlinePath(span, puzzle.points) }, root);
    } else {
      el('rect', { class: 'board', x: bo, y: bo, width: span - 2 * bo, height: span - 2 * bo, rx: 10 }, root);
    }

    // Flow look: the board's colour is its own rect under the cells; the outline (drawn over the cells) has no fill
    if (flow()) el('rect', { class: 'board-fill', x: 0, y: 0, width: span, height: span, rx: 16 }, root);
    const cellLayer = el('g', { class: 'cells' }, root);
    if (flow()) {
      // Flow look: free cells are not drawn as squares; thin rounded grid lines
      // run between them instead (blocked cells are still filled in).
      for (let i = 1; i < puzzle.size; i++) {
        el('line', { class: 'flow-grid', x1: i * CELL, y1: 0, x2: i * CELL, y2: span }, cellLayer);
        el('line', { class: 'flow-grid', x1: 0, y1: i * CELL, x2: span, y2: i * CELL }, cellLayer);
      }
    }
    for (let row = 0; row < puzzle.size; row++) {
      for (let col = 0; col < puzzle.size; col++) {
        const blocked = C.isBlocked(puzzle, row, col);
        if (flow() && !blocked) continue;
        if (flow()) {
          // a blocked cell in a corner follows the board's rounded corner
          el('path', { class: 'cell blocked', d: cornerCellPath(row, col, puzzle.size) }, cellLayer);
          continue;
        }
        el('rect', {
          class: blocked ? 'cell blocked' : 'cell',
          // Flow look: a blocked cell is the whole cell, filled in the outline's colour
          x: col * CELL + (flow() ? 0 : 2), y: row * CELL + (flow() ? 0 : 2),
          width: CELL - (flow() ? 0 : 4), height: CELL - (flow() ? 0 : 4), rx: flow() ? 0 : 8,
        }, cellLayer);
      }
    }

    if (flow()) root.appendChild(root.querySelector('.board')); // the outline covers the cells' edge (cells are clipped 1 under it)
    const pointLayer = el('g', { class: 'points' }, root);
    const pointNodes = new Map();
    puzzle.points.forEach((side) => pointNodes.set(side, drawPoint(side, shownType(puzzle.pointTypes[side]), puzzle.size, pointLayer)));

    const pieceLayer = el('g', { class: 'pieces' }, root);
    const nodes = new Map();
    puzzle.pieces.forEach((piece) => {
      nodes.set(piece.id, piece.puzzle ? drawTile(piece, pieceLayer) : drawPiece(piece, pieceLayer));
    });

    // The goal layer: the purple that fills a connection, over the pieces' lines.
    const goalLayer = puzzle.goal && flow() ? el('g', { class: 'goal-fill' }, root) : null;
    const fills = new Map(); // route (path d) -> { path, effects }
    const FILL_MS = 1300;
    const FADE_MS = 1000; // the purple going back to the line's own colour (see fadeFill)

    // Flow look: the connectors lie inside the outline, so they go above the pieces.
    if (flow()) root.appendChild(pointLayer);

    // Rings and flashes (turns, swaps, pads) are drawn above the pieces.
    const ringLayer = el('g', { class: 'ring-layer' }, root);
    // Meta tiles: the glow on the cells a held tile can be dropped into.
    const dropLayer = el('g', { class: 'drop-layer' }, root);

    // The swap line sits on top of everything, and only shows while dragging.
    const swapLayer = el('g', { class: 'swap-line-layer' }, root);
    const swapLine = el('line', { class: 'swap-line' }, swapLayer);
    const swapEnd = el('circle', { class: 'swap-end', r: 6 }, swapLayer);
    swapLayer.style.display = 'none';
    let swapTarget = null; // the piece or tile lit up as the target right now

    // The turn line: from the middle of a piece being turned to the pointer.
    const turnLayer = el('g', { class: 'turn-line-layer' }, root);
    const turnLine = el('line', { class: 'turn-line' }, turnLayer);
    turnLayer.style.display = 'none';
    let turnLineRun = 0; // a new line stops the one that is retracting
    let turning = null; // the piece or tile in the player's hand right now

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
      if (flow()) {
        // Flow look: each point of the tile that is not open right now is a small
        // connector on the tile's outline (the outline has a gap there, see ringPath);
        // the open ones show the line instead.
        if (drawnState(tile) !== 'unvisited') {
          drawTilePads(tile, pointStubs, (side) => 'tile-pad net-' + (tile.puzzle.pointTypes[side] || 'slide'));
        }
      } else {
        drawStubs(tile.puzzle.points, pointStubs, 'tile-points');
      }
      const node = nodes.get(tile.id);
      const state = drawnState(tile);
      node.outer.classList.toggle('unvisited', state === 'unvisited');
      node.outer.classList.toggle('unpowered', state === 'unpowered');
      node.outer.classList.toggle('lit', state === 'powered');
      node.outer.classList.toggle('swap', isSwap(tile));
      // The padlock: its count goes down as tiles are solved. When it opens, its shackle swings
      // open, then it fades out. A colour lock's rings fill in first, one after another.
      node.outer.classList.toggle('locked', C.isLocked(tile));
      if (node.lock) {
        const open = !C.isLocked(tile);
        if (node.lockCount) node.lockCount.textContent = C.lockRemaining(puzzle, tile);
        let start = LOCK_DOT_DELAY_MS; // when the shackle starts to open
        if (node.dots) {
          const was = tile.shownMet || [];
          const needs = C.unlockNeeds(puzzle, tile);
          let fresh = 0;
          needs.forEach((need, i) => {
            const dot = node.dots[i];
            if (need.met && !was[i]) {
              const at = LOCK_DOT_DELAY_MS + fresh * 150;
              fresh++;
              later(at, () => dot.classList.add('met'));
              start = at + 300; // after the ring has filled
            } else {
              dot.classList.toggle('met', need.met);
            }
          });
          tile.shownMet = needs.map((need) => need.met);
        }
        if (!open) {
          node.lockOpened = false;
          node.lock.classList.remove('opening', 'open');
        } else if (!node.lockOpened) {
          // It opens now: click, shackle swings open, then it fades. (A later update ends this
          // early, see below.)
          node.lockOpened = true;
          later(start, () => node.lock.classList.add('opening'));
          later(start + LOCK_OPEN_MS, () => node.lock.classList.add('open'));
        } else {
          // Another update came before the animation finished: show the end state straight away.
          node.lock.classList.add('opening', 'open');
        }
      }
      // Old art: unvisited tiles keep their "?" and show no miniature (see style.css).
      // A blurred backdrop (js/main.js) hides miniatures and wires (style.css), so it never builds them.
      if (backdrop) return;
      // (Only when something inside changed: a move in one tile leaves the others' miniatures alone.)
      if (state !== 'unvisited') {
        const key = miniKey(tile.puzzle, 1);
        if (node.miniKey !== key) {
          node.miniKey = key;
          drawMiniContent(tile.puzzle, node.mini, 1);
        }
      }
      node.wires.innerHTML = '';
      C.wiringOf(tile).forEach((sides, group) => {
        const wire = drawWire(tile, group, sides, node.wires, node.melted);
        const type = live.get(tile.id + ':' + group);
        setType(wire, 'net', shownType(type));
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
    // The outline's draw-on animation (Flow look): two paths, one clockwise and one counter-
    // clockwise, both start at the middle of the side where the first connection point is and
    // grow until they meet on the far side. Each path is the board's outline, drawn from the
    // top middle and then rotated (and mirrored for the counter-clockwise one) to start at `side`.
    let sweepEl = null;
    let sweepRun = 0;
    const SWEEP_MS = 650;
    // Where each side's middle sits along the outline (0-1, clockwise from the top middle).
    const SIDE_AT = { top: 0, right: 0.25, bottom: 0.5, left: 0.75 };
    // How far each growing end has to go before they all meet: 1/2 from one start, and half the
    // longest gap between two starts.
    function sweepReach(sides) {
      const starts = [...new Set(sides)].slice(0, 2);
      if (starts.length < 2) return 0.5;
      const gap = Math.abs(SIDE_AT[starts[0]] - SIDE_AT[starts[1]]);
      return Math.max(gap, 1 - gap) / 2;
    }
    const sweepMsFor = (sides) => SWEEP_MS * (sweepReach(sides) / 0.5);
    function sweepOutline(sides) {
      if (sweepEl) sweepEl.remove();
      const x0 = -1.5, y0 = -1.5, x1 = span + 1.5, y1 = span + 1.5, r = 17.5, cx = span / 2;
      const d = `M ${cx} ${y0} L ${x1 - r} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y0 + r} L ${x1} ${y1 - r} ` +
        `A ${r} ${r} 0 0 1 ${x1 - r} ${y1} L ${x0 + r} ${y1} A ${r} ${r} 0 0 1 ${x0} ${y1 - r} ` +
        `L ${x0} ${y0 + r} A ${r} ${r} 0 0 1 ${x0 + r} ${y0} Z`;
      const starts = [...new Set(sides)].slice(0, 2); // the first two connected points
      // cut by the same gaps as the board's outline (a clip made just for this animation)
      const clipId = 'gaps-' + Math.random().toString(36).slice(2);
      const wrap = el('g', { 'clip-path': 'url(#' + clipId + ')' }, root);
      el('path', { 'clip-rule': 'evenodd', d: gapClipPath(span, puzzle.points) }, el('clipPath', { id: clipId }, wrap));
      const g = el('g', { class: 'board-draw' }, wrap);
      const paths = [];
      starts.forEach((side) => {
        const turn = { top: 0, right: 90, bottom: 180, left: 270 }[side];
        const h = el('g', { transform: `rotate(${turn} ${cx} ${cx})` }, g);
        paths.push(el('path', { d, pathLength: 1, 'stroke-dasharray': '0 1' }, h));
        paths.push(el('path', { d, pathLength: 1, 'stroke-dasharray': '0 1', transform: `translate(${2 * cx} 0) scale(-1 1)` }, h));
      });
      const reach = sweepReach(sides);
      root.insertBefore(wrap, root.querySelector('.board').nextSibling); // just above the board, below everything else
      sweepEl = wrap;
      const run = ++sweepRun;
      C.animate(sweepMsFor(sides), (t) => {
        if (run !== sweepRun) return;
        const len = reach * C.ease(t) + 0.002; // they meet (a hair more, so no gap is left)
        paths.forEach((p) => p.setAttribute('stroke-dasharray', len + ' 1'));
        if (t >= 1) {
          if (root.classList.contains('solved')) root.classList.add('outlined');
          wrap.remove();
          if (sweepEl === wrap) sweepEl = null;
        }
      });
    }

    // The purple fill (goal layer). A connection that is new pours in from both
    // its connectors and meets in the middle; the tiles on the way pop, the rest
    // of the board steps back. The purple stays until the game calls fadeFill;
    // one that was there before shows no purple; one that broke fades out.
    //   before - Set of routes shown before, or null: no animation at all
    //   wait   - ms before pouring (the connection lights up and the outline draws first)
    // Returns when the last pour ends (0: nothing pours).
    function updateFill(connections, before, wait) {
      if (!goalLayer) return 0;
      const held = options && options.holdOutline; // zooming out: pours once the camera is there
      const routes = held ? [] : connections.valid.map((network) => goalRoute(puzzle, network));
      const keep = new Set(routes.map((r) => r.d));
      fills.forEach((fill, d) => {
        if (keep.has(d)) return;
        fills.delete(d);
        fill.effects.forEach((e) => e.cancel());
        if (fill.faded) { fill.path.remove(); return; }
        fill.path.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
        setTimeout(() => fill.path.remove(), 260);
      });
      let ends = 0;
      routes.forEach(({ d, stops }) => {
        if (fills.has(d)) return;
        const path = el('path', { class: 'goal-line', d, pathLength: 1 }, goalLayer);
        const fill = { path, effects: [] };
        fills.set(d, fill);
        if (!before || before.has(d) || reducedMotion()) {
          // nothing pours: the line keeps its own colour (options.filled: the trophy's copy of the board)
          if (!(options && options.filled)) {
            fill.faded = true;
            path.style.opacity = '0';
          }
          return;
        }
        ends = wait + FILL_MS;
        fill.endsAt = performance.now() + ends;
        path.setAttribute('stroke-dasharray', '0 1');
        const onRoute = new Set(stops.map((s) => s.piece));
        const others = puzzle.pieces.filter((p) => !onRoute.has(p)).map((p) => nodes.get(p.id).outer)
          .concat([...root.querySelectorAll('.cell.blocked')]);
        others.forEach((node) => fill.effects.push(node.animate(
          [{ opacity: 1 }, { opacity: 0.2, offset: 0.2 }, { opacity: 0.2, offset: 0.85 }, { opacity: 1 }],
          { duration: FILL_MS + 300, delay: wait })));
        const popped = new Set();
        C.animate(wait + FILL_MS, (t) => {
          if (fills.get(d) !== fill) return; // broken meanwhile
          const k = Math.max(0, (t * (wait + FILL_MS) - wait) / FILL_MS);
          const len = C.ease(Math.min(1, k)) / 2; // from each end
          path.setAttribute('stroke-dasharray', len >= 0.5 ? 'none' : len + ' ' + (1 - 2 * len) + ' ' + len);
          stops.forEach((s) => {
            if (popped.has(s) || k <= 0 || len < s.at) return;
            popped.add(s);
            flash(nodes.get(s.piece.id).outer, 'goal-pop', 450);
          });
        });
      });
      return ends;
    }

    let boardShown = false; // has update() drawn the board's outline colour yet?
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
        if (!flow()) later(120 + i * 90, () => view.ring(tile.col * CELL + x, tile.row * CELL + y, type, { from: 3, to: 20, ms: 380 }));
      });
    }

    const api = {
      root,
      // How long the power-up ripple of the last update() takes (0 when
      // nothing lit up): the game waits that long before an auto-return.
      rippleMs: 0,
      sweepMs: 0, // Flow look: ms from the last update until the outline's lines meet (0 = no draw-on)

      // A record of what is lit now, so a view built later for this puzzle can
      // tell what changed while the player was away (see createView's options).
      snapshot() {
        const signs = new Map();
        puzzle.pieces.forEach((p) => { if (p.puzzle) signs.set(p.id, signOf(p)); });
        return { live: lastLive || new Set(), signs, solved: root.classList.contains('solved'), fills: new Set(fills.keys()) };
      },

      // Goal layer: the poured purple fades back to the line's own colour (one
      // that is still pouring is left alone).
      fadeFill() {
        fills.forEach((fill) => {
          if (fill.faded || performance.now() < fill.endsAt - 100) return;
          fill.faded = true;
          fill.path.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-in-out', fill: 'forwards' });
        });
      },

      // Redraws piece positions, tile shapes and powered networks.
      // Returns the current connections.
      //   hint - optional: { breaks: [{ row, col }] }, the cells a move just
      //          left, so a connection that broke drains away from there
      // Runs with the solver's answer memory on (C.withSolveCache), so the tiles'
      // insides are solved once for the whole redraw instead of once per question.
      update(hint) {
        return C.withSolveCache(() => api.redraw(hint));
      },

      redraw(hint) {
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
        // Something has just connected: a chime climbs along with the light. (The
        // Flow look has its own sound, with the outline: see below.)
        if (!flow() && [...nowLive].some((key) => !before.has(key))) C.music.chime(base / 1000, (rippleEnd - base) / 1000);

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
          if (!piece.puzzle) setType(outer, 'move', piece.box ? piece.colour : piece.type);
          if (piece.box && !piece.shape) { // closed (again): the lid goes back on
            piece.seenOpen = false;
            outer.classList.add('lidded');
          }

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
            setType(outer, 'net', shownType(types[0]));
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
              drawTraces(piece.shape, node.traces, node.melted);
              node.shape = piece.shape;
              // the gaps in the outline follow the new openings
              if (node.ring) node.ring.setAttribute('d', ringPath(node.radiiNow || radiiFor([]), node.melted || [], C.SHAPES[piece.shape], node.flush, node.elbows));
            }
          }
        });

        // Flow look: a piece melts into a neighbour whose opening meets its own, and
        // into a connection point it is lined up with: its corners on that side go
        // square. Redone on every update, so after every move and turn, and the
        // corners ease between round and square (MELT_MS).
        if (flow()) {
          puzzle.pieces.forEach((piece) => {
            const { melted, toEdge, elbows } = joinsOf(puzzle, piece, turning);
            const node = nodes.get(piece.id);
            const key = melted.join() + '|' + elbows.join();
            if (piece.puzzle && node.ring) {
              // a tile's openings are live: the gaps in its outline follow them
              const opens = opensFor(piece, node);
              if (node.opensKey !== opens.join()) {
                node.opensKey = opens.join();
                node.ring.setAttribute('d', ringPath(node.radiiNow || radiiFor(node.melted || []), node.melted || [], opens, node.flush, node.elbows));
              }
            }
            if (node.melt === key) return;
            const target = radiiFor(melted);
            const first = !node.radii; // the first time, no animation
            const from = node.radii || target;
            node.melt = key;
            node.melted = melted;
            // sides on the board's border too: an outline edge must never run into the board's outline
            node.flush = ['top', 'bottom', 'left', 'right'].filter((side) => {
              const d = C.DIRS[SIDE_DIR[side]];
              return toEdge.includes(side) || !C.inBounds(puzzle, piece.row + d.dr, piece.col + d.dc);
            });
            node.elbows = elbows;
            if (node.ring && !piece.puzzle) drawTraces(piece.shape, node.traces, melted); // the line reaches the edge where joined
            if (piece.puzzle) {
              node.wires.querySelectorAll('.wire').forEach((w) => {
                w.querySelector('.trace').setAttribute('d', realLine(piece, w.group, wireInset(melted)));
              });
            }
            node.radii = target; // where it is heading (node.radiiNow is where it is)
            if (first) {
              node.radiiNow = target;
              node.base.setAttribute('d', bodyPath(target, 0, melted, toEdge));
              if (node.ring) node.ring.setAttribute('d', ringPath(target, melted, opensFor(piece, node), toEdge, elbows));
              if (node.inset) node.inset.setAttribute('d', bodyPath(target, INSET));
              return;
            }
            const id = (node.meltId = (node.meltId || 0) + 1);
            if (juice() && melted.length) flash(node.outer, 'melt-pop', 340); // a small pop as it joins
            const start = node.radiiNow || from; // a change in the middle of another starts where that one is
            C.animate(MELT_MS, (t) => {
              if (node.meltId !== id) return; // a newer change took over
              // the juice pass springs a little past the end (corners never go below square)
              const e = juice() ? C.easeOutBack(t, 1.7) : C.ease(t);
              node.radiiNow = start.map((v, i) => Math.max(0, v + (target[i] - v) * e));
              node.base.setAttribute('d', bodyPath(node.radiiNow, 0, melted, toEdge));
              if (node.ring) node.ring.setAttribute('d', ringPath(node.radiiNow, melted, opensFor(piece, node), toEdge, elbows));
              if (node.inset) node.inset.setAttribute('d', bodyPath(node.radiiNow, INSET));
            });
          });
        }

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
                if (!flow()) view.ring(g.center[0], g.center[1], puzzle.pointTypes[side], { from: 6, to: 30, ms: 380 });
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

        // Flow look: the board's outline draws itself in the connection's colour, growing both
        // ways round the board from the first connected point (see sweepOutline). A view that is
        // just being drawn shows the outline at once (entering a solved puzzle must not redraw it),
        // unless it was solved while the player was away (options.before): then it draws now.
        const beforeView = options && options.before;
        const wasSolved = boardShown ? root.classList.contains('solved')
          : beforeView ? !!beforeView.solved : connections.solved;
        if (!boardShown) root.classList.add('instant');
        root.classList.toggle('solved', connections.solved);
        api.sweepMs = 0;
        // the goal layer: after the outline has drawn, a new connection fills with purple
        const lit = Math.max(0, ...delays.values());
        const sides = connections.joinedPoints.length ? connections.joinedPoints : ['left'];
        const shownBefore = boardShown ? new Set(fills.keys()) : beforeView ? beforeView.fills || new Set() : null;
        const draws = connections.solved && !wasSolved && !(options && options.holdOutline);
        const poured = updateFill(connections, shownBefore, lit + (draws ? sweepMsFor(sides) : 0));
        if (flow()) {
          if (!connections.solved || (options && options.holdOutline)) {
            root.classList.remove('outlined');
            sweepRun++; // a sweep that is still running stops
            if (sweepEl) { sweepEl.remove(); sweepEl = null; }
          } else if (!wasSolved) {
            const meet = lit + sweepMsFor(sides); // after the ripple, the outline's lines meet
            api.sweepMs = Math.max(meet, poured); // the game goes on then (on the goal layer: after the pour)
            later(lit, () => {
              sweepOutline(sides);
              C.music.fill(sweepMsFor(sides));
            });
          } else {
            if (!boardShown || !sweepEl) root.classList.add('outlined'); // e.g. the timer above was cancelled by a newer update
            api.sweepMs = poured; // another shape, already solved: just the pour
          }
        }
        if (connections.solved && connections.valid[0]) setType(root, 'net', shownType(connections.valid[0].type)); // the board outline takes its colour (Flow look)
        if (!boardShown) {
          // The colour is applied with the fade off; the fade comes back two frames later. (Forcing
          // the browser to lay out the page here instead cost a full layout for every view built,
          // and a zoom builds several.)
          requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('instant')));
          boardShown = true;
        }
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
        setType(root, 'net', shownType(first ? first.type : 'slide'));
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
        C.music.effect('swap');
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

      // The player starts turning a piece or tile: in the Flow look it comes
      // loose from the neighbours it had melted into.
      turnStart(piece) {
        turning = piece;
        if (flow()) api.update();
      },

      // The player has let go (or the drag was cancelled): the line runs back to
      // the middle of the cell. Call update() afterwards, so the piece melts
      // into its neighbours again.
      turnEnd() {
        turning = null;
        const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => +turnLine.getAttribute(k));
        const run = ++turnLineRun;
        C.animate(RETRACT_MS, (t) => {
          if (run !== turnLineRun) return;
          const e = C.ease(t);
          turnLine.setAttribute('x2', x2 + (x1 - x2) * e);
          turnLine.setAttribute('y2', y2 + (y1 - y2) * e);
          turnLayer.style.opacity = 1 - e;
          if (t === 1) turnLayer.style.display = 'none';
        });
      },

      // While the player turns a piece or tile: draws it `angle` degrees from
      // how it sits now, spun around the exact centre of its cell, with a line
      // to the pointer at (x, y). It is lifted above its neighbours, since its
      // corners reach over them.
      turnDrag(piece, angle, x, y) {
        turnLineRun++;
        turnLayer.style.display = '';
        turnLayer.style.opacity = '';
        turnLine.setAttribute('x1', piece.col * CELL + MID);
        turnLine.setAttribute('y1', piece.row * CELL + MID);
        turnLine.setAttribute('x2', x);
        turnLine.setAttribute('y2', y);
        const node = nodes.get(piece.id);
        node.turnId = (node.turnId || 0) + 1; // stops a snap that is still running
        if (pieceLayer.lastChild !== node.outer) pieceLayer.appendChild(node.outer);
        node.turn.setAttribute('transform', 'rotate(' + angle + ' ' + MID + ' ' + MID + ')');
      },

      // The player let go: the piece swings from `offset` degrees into its
      // resting place, a little past it before it settles. Call it after the
      // model has turned and update() has drawn the new orientation.
      //   turned - it really turned: a green ring from the middle of the cell,
      //            and a turned tile brightens its miniature (its whole inside
      //            turned too)
      snapTurn(piece, offset, turned) {
        const node = nodes.get(piece.id);
        const id = (node.turnId = (node.turnId || 0) + 1);
        if (turned) {
          view.ring(piece.col * CELL + MID, piece.row * CELL + MID, 'rotate', { from: 14, to: 52, ms: 380 });
          if (piece.puzzle) flash(node.outer, 'flash', SNAP_MS + 150);
        }
        const draw = (angle) => node.turn.setAttribute('transform', angle ? 'rotate(' + angle + ' ' + MID + ' ' + MID + ')' : '');
        draw(offset); // straight away, so the new drawing never shows at the old angle
        C.animate(SNAP_MS, (t) => {
          if (node.turnId !== id) return;
          draw(t < 1 ? offset * (1 - C.easeOutBack(t, 1.2)) : 0);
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
        C.music.effect('bump');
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
        C.music.effect('slide');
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

      // ---- Meta tiles (experimental) ----

      // Hides a piece while the player holds it (its cell looks empty), or
      // shows it again.
      hidePiece(piece, hidden) {
        nodes.get(piece.id).outer.style.visibility = hidden ? 'hidden' : '';
      },

      // Lights the cells a held meta tile can go to: a faint purple glow on
      // each, and a full one on `hot` (the cell under the pointer), or none.
      //   cells - [{ row, col }]; an empty list hides them all
      showDropTargets(cells, hot) {
        dropLayer.innerHTML = '';
        cells.forEach(({ row, col }) => {
          const isHot = hot && hot.row === row && hot.col === col;
          el('rect', { class: 'drop-target' + (isHot ? ' hot' : ''), x: col * CELL + 8, y: row * CELL + 8, width: CELL - 16, height: CELL - 16, rx: 14 }, dropLayer);
        });
      },

      // Call right after a meta tile has been dropped into its cell and the
      // view updated: it lands from a little bigger (as it was while held) with
      // a small overshoot, like a landing slide.
      settle(piece) {
        C.music.effect('slide');
        const node = nodes.get(piece.id);
        if (!node) return;
        const s = node.fxState;
        tweenFx(node, LAND_MS, (t) => {
          const k = 1 + 0.1 * (1 - C.easeOutBack(t, 2.4));
          s.sx = k;
          s.sy = k;
        });
      },

      // A tile that isn't powered can't be moved: it gives a quick locked
      // shake, side to side, which dies away.
      // The puzzle is on screen: lift the lid off every box that has opened
      // since the player last saw it, after a short pause.
      openBoxes() {
        puzzle.pieces.filter((p) => p.box && p.shape && !p.seenOpen).forEach((box) => {
          box.seenOpen = true;
          const node = nodes.get(box.id);
          setTimeout(() => node.outer.classList.remove('lidded'), BOX_OPEN_DELAY_MS);
        });
      },

      // A tile with a colour lock was touched: the tiles that could fill its open rings pulse in
      // that colour (only the ones that can be played now, unless none can).
      hintLock(tile) {
        const helpers = C.unlockHelpers(puzzle, tile);
        const playable = helpers.filter((p) => !C.isLocked(p));
        (playable.length ? playable : helpers).forEach((p) => {
          const node = nodes.get(p.id);
          node.outer.style.setProperty('--hint', 'var(--' + C.tileKind(p) + ')');
          flash(node.outer, 'lock-hint', LOCK_HINT_MS);
        });
      },

      lockedShake(piece) {
        if (piece.unlock && C.isLocked(piece)) api.hintLock(piece);
        C.music.effect('bump');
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
  }
})(window.Circuit);
