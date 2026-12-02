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
    if (t <= 0) return { ...from };
    if (t >= 1) return { ...to };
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

  // How to draw a puzzle whose own box is `inner` so it exactly fills `outer`
  // (a tile's cell, one layer up). Returns { scale, dx, dy } for an SVG
  // transform: translate(dx, dy) scale(scale).
  C.fitInto = function (inner, outer) {
    const scale = outer.w / inner.w;
    return { scale, dx: outer.x - inner.x * scale, dy: outer.y - inner.y * scale };
  };
})(window.Circuit);
