// Camera math for zooming between layers. No drawing here (it also runs in
// Node for the tests); js/render.js applies the results to the SVG.
//
// A "box" is the part of the board the screen shows: { x, y, w, h } in board
// units, the same numbers an SVG viewBox uses.
window.Circuit = window.Circuit || {};

(function (C) {
  // Ease in and out: starts slow, speeds up, ends slow. t runs 0..1.
  C.ease = function (t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  // Ease out with a small overshoot: runs 0..1 but goes a little past 1 on the
  // way and settles back (milestone 19: pieces landing, turns). `bounce` is
  // how big the overshoot is: 1.2 is about 5%, 2.4 about 15%.
  C.easeOutBack = function (t, bounce) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const c1 = bounce === undefined ? 1.2 : bounce;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  // How far through a zoom the camera is, as a number k: 0 = the whole parent
  // puzzle on screen, 1 = only the tile's cell on screen. Normally this is
  // just the eased progress, with the feel added in milestone 19:
  //   zooming in   - a tiny pull-back first (k dips below 0), then the dive
  //   zooming out  - it overshoots the whole view a little and settles back
  //   a reveal     - the first zoom out to a layer also slows down in the
  //                  middle (a slow-motion dip), so the new board can land
  // k is allowed to go a little past 0 (that is the pull-back or overshoot).
  //   t         - progress of the animation, 0..1
  //   direction - 'in' or 'out'
  //   reveal    - true for the first zoom out to a layer
  C.zoomK = function (t, direction, reveal) {
    if (t <= 0) return direction === 'in' ? 0 : 1;
    if (t >= 1) return direction === 'in' ? 1 : 0;
    if (direction === 'in') {
      const PULL = 0.14; // the first part of the time is the pull-back
      if (t < PULL) return -0.035 * Math.sin((Math.PI * t) / PULL);
      return C.ease((t - PULL) / (1 - PULL));
    }
    // Out. A reveal warps time so the middle of the zoom is slower.
    const u = reveal ? t + (0.6 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI) : t;
    let k = 1 - C.ease(u);
    if (t > 0.75) k -= 0.03 * Math.sin((Math.PI * (t - 0.75)) / 0.25); // overshoot, then settle
    return k;
  };

  // One axis of the zoom. While zooming, one point stays put on screen (like
  // zooming a map around your finger). That point sits at the same fraction
  // of both boxes, so we solve (p - a) / aw = (p - b) / bw for p.
  function axis(a, aw, b, bw, w) {
    if (Math.abs(aw - bw) < 1e-9) return a; // this axis doesn't zoom
    const p = (b * aw - a * bw) / (aw - bw);
    return p - (p - a) * (w / aw);
  }

  // The box the camera shows at time t (0 = `from`, 1 = `to`).
  // The width changes by the same factor every frame (not by the same amount),
  // which makes a zoom feel even instead of rushing at the end.
  C.cameraAt = function (from, to, t) {
    if (t === 0) return { ...from };
    if (t >= 1) return { ...to };
    // (t can be a little below 0: the pull-back and the overshoot of a zoom
    // push the camera slightly past the whole view.)
    if (Math.abs(from.w - to.w) < 1e-9) {
      // Same size: just slide.
      return {
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
        w: from.w,
        h: from.h,
      };
    }
    const w = from.w * Math.pow(to.w / from.w, t);
    const h = from.h * Math.pow(to.h / from.h, t);
    return {
      x: axis(from.x, from.w, to.x, to.w, w),
      y: axis(from.y, from.h, to.y, to.h, h),
      w,
      h,
    };
  };

  // Focus swap (prototype): where the two puzzles that trade places are at time
  // t (0..1). One flowing motion: they swing past each other on two curves, the
  // old one shrinking on the way out and the new one growing on the way in,
  // without ever covering each other or a waiting tile.
  // Places are squares given by their centre and width: { cx, cy, w }.
  //   big  - the board        slot - the tapped slot, below the board
  // Returns { up, down }: the puzzle coming to the board and the one leaving it.
  const BOW = 1.6; // how far each curve swings out, in tile widths
  const SHRUNK_BY = 0.4; // the old one is tile sized this far through
  const GROW_FROM = 0.65; // the new one starts growing this far through
  C.focusPath = function (t, big, slot) {
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const smooth = (v) => clamp(v) * clamp(v) * (3 - 2 * clamp(v));
    const mix = (a, b, k) => a + (b - a) * k;
    const e = (1 - Math.cos(Math.PI * clamp(t))) / 2; // gentle start and stop
    // Height is 0 in the slot row and 1 at the board's middle. Below `clear` a
    // tile is level with the other slots, so it barely moves sideways there.
    const clear = Math.min(0.5, (slot.w + 4) / Math.abs(slot.cy - big.cy));
    const side = slot.cx < big.cx ? -1 : 1; // the new one swings out on its slot's side
    const across = (h) => mix(slot.cx, big.cx, smooth((h - clear) / (1 - clear)));
    const bow = (h) => side * BOW * slot.w * Math.sin(Math.PI * smooth((h - 0.8 * clear) / (1 - 0.8 * clear)));
    const rising = smooth(e);
    const falling = 1 - rising;
    return {
      up: { cx: across(rising) + bow(rising), cy: mix(slot.cy, big.cy, rising), w: mix(slot.w, big.w, smooth((e - GROW_FROM) / (1 - GROW_FROM))) },
      down: { cx: across(falling) - bow(falling), cy: mix(slot.cy, big.cy, falling), w: mix(big.w, slot.w, smooth(e / SHRUNK_BY)) },
    };
  };

  // How to draw a puzzle whose own box is `inner` so it exactly fills `outer`
  // (a tile's cell, one layer up). Returns { scale, dx, dy } for an SVG
  // transform: translate(dx, dy) scale(scale).
  C.fitInto = function (inner, outer) {
    const scale = outer.w / inner.w;
    return { scale, dx: outer.x - inner.x * scale, dy: outer.y - inner.y * scale };
  };
})(window.Circuit);
