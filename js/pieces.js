// Piece shapes: which sides of a cell each piece opens to.
// The level decides each piece's orientation (only rotation pieces will turn).
window.Circuit = window.Circuit || {};

(function (C) {
  C.SIDES = ['top', 'right', 'bottom', 'left'];

  C.SHAPES = {
    'straight-h': ['left', 'right'],
    'straight-v': ['top', 'bottom'],
    'corner-top-right': ['top', 'right'],
    'corner-right-bottom': ['right', 'bottom'],
    'corner-bottom-left': ['bottom', 'left'],
    'corner-left-top': ['left', 'top'],
    't-no-top': ['right', 'bottom', 'left'],
    't-no-right': ['top', 'bottom', 'left'],
    't-no-bottom': ['top', 'right', 'left'],
    't-no-left': ['top', 'right', 'bottom'],
    'cross': ['top', 'right', 'bottom', 'left'],
  };
})(window.Circuit);
