// DEBUG ONLY: press C to complete the puzzle on screen, so testing doesn't
// mean playing the whole game every time. The key only works on your own
// machine (see DEBUG_KEYS below), so it is off in the shared online version.
//
// Pressing C:
//   1. puts the puzzle on screen back where it started,
//   2. completes every tile inside it the same way (deepest first), marking
//      them visited, so an overview's tiles get the shapes it needs,
//   3. plays the puzzle's own stored solution.
// Then the game reacts like after any move: auto-return and reveals happen
// as normal. So in sub-puzzle `a`, press C to go up to the overview, C again
// to go up to layer 3.
//
// The solutions are written by hand (found with a search), one per puzzle id.
// Each is a list of moves from the puzzle's starting position:
//   [row, col, 'down']         - slide the piece at (row, col) one step
//   [row, col, toRow, toCol]   - swap the piece at (row, col) with the one at (toRow, toCol)
//   [row, col, 'turn']         - turn the rotation piece or tile at (row, col) clockwise
//   ['lift', id]               - lift the meta tile `id` into the inventory (skipped
//                                when it isn't in this puzzle any more)
//   ['carry', id, row, col]    - fetch the meta tile `id` from wherever it is (the
//                                inventory or another puzzle), completing it first if
//                                needed, and put it in (row, col) of this puzzle
//   ['resolve', id, colour]    - go back into the tile `id` and solve it again so it
//                                takes another colour: plays its second stored
//                                solution, `id@colour` (from the start position)
// A puzzle that can be solved in two colours has two solutions: `id` (played first)
// and `id@colour`. Pressing C again while it is solved plays the other one.
// `top` is the level's top layer. tests/debug.test.js checks that every
// solution still works: if a level changes, update its solution here.
window.Circuit = window.Circuit || {};

(function (C) {
  // The C key only works on your own machine: the dev server (localhost) or
  // index.html opened straight from disk (file://). On the online version
  // (GitHub Pages) it is off by itself, so players can't skip puzzles.
  const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
  const DEBUG_KEYS = typeof location !== 'undefined' &&
    (location.protocol === 'file:' || LOCAL_HOSTS.includes(location.hostname));

  C.DEBUG_SOLUTIONS = {
    // Six Ways (generated): `id@shape` is the second way to solve a puzzle.
    'six-ways': {
      'side-step': [[1, 1, 'right'], [1, 0, 'down'], [0, 1, 'down'], [0, 0, 'down']],
      'side-step@top+left': [[1, 1, 'right'], [2, 1, 'up'], [0, 1, 'right'], [1, 1, 'up'], [1, 0, 'right'], [0, 0, 'down']],
      'long-way': [[0, 2, 'left'], [2, 1, 'left'], [2, 2, 'left']],
      'long-way@bottom+left': [[0, 0, 'down'], [2, 1, 'left'], [1, 1, 'down'], [1, 0, 'right'], [2, 0, 'up']],
      'under-pass': [[0, 1, 'down'], [1, 1, 'down'], [1, 2, 'left'], [1, 1, 'up'], [1, 0, 'right'], [0, 2, 'down']],
      'under-pass@bottom+left': [[1, 0, 'down'], [0, 1, 'down'], [1, 1, 'down'], [1, 2, 'left'], [0, 0, 'down']],
      'up-or-over': [[0, 1, 'left'], [0, 2, 'left']],
      'up-or-over@right+left': [[2, 0, 'up'], [2, 1, 'left'], [1, 1, 'down'], [0, 1, 'down']],
      hinge: [[1, 0, 2, 0], [0, 2, 'left'], [0, 1, 'down'], [2, 2, 1, 1], [0, 0, 1, 2]],
      'hinge@top+bottom': [[1, 0, 2, 0], [0, 2, 'left'], [2, 0, 0, 1], [2, 0, 'right'], [1, 2, 2, 1], [1, 2, 'left']],
      'elbow-room': [[0, 1, 'down'], [0, 2, 'left'], [1, 2, 'up'], [1, 1, 'right'], [0, 1, 'down'], [0, 2, 'left']],
      'elbow-room@right+left': [[0, 1, 'down'], [0, 2, 'left'], [1, 1, 'left'], [2, 1, 'up'], [1, 2, 'up'], [2, 2, 'up']],
      shortcut: [[2, 2, 'left'], [0, 1, 'left'], [2, 0, 'up'], [1, 2, 'left'], [1, 1, 'up'], [2, 1, 'up']],
      'shortcut@right+bottom': [[2, 0, 'up'], [1, 2, 'left'], [1, 1, 'down'], [1, 0, 'right'], [1, 1, 'right'], [0, 1, 'down']],
      junction: [[0, 2, 'down'], [1, 1, 'left'], [1, 2, 'left'], [2, 2, 'up'], [2, 3, 'right'], [3, 3, 'up'], [3, 2, 'up'], ['resolve', 'up-or-over', 'right+left'], ['resolve', 'long-way', 'bottom+left']],
      'junction@top+left': [[2, 2, 'up'], [1, 1, 'left'], [1, 2, 'left'], [1, 1, 'up'], [2, 3, 'left'], [2, 2, 'up'], [1, 2, 'left'], [0, 2, 'down'], [0, 1, 'right'], ['resolve', 'side-step', 'top+left'], ['resolve', 'up-or-over', 'right+left']],
      'low-road': [[2, 1, 'up'], [2, 2, 'up']],
      'low-road@top+left': [[0, 1, 'down'], [0, 0, 'right'], [1, 1, 'right'], [2, 1, 'up']],
      'cross-check': [[0, 2, 'down'], [2, 1, 'up']],
      'cross-check@top+bottom': [[0, 1, 'down'], [0, 0, 'right'], [2, 1, 'left'], [2, 2, 'left']],
      'either-way': [[2, 0, 1, 1], [2, 0, 'up']],
      'either-way@right+bottom': [[0, 1, 2, 1], [1, 1, 'right'], [0, 1, 'down']],
      'second-colour': [[1, 0, 0, 1], [2, 2, 'left'], [2, 1, 'up']],
      'second-colour@right+bottom': [[0, 1, 1, 2], [0, 1, 'down'], [2, 2, 'left'], [1, 0, 2, 1]],
      'stepping-stone': [[1, 2, 'down'], [0, 0, 'right'], [2, 1, 'left'], [2, 2, 'left'], [1, 1, 'right'], [1, 0, 'right']],
      'stepping-stone@right+bottom': [[1, 2, 'down'], [1, 1, 'right'], [2, 1, 'up'], [2, 2, 'left']],
      'plumb-line': [[0, 1, 2, 0], [1, 2, 'up'], [2, 2, 0, 2], [2, 2, 'up']],
      'plumb-line@bottom+left': [[0, 1, 1, 2], [0, 1, 'left'], [0, 0, 'down'], [2, 2, 1, 0], [2, 2, 'left'], [1, 2, 2, 1]],
      'tight-corner': [[1, 0, 'down'], [0, 0, 'down'], [2, 0, 'right'], [1, 0, 'down'], [0, 1, 'left'], [0, 0, 'down']],
      'tight-corner@top+bottom': [[1, 0, 'down'], [2, 0, 'right'], [0, 1, 'right'], [0, 0, 'right'], [1, 1, 'left'], [1, 2, 'left']],
      'back-door': [[2, 1, 'turn'], [1, 2, 'left'], [2, 2, 'up'], [0, 1, 'left'], [1, 1, 'up'], [1, 2, 'left']],
      'back-door@right+left': [[1, 0, 'turn'], [0, 1, 'down'], [0, 2, 'left'], [1, 2, 'up'], [1, 1, 'right'], [0, 1, 'down']],
      'lower-road': [[3, 3, 4, 2], [2, 2, 'right'], ['resolve', 'second-colour', 'right+bottom'], [2, 3, 0, 2], [0, 2, 2, 1], ['resolve', 'second-colour'], [2, 1, 'right'], ['resolve', 'second-colour', 'right+bottom'], [2, 2, 1, 1], ['resolve', 'cross-check', 'top+bottom'], ['resolve', 'low-road', 'top+left'], ['resolve', 'either-way', 'right+bottom']],
      'lower-road@right+bottom': [[3, 3, 1, 2], [2, 2, 'right'], ['resolve', 'either-way', 'right+bottom'], [1, 2, 'down'], [2, 3, 'right'], [2, 2, 'right'], ['resolve', 'second-colour', 'right+bottom'], [2, 4, 4, 2], ['resolve', 'low-road', 'top+left']],
      'amber-bend': [[0, 2, 1, 2], [1, 2, 2, 1], [0, 0, 2, 2], [0, 0, 'down'], [1, 2, 1, 0]],
      'amber-bend@top+left': [[0, 2, 2, 2], [0, 2, 'left'], [1, 2, 0, 1], [1, 1, 1, 2], [1, 1, 'left'], [0, 0, 1, 0]],
      'amber-drop': [[0, 2, 1, 0], [1, 0, 0, 1], [2, 0, 0, 2], [2, 0, 'right'], [1, 1, 2, 1]],
      'amber-drop@right+bottom': [[0, 2, 1, 0], [1, 2, 'down'], [0, 2, 'down'], [2, 0, 1, 2], [2, 0, 'right'], [1, 2, 0, 1]],
      'two-roads': [[2, 0, 1, 1], [2, 0, 'right']],
      'two-roads@top+left': [[2, 0, 1, 2], [2, 0, 'up'], [0, 1, 1, 1]],
      mirror: [[2, 1, 'left'], [1, 1, 2, 0], [1, 1, 'left'], [2, 2, 1, 0], [2, 2, 'left'], [2, 0, 2, 1]],
      'mirror@top+right': [[1, 1, 2, 1], [1, 1, 'up'], [1, 2, 'up'], [2, 2, 0, 2], [2, 2, 'up']],
      downpipe: [[1, 1, 'left'], [2, 1, 'up'], [1, 1, 'right'], [0, 1, 'down'], [1, 0, 'up'], [2, 0, 'up']],
      'downpipe@top+bottom': [[0, 1, 'left'], [2, 0, 'up'], [2, 1, 'left'], [0, 2, 'left'], [2, 2, 'left']],
      ledge: [[0, 2, 'down'], [0, 1, 'right'], [2, 2, 'left'], [1, 1, 'up'], [1, 0, 'right']],
      'ledge@right+left': [[0, 2, 'down'], [1, 0, 'down'], [0, 0, 'down'], [1, 1, 'down'], [0, 1, 'down']],
      gatepost: [[0, 0, 1, 2], [0, 0, 'down'], [1, 0, 'right'], [2, 2, 'left'], [0, 2, 1, 1]],
      'gatepost@top+left': [[0, 0, 1, 2], [0, 0, 'down'], [1, 2, 1, 0], [1, 2, 'left'], [0, 2, 2, 2], [0, 2, 'left']],
      'amber-yard': [[0, 1, 2, 0], ['resolve', 'mirror', 'top+right'], [2, 1, 2, 4], [2, 2, 'up'], ['resolve', 'two-roads', 'top+left'], [3, 2, 'up'], [0, 1, 'right'], [4, 1, 0, 2]],
      'amber-yard@right+bottom': [[0, 1, 4, 1], [0, 1, 3, 2], [0, 1, 2, 1], [2, 2, 'right'], [4, 1, 2, 3], ['resolve', 'two-roads', 'top+left'], [2, 1, 'right'], [4, 1, 'right'], ['resolve', 'two-roads']],
      'trade-places': [[2, 2, 1, 1], [0, 0, 'down'], [0, 2, 1, 0], [0, 2, 'left'], [2, 0, 0, 1]],
      'trade-places@bottom+left': [[2, 2, 0, 0], [2, 2, 'left'], [2, 0, 2, 1], [2, 0, 'up'], [1, 1, 1, 0]],
      switchyard: [[0, 0, 2, 0], [2, 0, 1, 2], [1, 0, 2, 1], [0, 1, 1, 0], [0, 1, 'down'], [1, 0, 1, 1]],
      'switchyard@top+right': [[1, 0, 2, 0], [2, 1, 'up'], [0, 0, 1, 1], [1, 0, 0, 1], [1, 0, 1, 2]],
      'cross-trade': [[2, 2, 1, 2], [2, 0, 'right'], [1, 0, 2, 1], [1, 0, 'down'], [0, 0, 'down'], [2, 2, 2, 0]],
      'cross-trade@top+bottom': [[2, 2, 0, 0], [1, 0, 2, 0], [2, 0, 1, 2], [2, 2, 'left'], [0, 1, 1, 0]],
      'low-trade': [[1, 0, 0, 0], [1, 2, 'left'], [2, 2, 2, 1], [0, 2, 1, 1], [0, 2, 'left'], [2, 2, 0, 1]],
      'low-trade@right+bottom': [[0, 0, 'right'], [1, 0, 0, 1], [1, 0, 'right'], [2, 2, 1, 1], [0, 2, 2, 1]],
      'spare-part': [[1, 1, 'up'], [2, 2, 'up'], [1, 2, 'left'], [2, 1, 'right'], [2, 0, 'right'], [2, 2, 'up']],
      'spare-part@top+left': [[1, 1, 'right'], [2, 0, 'up'], [1, 0, 'right'], [0, 0, 'down'], [1, 1, 'up'], [1, 2, 'left']],
      kink: [[2, 0, 1, 1], [2, 2, 'left'], [0, 2, 2, 1], [0, 2, 'left'], [1, 0, 0, 1]],
      'kink@right+bottom': [[2, 0, 1, 1], [2, 0, 1, 2], [2, 2, 'left'], [1, 1, 2, 1]],
      'side-door': [[1, 0, 'down'], [2, 0, 'right'], [1, 1, 0, 0], [0, 0, 0, 1]],
      'side-door@right+left': [[0, 2, 'down'], [1, 1, 0, 1], [0, 1, 1, 0], [1, 0, 2, 2]],
      'trade-winds': [[4, 1, 2, 1], [2, 1, 2, 2], [2, 1, 0, 1], [0, 1, 4, 2], [0, 1, 'right'], ['resolve', 'cross-trade', 'top+bottom'], ['resolve', 'switchyard', 'top+right']],
      'trade-winds@bottom+left': [[4, 1, 2, 1], [2, 1, 0, 1], [2, 2, 4, 2], [2, 1, 'left'], [1, 2, 2, 0], [2, 2, 'left'], [0, 1, 2, 1], ['resolve', 'switchyard', 'top+right'], ['resolve', 'trade-places', 'bottom+left']],
      'spin-bend': [[1, 2, 'up'], [1, 0, 'turn'], [2, 2, 'up'], [0, 0, 'right'], [0, 1, 'down']],
      'spin-bend@top+left': [[2, 0, 'right'], [2, 1, 'up'], [1, 1, 'up'], [1, 2, 'left'], [1, 0, 'turn']],
      weathervane: [[1, 1, 'turn'], [2, 1, 'left'], [2, 2, 'left'], [1, 0, 'up'], [0, 1, 'right'], [0, 0, 'right']],
      'weathervane@right+left': [[2, 1, 'left'], [1, 0, 'up'], [2, 0, 'up'], [0, 1, 'right'], [0, 2, 'down']],
      'quick-spin': [[1, 0, 'turn']],
      'quick-spin@top+right': [[0, 1, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [1, 2, 'turn'], [1, 2, 'turn']],
      'turn-or-slide': [[0, 2, 'left'], [1, 2, 'turn']],
      'turn-or-slide@bottom+left': [[2, 0, 'up'], [1, 1, 'turn'], [1, 1, 'turn']],
      'flip-side': [[0, 0, 'down'], [2, 2, 1, 0], [2, 2, 'up'], [0, 2, 1, 2], [2, 1, 1, 1]],
      'flip-side@top+left': [[0, 0, 'down'], [0, 2, 1, 0], [0, 2, 'left']],
      carousel: [[2, 1, 'turn'], [0, 2, 'down'], [1, 2, 'left'], [2, 2, 'up']],
      'carousel@top+left': [[0, 2, 'down'], [1, 2, 'left'], [1, 0, 'down'], [1, 1, 'left'], [1, 0, 'up'], [2, 0, 'up']],
      cog: [[2, 1, 'left'], [1, 1, 'down'], [1, 2, 'left'], [2, 0, 'up']],
      'cog@top+bottom': [[0, 0, 'down'], [2, 1, 'left'], [1, 1, 'down'], [1, 0, 'right']],
      weighbridge: [[0, 0, 'down'], [0, 2, 'left'], [1, 2, 'up'], [2, 1, 'right'], [2, 2, 'up'], [1, 1, 'turn']],
      'weighbridge@top+bottom': [[1, 2, 'down'], [0, 2, 'left'], [2, 1, 'left'], [2, 2, 'left']],
      turntable: [[1, 3, 2, 4], [2, 4, 4, 2], [4, 2, 2, 0], [4, 2, 'up'], [3, 2, 'left'], [3, 1, 'up'], [2, 3, 'turn'], ['resolve', 'spin-bend', 'top+left'], ['resolve', 'turn-or-slide', 'bottom+left'], ['resolve', 'weathervane', 'right+left']],
      'turntable@top+bottom': [[1, 3, 2, 4], [2, 4, 2, 2], [2, 2, 1, 2], [1, 2, 2, 3], [2, 3, 2, 4], [4, 2, 'turn'], [2, 0, 'right'], [2, 1, 'down'], [3, 1, 'right'], [1, 2, 'turn'], ['resolve', 'spin-bend', 'top+left'], ['resolve', 'turn-or-slide', 'bottom+left']],
      'spin-drop': [[0, 1, 'turn'], [0, 1, 'turn'], [2, 2, 'up'], [1, 1, 'turn'], [1, 1, 'turn'], [0, 2, 'turn']],
      'spin-drop@bottom+left': [[1, 0, 'turn'], [1, 1, 'turn'], [1, 1, 'turn'], [1, 1, 'turn']],
      'spin-corner': [[0, 1, 'turn'], [0, 1, 'turn'], [0, 1, 'turn'], [1, 2, 'turn'], [1, 2, 'turn'], [1, 2, 'turn']],
      'spin-corner@right+bottom': [[2, 2, 'turn'], [2, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn'], [2, 1, 'turn']],
      'spin-cross': [[2, 2, 'left'], [0, 0, 'down'], [0, 2, 'down'], [1, 2, 'down'], [0, 1, 'right'], [0, 2, 'down']],
      'spin-cross@top+bottom': [[2, 2, 'left'], [0, 0, 'down'], [0, 1, 'left'], [0, 2, 'left'], [1, 1, 'turn']],
      'long-spin': [[1, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn']],
      'long-spin@top+bottom': [[0, 1, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [1, 2, 'turn'], [2, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn'], [2, 1, 'turn'], [2, 1, 'turn']],
      lever: [[0, 0, 'turn'], [0, 0, 'turn'], [0, 1, 'turn'], [1, 0, 'turn'], [1, 0, 'turn']],
      'lever@top+left': [[0, 0, 'turn'], [0, 0, 'turn'], [0, 1, 'turn'], [0, 1, 'turn'], [1, 0, 'turn'], [1, 0, 'turn']],
      spindle: [[1, 2, 'left'], [2, 2, 'up'], [2, 1, 'right'], [1, 1, 'down'], [1, 2, 'left'], [0, 1, 'turn']],
      'spindle@right+left': [[1, 2, 'up'], [2, 1, 'up'], [1, 1, 'right'], [2, 0, 'right'], [2, 1, 'up'], [1, 0, 'turn']],
      windlass: [[0, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [0, 1, 'turn']],
      'windlass@top+left': [[0, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [0, 1, 'turn'], [0, 1, 'turn']],
      whirl: [[2, 2, 'turn'], [2, 1, 'turn'], [2, 0, 'turn'], ['resolve', 'spin-cross', 'top+bottom'], ['resolve', 'spin-corner', 'right+bottom'], ['resolve', 'long-spin', 'top+bottom']],
      'whirl@top+left': [[2, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn'], [0, 2, 'turn'], [2, 0, 'turn'], [1, 2, 'turn'], ['resolve', 'spin-corner', 'right+bottom'], ['resolve', 'long-spin', 'top+bottom']],
      gearbox: [[1, 0, 0, 1], [1, 2, 2, 1], [1, 2, 'turn']],
      'gearbox@top+bottom': [[1, 0, 1, 1], [1, 2, 0, 1]],
      pivot: [[1, 1, 'turn'], [2, 1, 0, 1], [0, 1, 1, 1], [1, 1, 1, 2], [1, 2, 1, 0]],
      'pivot@right+bottom': [[1, 0, 'turn'], [1, 1, 'turn'], [2, 1, 1, 1], [1, 1, 1, 0], [1, 0, 1, 2]],
      crossroad: [[2, 2, 2, 1], [1, 0, 'right'], [0, 2, 'left']],
      'crossroad@right+left': [[2, 0, 1, 0], [2, 1, 'up'], [2, 2, 0, 0], [2, 2, 'up']],
      bar: [[0, 1, 'turn'], [2, 1, 'turn']],
      'bar@right+left': [[1, 1, 'turn'], [0, 0, 'down'], [2, 2, 'up']],
      crank: [[1, 1, 0, 2], [2, 1, 2, 2], [2, 0, 0, 1]],
      'crank@right+left': [[0, 1, 'left'], [0, 0, 'down'], [0, 2, 'down'], [2, 1, 1, 2]],
      'loose-end': [[2, 2, 'turn'], [2, 2, 'turn'], [1, 0, 'right'], [2, 1, 'turn']],
      'loose-end@right+bottom': [[2, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn'], [1, 2, 'turn'], [1, 2, 'turn'], [1, 2, 'turn']],
      'half-turn': [[2, 0, 'right'], [2, 1, 'right'], [1, 0, 'down'], [2, 0, 'right']],
      'half-turn@right+left': [[2, 0, 'right'], [2, 1, 'right'], [2, 2, 'up'], [1, 1, 'turn'], [1, 0, 'down'], [0, 0, 'down']],
      gearworks: [[2, 0, 4, 3], [1, 2, 'down'], [2, 2, 'left'], [0, 2, 2, 1], [0, 2, 'down'], [1, 2, 'down'], [2, 4, 'turn'], [2, 0, 'turn'], ['resolve', 'bar', 'right+left'], ['resolve', 'crossroad', 'right+left']],
      'gearworks@top+bottom': [['resolve', 'bar', 'right+left'], [2, 3, 'left'], ['resolve', 'crossroad', 'right+left'], [1, 2, 4, 3], ['resolve', 'crossroad'], [4, 3, 'left'], [2, 2, 'down'], [2, 0, 0, 1], [2, 0, 'right'], [2, 1, 'right'], ['resolve', 'gearbox', 'top+bottom'], ['resolve', 'bar']],
      'still-water': [[0, 0, 'down'], [0, 2, 1, 2], [0, 1, 1, 0], [0, 1, 'down'], [2, 1, 1, 1]],
      'still-water@top+bottom': [[0, 0, 'down'], [1, 0, 'right'], [0, 1, 1, 2], [2, 1, 2, 0]],
      'bend-both': [[0, 2, 'down'], [0, 1, 'turn']],
      'bend-both@bottom+left': [[2, 1, 'turn'], [1, 1, 'turn'], [1, 1, 'turn']],
      'far-corner': [[1, 0, 'turn'], [0, 1, 'left'], [0, 2, 'left']],
      'far-corner@right+bottom': [[2, 1, 'up'], [2, 2, 'left'], [1, 1, 'right'], [0, 1, 'down']],
      'corner-pair': [[1, 2, 'turn'], [2, 1, 'turn']],
      'corner-pair@top+left': [[1, 1, 'turn'], [1, 1, 'turn'], [2, 0, 'up'], [0, 2, 'left']],
      keystone: [[1, 2, 'up'], [1, 0, 'right'], [1, 1, 'up'], [2, 2, 'up'], [2, 1, 'right'], [2, 0, 'right']],
      'keystone@top+left': [[0, 0, 'right'], [1, 0, 'right'], [2, 0, 'up'], [1, 0, 'up'], [2, 1, 'left'], [2, 0, 'up']],
      lantern: [[1, 2, 'left'], [0, 2, 1, 1], [0, 2, 'down'], [2, 2, 1, 0]],
      'lantern@top+bottom': [[1, 0, 'right'], [2, 0, 1, 1], [2, 0, 'right'], [0, 0, 2, 1], [0, 0, 'right']],
      tailpiece: [[0, 0, 'down'], [0, 1, 1, 0], [0, 1, 'down']],
      'tailpiece@top+left': [[0, 1, 2, 1], [0, 0, 'down'], [2, 1, 1, 0], [2, 1, 'up'], [0, 2, 1, 1]],
      spectrum: [[3, 3, 'up'], [2, 3, 'right'], ['resolve', 'corner-pair', 'top+left'], [2, 2, 'right'], [4, 2, 'up'], [3, 2, 'up'], [1, 2, 'right'], [2, 2, 'up'], [3, 1, 2, 4], ['resolve', 'corner-pair'], [2, 3, 'turn'], ['resolve', 'far-corner', 'right+bottom'], [1, 2, 'turn'], ['resolve', 'still-water', 'top+bottom'], ['resolve', 'far-corner'], ['resolve', 'bend-both', 'bottom+left'], ['resolve', 'corner-pair', 'top+left']],
      'spectrum@bottom+left': [[3, 1, 2, 1], ['resolve', 'still-water', 'top+bottom'], [0, 2, 4, 2], [3, 3, 'left'], [2, 1, 3, 2], [3, 2, 3, 1], [2, 1, 'left'], [3, 1, 2, 0], [3, 1, 'up'], [2, 2, 'turn']],
      top: [[1, 1, 2, 0], ['resolve', 'amber-yard', 'right+bottom'], [2, 3, 3, 2], [3, 2, 3, 3], ['resolve', 'spectrum', 'bottom+left'], [1, 2, 1, 3], [1, 3, 1, 1], ['resolve', 'turntable', 'top+bottom'], [1, 3, 'right'], [1, 4, 'down'], ['resolve', 'spectrum'], [1, 1, 'down'], [2, 0, 2, 1], [3, 1, 2, 0], ['resolve', 'turntable'], ['resolve', 'lower-road', 'right+bottom'], ['resolve', 'amber-yard'], ['resolve', 'trade-winds', 'bottom+left']],
      'top@top+bottom': [['resolve', 'amber-yard', 'right+bottom'], [2, 3, 3, 1], [3, 2, 'down'], ['resolve', 'amber-yard'], [3, 1, 'right'], [1, 1, 1, 3], [1, 2, 'up'], ['resolve', 'spectrum', 'bottom+left'], [0, 2, 1, 1], ['resolve', 'spectrum'], [1, 1, 'right'], [1, 3, 0, 2], ['resolve', 'gearworks', 'top+bottom'], ['resolve', 'junction', 'top+left'], ['resolve', 'amber-yard', 'right+bottom']],
      'top@top+right': [['resolve', 'amber-yard', 'right+bottom'], [2, 3, 3, 3], [2, 3, 'right'], ['resolve', 'amber-yard'], [3, 3, 'up'], ['resolve', 'amber-yard', 'right+bottom'], [2, 3, 3, 1], ['resolve', 'amber-yard'], [3, 1, 'left'], [2, 3, 1, 3], [1, 2, 'up'], [1, 3, 0, 2], [1, 1, 1, 3], [1, 1, 'right'], [2, 3, 'turn'], ['resolve', 'gearworks', 'top+bottom'], ['resolve', 'trade-winds', 'bottom+left'], ['resolve', 'whirl', 'top+left']],
      'top@right+bottom': [['resolve', 'spectrum', 'bottom+left'], [1, 2, 1, 3], [1, 3, 2, 0], ['resolve', 'turntable', 'top+bottom'], [1, 3, 'right'], [1, 4, 'down'], [3, 1, 2, 4], [3, 1, 'down'], [4, 1, 'right'], ['resolve', 'amber-yard', 'right+bottom'], ['resolve', 'junction', 'top+left'], ['resolve', 'lower-road', 'right+bottom']],
      'top@bottom+left': [['resolve', 'spectrum', 'bottom+left'], [1, 2, 3, 2], ['resolve', 'spectrum'], [3, 2, 'down'], ['resolve', 'spectrum', 'bottom+left'], [4, 2, 1, 3], [1, 1, 1, 3], ['resolve', 'spectrum'], [1, 1, 'down'], [3, 3, 'left'], [1, 3, 3, 2], [3, 1, 4, 2], [3, 1, 'turn'], ['resolve', 'gearworks', 'top+bottom'], ['resolve', 'trade-winds', 'bottom+left'], ['resolve', 'whirl', 'top+left'], ['resolve', 'spectrum', 'bottom+left']],
      'top@top+left': [['resolve', 'spectrum', 'bottom+left'], [1, 2, 1, 3], [1, 1, 3, 2], [1, 3, 3, 3], [3, 1, 1, 3], [1, 3, 2, 0], [3, 1, 'up'], ['resolve', 'gearworks', 'top+bottom'], [2, 0, 'turn'], ['resolve', 'turntable', 'top+bottom'], [1, 3, 'up'], [0, 3, 'left'], ['resolve', 'whirl', 'top+left'], ['resolve', 'lower-road', 'right+bottom'], ['resolve', 'junction', 'top+left']],
    },
    'level-1': {
      // Overview 1 needs `a` as a left + bottom corner, not its easier straight.
      a: [[1, 1, 'down'], [3, 1, 'right'], [3, 2, 'up'], [3, 3, 'left'], [4, 3, 'left']],
      b: [[1, 1, 'right'], [3, 2, 'up'], [3, 3, 'up']],
      c: [[2, 2, 'down'], [3, 1, 'up'], [2, 3, 'left'], [1, 3, 'down']],
      d: [[0, 0, 'down'], [0, 2, 'down'], [0, 3, 'down'], [3, 4, 'up']],
      e: [[4, 0, 'up'], [4, 1, 'up'], [3, 3, 'left'], [1, 2, 'down'], [1, 3, 'down']],
      f: [[3, 1, 'up'], [2, 2, 'up'], [1, 2, 'up'], [2, 3, 'left'], [1, 3, 'left']],
      g: [[4, 1, 'right'], [3, 1, 'right'], [1, 1, 'right'], [2, 3, 'up'], [2, 2, 'right'], [1, 2, 'down']],
      'overview-1': [[4, 1, 'up'], [2, 2, 'down'], [4, 3, 'up']],
      // Overview 2 needs `h` as a left + bottom corner, not its easier straight.
      h: [[2, 2, 0, 2], [0, 2, 3, 2], [4, 2, 0, 0]],
      i: [[2, 1, 2, 2], [2, 2, 1, 2]],
      j: [[2, 4, 3, 2], [2, 2, 4, 2], [4, 2, 0, 0]],
      k: [[1, 2, 2, 1], [1, 2, 3, 1], [3, 1, 3, 2]],
      l: [[2, 0, 3, 1], [2, 1, 1, 3], [1, 1, 1, 2], [2, 1, 2, 3], [2, 3, 2, 4]],
      'overview-2': [[2, 0, 2, 3], [2, 1, 3, 3], [2, 2, 3, 2], [2, 0, 4, 2]],
      // Overview 3 needs `m` as a top + right corner, not its easier straight.
      m: [[3, 3, 'left'], [3, 2, 'up'], [0, 4, 'down'], [1, 4, 'down'], [2, 3, 'down'], [1, 3, 'down']],
      n: [[2, 2, 'left'], [2, 1, 'up'], [1, 2, 'down'], [3, 1, 'up'], [3, 3, 'up']],
      o: [[0, 0, 'down'], [0, 1, 'down'], [1, 2, 'up'], [1, 3, 'left'], [0, 4, 'down'], [1, 4, 'left']],
      p: [[1, 3, 'left'], [1, 1, 'left'], [0, 1, 'down'], [3, 0, 'up'], [2, 0, 'right'], [4, 1, 'up'], [3, 3, 'left']],
      'overview-3': [[0, 1, 'right'], [1, 3, 'left'], [3, 2, 'up'], [3, 3, 'up'], [1, 4, 'down']],
      // Overview 4 needs `q` as a right + bottom corner, not its easier straight.
      q: [[2, 0, 2, 3], [2, 3, 3, 2], [2, 1, 4, 2], [2, 2, 0, 0]],
      r: [[2, 1, 3, 1], [2, 1, 3, 3], [3, 2, 1, 2]],
      s: [[0, 2, 2, 1], [1, 1, 2, 2], [0, 2, 2, 3], [1, 1, 4, 2]],
      t: [[0, 2, 1, 3], [0, 2, 2, 3], [0, 2, 2, 1], [2, 2, 3, 1], [3, 1, 4, 2]],
      'overview-4': [[2, 4, 2, 2], [2, 2, 3, 2], [2, 3, 4, 2]],
      // Layer 3: overview-2 swaps overview-1 out of its pocket, then swaps a
      // vertical into the pocket in its place (see js/levels.js).
      top: [[3, 2, 0, 0], [0, 0, 2, 1], [0, 3, 2, 3], [4, 1, 'up'], [4, 3, 'up']],
    },
    // The 3x3 levels (milestone 13).
    'mini-1': {
      // Mini-1 needs `a` as a left + bottom corner, not its easier straight.
      a: [[1, 1, 'right'], [2, 1, 'up'], [2, 0, 'right']],
      b: [[0, 0, 'right'], [0, 2, 'down']],
      c: [[1, 1, 'left'], [2, 1, 'up'], [2, 2, 'up']],
      d: [[2, 1, 'up'], [2, 0, 'right'], [1, 1, 'right'], [2, 1, 'up']],
      e: [[1, 1, 'down'], [2, 1, 'right'], [1, 2, 'left'], [2, 2, 'up'], [2, 0, 'right']],
      'mini-1': [[1, 2, 'down'], [0, 1, 'right'], [0, 2, 'down']],
      // Mini-2 needs `f` as a left + bottom corner, not its easier straight.
      f: [[1, 1, 2, 2], [2, 2, 2, 1]],
      g: [[1, 2, 1, 1], [1, 0, 0, 1]],
      h: [[1, 0, 1, 2], [1, 0, 1, 1], [1, 0, 2, 1]],
      'mini-2': [[2, 1, 1, 2], [2, 1, 1, 1], [1, 1, 2, 2]],
      // Mini-3 needs `i` as a top + right corner, not its easier straight.
      i: [[2, 1, 'right'], [2, 0, 'right'], [1, 1, 'right'], [2, 1, 'up']],
      j: [[0, 1, 'down'], [2, 0, 'right'], [0, 0, 'right']],
      k: [[1, 2, 'down'], [1, 1, 'right'], [1, 0, 'right'], [2, 0, 'up']],
      'mini-3': [[0, 2, 'left'], [1, 2, 'up'], [1, 1, 'right'], [2, 1, 'up']],
      // Mini-4 needs `l` as a right + bottom corner, not its easier straight.
      l: [[1, 1, 1, 2], [1, 1, 2, 1]],
      m: [[2, 2, 0, 0], [1, 1, 0, 2], [2, 2, 2, 1]],
      n: [[1, 0, 2, 1], [0, 0, 2, 2], [0, 0, 0, 1], [0, 0, 1, 1]],
      'mini-4': [[1, 2, 2, 1], [2, 1, 1, 0], [1, 0, 1, 1]],
      // Layer 3: mini-2 swaps mini-1 out of its walled-in corner (see js/levels.js).
      'layer-3a': [[1, 0, 'up'], [0, 1, 0, 2], [2, 1, 0, 0], [2, 1, 'left'], [2, 0, 'up']],
      // The rotation layer 3 (milestone 18): everything turns.
      // Mini-5 needs `o` as a left + bottom corner, not its easier straight.
      o: [[1, 0, 'turn'], [2, 0, 'turn'], [2, 1, 'turn']],
      p: [[1, 1, 'turn'], [1, 2, 'turn'], [2, 2, 'turn']],
      q: [[0, 1, 'turn'], [1, 1, 'turn'], [1, 1, 'turn'], [1, 2, 'turn']],
      'mini-5': [[2, 1, 'turn'], [1, 2, 'turn'], [2, 0, 'turn'], [2, 2, 'turn']],
      // Mini-6 needs `r` as a top + left corner, not its easier straight.
      r: [[0, 1, 'turn'], [0, 1, 'turn'], [0, 1, 'turn'], [0, 0, 'turn']],
      s: [[1, 1, 'turn'], [2, 1, 'turn'], [2, 2, 'turn'], [1, 2, 'turn']],
      t: [[1, 1, 'turn'], [0, 1, 'turn'], [1, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn']],
      'mini-6': [[0, 1, 'turn'], [1, 2, 'turn'], [2, 0, 'turn'], [2, 0, 'turn'], [0, 2, 'turn']],
      'layer-3b': [[0, 1, 'turn'], [1, 1, 'turn'], [1, 2, 'turn']],
      // Layer 4: the rotation tile turns, the old layer 3 slides into place.
      'layer-4': [[0, 0, 'down'], [2, 0, 'right'], [0, 2, 'down'], [1, 1, 'turn'], [1, 1, 'turn']],
      // Layer 5: points of different types; the path turns up to the top point (see js/levels.js).
      top: [[2, 1, 'left'], [2, 0, 'up'], [2, 2, 1, 1], [0, 1, 'turn']],
    },
    // The redesigned Mini level (2026-12-04): sliding only up to layer 3.
    'mini-basics': {
      a: [[0, 1, 'right'], [0, 2, 'down']],
      // Mini-1 needs `b` as left + right, not its easier vertical.
      b: [[2, 0, 'up'], [2, 1, 'left'], [1, 1, 'down'], [0, 1, 'down']],
      c: [[1, 1, 'left'], [2, 1, 'up'], [2, 2, 'up']],
      'mini-1': [[0, 1, 'down'], [2, 2, 'up']],
      d: [[1, 1, 'right'], [2, 1, 'up']],
      // Layer 3 needs mini-2 as a left + top corner, so `e` is solved as one.
      e: [[0, 1, 'down'], [0, 0, 'right'], [1, 1, 'right'], [2, 1, 'up']],
      f: [[0, 2, 'down'], [1, 1, 'left'], [0, 1, 'down']],
      'mini-2': [[2, 1, 'up']],
      g: [[0, 1, 'down'], [2, 0, 'right'], [0, 0, 'right']],
      // Mini-3 needs `h` as top + bottom, not its easier horizontal.
      h: [[0, 1, 'down'], [0, 0, 'right'], [2, 1, 'left'], [2, 2, 'left']],
      'mini-3': [[0, 0, 'right'], [2, 2, 'left']],
      'layer-3': [[2, 1, 'up'], [1, 2, 'up'], [0, 2, 'left']],
      // Blockade, the slide tile on the top, with its nested sliding levels (k1, k2 and a1-a4).
      a1: [[1, 1, 'left'], [2, 2, 'up'], [1, 2, 'left']],
      a2: [[0, 0, 'down'], [0, 1, 'left'], [0, 2, 'left']],
      a3: [[1, 2, 'left'], [1, 1, 'left'], [0, 1, 'down'], [0, 2, 'down']],
      a4: [[2, 1, 'up'], [1, 1, 'up'], [1, 2, 'left'], [2, 0, 'right']],
      k1: [[0, 0, 'down'], [0, 1, 'left'], [0, 2, 'left']],
      k2: [[2, 1, 'up'], [2, 0, 'right'], [1, 1, 'up'], [1, 2, 'left']],
      blockade: [[1, 0, 'right'], [1, 1, 'down'], [2, 0, 'up'], [3, 0, 'up'], [1, 0, 'right'], [2, 4, 'left'], [1, 4, 'down']],
      // Two Ways, the second swap tile on the top: solved as a left + right straight.
      x1: [[1, 1, 2, 2]],
      x2: [[1, 0, 2, 0], [0, 0, 2, 1], [0, 1, 2, 2]],
      x3: [[1, 0, 2, 0], [0, 2, 2, 1], [1, 2, 2, 2]],
      'two-ways': [[1, 2, 2, 1]],
      // The swap branch (inside the swap tile `swap-3`): every tile is solved by swaps (so-1, s1, s2 as top + right; so-2, s3, s4 as right + bottom; s5 as left + right).
      s1: [[1, 2, 1, 1], [1, 2, 0, 2]],
      s2: [[0, 1, 0, 0], [0, 2, 1, 0], [1, 2, 2, 0]],
      s3: [[1, 1, 1, 0], [2, 2, 2, 1]],
      s4: [[1, 2, 2, 0], [0, 0, 2, 2], [2, 2, 2, 1]],
      s5: [[1, 0, 2, 0], [0, 2, 2, 1], [1, 2, 2, 2]],
      'so-1': [[0, 0, 0, 1], [0, 2, 2, 2]],
      'so-2': [[0, 2, 1, 2], [0, 0, 2, 1], [0, 1, 2, 2]],
      'swap-3': [[0, 0, 0, 1], [2, 2, 1, 1], [1, 0, 2, 1]],
      // Layer 4: Two Ways swaps up into the blocked row, then the swap tower swaps the boxed-in corner out.
      top: [[3, 1, 2, 1], [4, 2, 1, 2]],
    },
    // The meta tile prototype (see js/levels.js): m1 is carried from Donor to
    // Receiver, m2 makes room in Full House, the overview Courier is carried
    // out of Workshop up into the top, Exchange trades six meta tiles and
    // Refit changes Hub inside.
    'meta-1': {
      m1: [[1, 0, 'right'], [2, 2, 'left']],
      a: [[0, 1, 'down']],
      b: [[2, 0, 'up'], [0, 1, 'down']],
      c: [[2, 1, 'up'], [0, 2, 'down']],
      d: [[0, 0, 'down'], [2, 2, 'up']],
      e: [[0, 0, 'down'], [1, 2, 'left'], [2, 2, 'left']],
      donor: [['lift', 'm1'], [0, 1, 'down']],
      receiver: [[0, 1, 'down'], ['carry', 'm1', 2, 1]],
      'meta-a': [[0, 1, 'down'], [2, 2, 'left']],
      m2: [[0, 2, 'left'], [2, 0, 'right']],
      f1: [[0, 0, 'down'], [2, 1, 'up']],
      'full-house': [['lift', 'm2'], [1, 1, 'left'], [0, 1, 'down'], ['carry', 'm2', 0, 1]],
      k1: [[0, 1, 'down'], [2, 2, 'up']],
      k2: [[2, 0, 'up'], [0, 1, 'down'], [2, 2, 'up']],
      courier: [[0, 0, 'down'], [2, 2, 'up']],
      workshop: [[2, 0, 'up'], ['lift', 'courier'], [0, 1, 'left'], [0, 2, 'left']],
      // Exchange: West's corners and East's tiles swap places through the
      // inventory. Each solution lifts its own tiles (skipped when they are
      // gone already) and carries the other puzzle's in. (The parking cells
      // aren't needed here: the C key carries tiles straight in.) w2 is carried in as
      // a left + bottom corner, its stored solution.
      e1: [[0, 2, 'left'], [2, 0, 'up']],
      e2: [[0, 1, 'down'], [2, 0, 'right']],
      e3: [[0, 0, 'right'], [1, 2, 'left']],
      w1: [[0, 1, 'down'], [2, 2, 'up']],
      w2: [[2, 0, 'up'], [1, 2, 'down'], [0, 2, 'down'], [1, 2, 'left']],
      w3: [[0, 0, 'right']],
      west: [['lift', 'e1'], ['carry', 'w1', 1, 0], ['lift', 'e2'], ['carry', 'w2', 1, 1], ['lift', 'e3'], ['carry', 'w3', 2, 1]],
      east: [['lift', 'w1'], ['carry', 'e1', 1, 0], ['lift', 'w2'], ['carry', 'e2', 0, 0], ['lift', 'w3'], ['carry', 'e3', 0, 1]],
      exchange: [[2, 1, 'left'], [2, 2, 'left'], [1, 2, 'down'], [0, 2, 'down']],
      // Refit: Hub is a left + bottom corner (h2 solved as a corner), moved to [0,2].
      r1: [[1, 0, 'right'], [2, 2, 'up']],
      r2: [[0, 0, 'right'], [2, 1, 'up'], [0, 2, 'down']],
      h2: [[2, 0, 'right'], [0, 1, 'left'], [0, 2, 'left'], [0, 1, 'down']],
      hub: [[2, 2, 'left']],
      refit: [[1, 1, 'up'], ['carry', 'hub', 0, 2], [2, 2, 'up']],
      // Yard: lift the spare, carry Key into the gap, swap it into place.
      y1: [[1, 0, 0, 0], [1, 2, 0, 2]],
      y2: [[1, 0, 0, 1], [1, 1, 2, 2]],
      spare: [[0, 0, 'down'], [2, 2, 'up']],
      key: [[0, 1, 'down'], [2, 0, 'right']],
      yard: [[1, 2, 2, 2], [2, 0, 1, 2], ['lift', 'spare'], ['carry', 'key', 0, 0], [1, 1, 0, 0]],
      // The top: Key is gone already (in Yard) when Yard is solved first.
      top: [['lift', 'key'], [1, 1, 'down'], [1, 0, 'down'], [4, 1, 'up'], [2, 3, 'down'], [1, 3, 'down'],
        ['carry', 'courier', 3, 2], ['carry', 'spare', 3, 0], [0, 2, 2, 4]],
    },
    // The Colours level: tiles that change type. `id` is solved first (the colour the layer
    // above starts with), `id@colour` is the other colour.
    'colour-1': {
      a: [[2, 0, 1, 1], [2, 0, 'up']],
      'a@slide': [[0, 1, 2, 1], [1, 1, 'right'], [0, 1, 'down']],
      b: [[0, 2, 'left'], [1, 2, 'turn']],
      'b@slide': [[2, 0, 'up'], [1, 1, 'turn'], [1, 1, 'turn']],
      c: [[2, 0, 1, 2], [2, 0, 'up'], [0, 1, 1, 1]],
      'c@swap': [[2, 0, 1, 1], [2, 0, 'right']],
      'hue-1': [[0, 2, 0, 0], [0, 0, 1, 0], [0, 0, 'turn'], [0, 2, 'left']],
      d: [[1, 0, 0, 1], [2, 2, 'left'], [2, 1, 'up']],
      'd@swap': [[0, 1, 1, 2], [0, 1, 'down'], [2, 2, 'left'], [1, 0, 2, 1]],
      e: [[2, 0, 1, 0], [2, 1, 'up'], [2, 2, 0, 0], [2, 2, 'up']],
      'e@slide': [[2, 2, 2, 1], [1, 0, 'right'], [0, 2, 'left']],
      'hue-2': [[1, 1, 'left'], [1, 2, 1, 0], [1, 2, 'left']],
      'hue-2@slide': [[1, 1, 'down'], [0, 1, 2, 1], [0, 1, 'down'], ['resolve', 'd', 'swap']],
      f: [[0, 2, 'down'], [0, 1, 'turn']],
      'f@rotate': [[2, 1, 'turn'], [1, 1, 'turn'], [1, 1, 'turn']],
      g: [[2, 1, 'up'], [2, 2, 'left'], [1, 1, 'right'], [0, 1, 'down']],
      'g@slide': [[1, 0, 'turn'], [0, 1, 'left'], [0, 2, 'left']],
      'hue-3': [[0, 0, 'right'], [2, 2, 'turn'], ['resolve', 'g', 'slide'], [2, 2, 'up']],
      'hue-3@slide': [['resolve', 'g', 'slide'], [0, 0, 'down'], [1, 0, 'down'], [0, 2, 'down'], [1, 2, 'left'], [1, 1, 'left']],
      top: [[2, 0, 1, 2], [2, 0, 'right'], [1, 2, 0, 1], [0, 1, 2, 1], ['resolve', 'hue-2', 'slide'], [1, 2, 'turn']],
    },
    // The 3-layer Rotation level. (Pieces only turn; one 'turn' is a quarter.)
    'rotation-2': {
      a1: [[1, 0, 'turn'], [1, 2, 'turn']],
      a2: [[1, 0, 'turn'], [1, 1, 'turn'], [1, 1, 'turn']],
      a3: [[0, 1, 'turn'], [0, 1, 'turn'], [0, 1, 'turn'], [1, 0, 'turn'], [2, 0, 'turn']],
      spin: [[2, 1, 'turn'], [1, 1, 'turn'], [1, 1, 'turn'], [1, 2, 'turn']],
      b1: [[1, 0, 'turn'], [1, 0, 'turn'], [0, 1, 'turn'], [0, 1, 'turn'], [1, 1, 'turn'], [1, 2, 'turn']],
      b2: [[1, 0, 'turn'], [1, 2, 'turn'], [1, 2, 'turn'], [2, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn'], [2, 1, 'turn']],
      b3: [[0, 1, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [1, 2, 'turn'], [1, 2, 'turn']],
      detours: [[0, 1, 'turn'], [1, 1, 'turn'], [1, 1, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [2, 0, 'turn'], [2, 0, 'turn'], [2, 1, 'turn'], [2, 1, 'turn']],
      c3: [[0, 1, 'turn'], [0, 1, 'turn'], [0, 1, 'turn'], [1, 0, 'turn'], [2, 0, 'turn'], [2, 0, 'turn'], [2, 1, 'turn'], [2, 2, 'turn'], [2, 2, 'turn'], [2, 2, 'turn'], [1, 2, 'turn'], [1, 2, 'turn']],
      c1: [[0, 1, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [1, 2, 'turn'], [2, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn'], [2, 1, 'turn'], [2, 1, 'turn']],
      c2: [[1, 2, 'turn'], [1, 2, 'turn'], [1, 2, 'turn'], [2, 1, 'turn'], [2, 1, 'turn'], [2, 1, 'turn'], [1, 1, 'turn'], [0, 1, 'turn'], [0, 1, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn']],
      switchback: [[1, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [0, 0, 'turn'], [0, 0, 'turn'], [0, 1, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [1, 2, 'turn'], [2, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn']],
      top: [[1, 0, 'turn'], [1, 0, 'turn'], [0, 0, 'turn'], [0, 1, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [1, 2, 'turn'], [1, 2, 'turn']],
    },
    // The focus swap prototype. The top is never shown; it connects by itself
    // once its tiles are complete.
    'focus-3': {
      p: [[2, 1, 'left'], [2, 2, 'up'], [0, 1, 'down'], [0, 2, 'left'], [1, 1, 'down'], [0, 1, 'down']],
      p1: [[2, 2, 'up'], [1, 1, 'up'], [0, 0, 'down'], [1, 0, 'right']],
      p2: [[2, 2, 'left'], [0, 2, 'down'], [0, 0, 'right'], [0, 1, 'down']],
      a: [[2, 0, 'right'], [2, 1, 'right'], [2, 2, 'up'], [0, 0, 'down'], [1, 0, 'down'], [2, 0, 'right']],
      a1: [[0, 2, 'down'], [0, 0, 'down']],
      a2: [[1, 1, 'down'], [0, 0, 'right'], [1, 0, 'right']],
      r: [[2, 1, 'up'], [1, 0, 'down'], [0, 0, 'down'], [2, 0, 'right']],
      r1: [[1, 1, 'down'], [1, 2, 'left'], [1, 1, 'left'], [0, 1, 'down']],
      r2: [[1, 2, 'up'], [1, 1, 'right'], [2, 1, 'left'], [2, 2, 'left'], [2, 1, 'up']],
      g: [[2, 0, 'right'], [2, 1, 'right'], [0, 1, 'left'], [0, 0, 'down'], [1, 0, 'down'], [2, 0, 'right']],
      g1: [[0, 2, 'down'], [1, 2, 'left'], [1, 1, 'left']],
      g2: [[0, 0, 'right'], [0, 1, 'down'], [2, 0, 'right'], [0, 2, 'left']],
      top: [],
    },
    'rotation-1': {
      r1: [[1, 0, 'turn'], [1, 2, 'turn']],
      r2: [[1, 0, 'right']],
      r3: [[0, 1, 'turn'], [1, 1, 'turn']],
      // The overview: r2 and r3 are vertical, so turn each once.
      top: [[1, 1, 'turn'], [1, 2, 'turn']],
    },
  };
  // The Flow look levels (milestone 20): copies of the Rotation level and of the 3x3 level.
  C.DEBUG_SOLUTIONS['flow-light'] = C.DEBUG_SOLUTIONS['rotation-1'];
  // flow-juice: the 3x3 level plus the Rotation and Colours levels as tiles on its top.
  // Their puzzle ids carry a prefix there (see the end of js/levels.js), so their
  // solutions do too: `a1` -> `rot-a1`, `top` -> `rot-top`, `hue-2@slide` -> `col-hue-2@slide`.
  C.DEBUG_SOLUTIONS['flow-juice'] = Object.assign({}, C.DEBUG_SOLUTIONS['mini-basics']);
  [['rotation-2', 'rot-'], ['colour-1', 'col-']].forEach(([from, prefix]) => {
    Object.entries(C.DEBUG_SOLUTIONS[from]).forEach(([key, moves]) => {
      C.DEBUG_SOLUTIONS['flow-juice'][prefix + key] = moves.map((move) =>
        move[0] === 'resolve' ? ['resolve', prefix + move[1], move[2]] : move);
    });
  });

  // The new tiles on the top of flow-juice (see the end of js/levels.js).
  Object.assign(C.DEBUG_SOLUTIONS['flow-juice'], {
    // Two Ways got a third layer: the old tile is `two-ways-in`, Crossroads (`two-ways`) swaps
    // it into the middle row.
    'two-ways-in': C.DEBUG_SOLUTIONS['mini-basics']['two-ways'],
    'two-ways': [[2, 2, 1, 1], [0, 2, 1, 2]],
    // Gyre, a rotation tile: turns only (one 'turn' is a quarter).
    'gy-e1': [[1, 0, 'turn'], [1, 1, 'turn'], [1, 1, 'turn'], [0, 1, 'turn']],
    'gy-e2': [[0, 1, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [1, 2, 'turn']],
    'gy-s1': [[0, 1, 'turn'], [0, 1, 'turn'], [0, 2, 'turn'], [0, 2, 'turn'], [1, 2, 'turn'], [2, 2, 'turn'], [2, 2, 'turn'], [2, 1, 'turn']],
    'gy-s2': [[1, 0, 'turn'], [1, 0, 'turn'], [2, 0, 'turn'], [2, 0, 'turn'], [2, 1, 'turn'], [2, 1, 'turn']],
    'gy-eddy': [[1, 0, 'turn'], [1, 0, 'turn'], [1, 0, 'turn'], [2, 1, 'turn'], [2, 1, 'turn']],
    'gy-swirl': [[1, 1, 'turn'], [1, 1, 'turn'], [1, 2, 'turn']],
    gyre: [[1, 2, 'turn'], [1, 2, 'turn']],
    // Prism, a colour tile. The first solution of each puzzle is the colour its tile starts
    // in (green for the corners, blue for the bars); `@slide` / `@rotate` is the other one.
    'pr-q': [[1, 2, 'turn'], [2, 1, 'turn']],
    'pr-q@slide': [[2, 0, 'up'], [0, 2, 'left'], [1, 1, 'turn'], [1, 1, 'turn']],
    'pr-b': [[0, 0, 'down'], [2, 2, 'up'], [1, 1, 'turn']],
    'pr-b@rotate': [[0, 1, 'turn'], [2, 1, 'turn']],
    'pr-hub1': [[1, 2, 'turn'], [2, 1, 'turn']],
    'pr-hub1@slide': [['resolve', 'pr-q', 'slide'], [2, 0, 'up'], [0, 2, 'left']],
    'pr-hub2': [[0, 0, 'down'], [2, 2, 'up']],
    'pr-hub2@rotate': [['resolve', 'pr-b', 'rotate'], [0, 1, 'turn'], [2, 1, 'turn']],
    prism: [[1, 2, 'turn'], [2, 1, 'turn']],
    'prism@slide': [['resolve', 'pr-hub1', 'slide'], [2, 0, 'up'], [0, 2, 'left']],
    // Mini World, the top: one of several ways (the fewest moves). Turn the rotation tile, then
    // three swaps line the straights up round the swap tile in the middle.
    top: [[0, 2, 'turn'], [2, 2, 2, 0], [2, 0, 1, 2], [2, 3, 2, 1]],
  });

  // Remembers where every piece in the level starts (call once, before any
  // move), so a puzzle can be put back before its solution is played.
  // starts.homes remembers the puzzle each piece starts in (a meta tile can move to another one).
  C.recordStarts = function (level) {
    const starts = new Map(); // piece -> [row, col]
    starts.homes = new Map(); // piece -> the puzzle it starts in
    (function walk(puzzle) {
      puzzle.pieces.forEach((p) => {
        starts.set(p, [p.row, p.col]);
        starts.homes.set(p, puzzle);
        if (p.puzzle) walk(p.puzzle);
      });
    })(level.root);
    return starts;
  };

  // Puts every piece of the puzzle back in its starting cell, turned back to
  // its starting orientation (turning a tile back also turns its inside back).
  // A meta tile that was carried in from another puzzle goes back home to its
  // starting cell if that is empty, or else to the inventory (the puzzle's own
  // solution may carry it back in).
  function reset(level, puzzle, starts) {
    const foreign = puzzle.pieces.filter((p) => starts.homes && starts.homes.get(p) !== puzzle);
    foreign.forEach((p) => {
      puzzle.cells[p.row][p.col] = null;
      puzzle.pieces.splice(puzzle.pieces.indexOf(p), 1);
      const home = starts.homes.get(p);
      const [row, col] = starts.get(p);
      if (C.isEmpty(home, row, col)) {
        [p.row, p.col] = [row, col];
        home.cells[row][col] = p;
        home.pieces.push(p);
        return;
      }
      level.inventory[freeSlotOrBorrow(level.inventory)] = p;
    });
    if (foreign.length) C.relink(level); // tiles changed puzzle (only in meta levels)
    puzzle.pieces.forEach((p) => {
      while (p.turns !== 0) C.turnPiece(p);
    });
    puzzle.pieces.forEach((p) => (puzzle.cells[p.row][p.col] = null));
    puzzle.pieces.forEach((p) => {
      [p.row, p.col] = starts.get(p);
      puzzle.cells[p.row][p.col] = p;
    });
  }

  // Takes the tile with this id out of wherever it is (an inventory slot or
  // a puzzle on the board) and returns it, or null if it can't be found.
  function takeTile(level, id) {
    const slot = level.inventory.findIndex((t) => t && t.tileId === id);
    if (slot >= 0) {
      const tile = level.inventory[slot];
      level.inventory[slot] = null;
      return tile;
    }
    let found = null;
    (function walk(puzzle) {
      puzzle.pieces.forEach((p) => {
        if (found || !p.puzzle) return;
        if (p.tileId === id) {
          found = p;
          puzzle.cells[p.row][p.col] = null;
          puzzle.pieces.splice(puzzle.pieces.indexOf(p), 1);
        } else {
          walk(p.puzzle);
        }
      });
    })(level.root);
    return found;
  }

  // When all 3 inventory slots are full, the debug key borrows an extra slot
  // for a moment (a player would drop something first, or do things in
  // another order). tidy() gives borrowed slots back as soon as tiles leave:
  // it moves a tile from an extra slot into a free one of the 3, and drops
  // empty extra slots.
  function freeSlotOrBorrow(inventory) {
    const slot = C.freeSlot(inventory);
    return slot >= 0 ? slot : inventory.push(null) - 1;
  }
  function tidy(inventory) {
    while (inventory.length > C.INVENTORY_SLOTS) {
      const last = inventory.pop();
      if (!last) continue;
      const slot = C.freeSlot(inventory);
      if (slot < 0) { inventory.push(last); return; } // all 3 still full: keep the extra slot
      inventory[slot] = last;
    }
  }

  // Plays one stored move. Returns false if it isn't allowed.
  function play(level, puzzle, move, starts) {
    if (move[0] === 'resolve') {
      const tile = puzzle.pieces.find((p) => p.tileId === move[1]);
      if (!tile) return false;
      // A turned tile stays turned: solve its puzzle facing the stored way, then turn it back.
      const turns = tile.turns;
      C.debugSolve(level, tile.puzzle, starts, move[2]);
      while (tile.turns !== turns) C.turnPiece(tile);
      return true;
    }
    if (move[0] === 'lift') {
      const tile = puzzle.pieces.find((p) => p.tileId === move[1]);
      if (!tile) return true; // already gone: nothing to do
      const ok = C.liftTile(puzzle, tile, level.inventory, freeSlotOrBorrow(level.inventory)) >= 0;
      C.relink(level);
      return ok;
    }
    if (move[0] === 'carry') {
      const [, id, row, col] = move;
      const here = puzzle.pieces.find((p) => p.tileId === id);
      if (here && here.row === row && here.col === col) return true;
      if (!C.isEmpty(puzzle, row, col)) return false;
      const tile = takeTile(level, id);
      if (!tile) return false;
      // It goes through the inventory, like in the game (borrowing a slot if
      // all 3 are full, see freeSlotOrBorrow).
      const slot = freeSlotOrBorrow(level.inventory);
      level.inventory[slot] = tile;
      C.relink(level);
      // Complete it with its stored solution, so it has the shape this puzzle
      // needs (a meta tile can be solved into more than one shape).
      C.debugSolve(level, tile.puzzle, starts);
      tile.visited = true;
      const ok = !!C.dropTile(puzzle, level.inventory, slot, row, col);
      tidy(level.inventory); // give borrowed slots back
      C.relink(level);
      return ok;
    }
    const piece = C.inBounds(puzzle, move[0], move[1]) ? puzzle.cells[move[0]][move[1]] : null;
    if (!piece) return false;
    if (move[2] === 'turn') return C.rotatePiece(puzzle, piece);
    if (move.length === 3) return C.movePiece(puzzle, piece, move[2]);
    const other = C.inBounds(puzzle, move[2], move[3]) ? puzzle.cells[move[2]][move[3]] : null;
    return C.swapPieces(puzzle, piece, other);
  }

  // Completes a puzzle and everything inside it (see the top of this file).
  // Throws an error naming the puzzle if a stored solution doesn't work.
  //   level  - from C.loadLevel
  //   starts - from C.recordStarts
  //   colour - optional: play the other solution `id@colour` (or `id@shape`) instead
  C.debugSolve = function (level, puzzle, starts, colour) {
    const solutions = C.DEBUG_SOLUTIONS[level.id] || {};
    const id = puzzle === level.root ? 'top' : level.tileOf.get(puzzle).tileId;
    // If this puzzle's tile has been turned, turn it back first, so the
    // puzzle faces the way its stored solution expects.
    const tile = level.tileOf.get(puzzle);
    if (tile) while (tile.turns !== 0) C.turnPiece(tile);
    reset(level, puzzle, starts);
    // Linked boxes open once their puzzle is complete, so complete that first.
    puzzle.pieces.forEach((p) => {
      if (!p.box) return;
      C.debugSolve(level, p.source, starts);
      level.tileOf.get(p.source).visited = true;
    });
    puzzle.pieces.forEach((p) => {
      if (!p.puzzle) return;
      C.debugSolve(level, p.puzzle, starts);
      p.visited = true;
    });
    // Every tile is solved now, so every lock opens (the C key ignores the order the player needs).
    C.updateLocks(puzzle);
    const moves = solutions[colour ? id + '@' + colour : id];
    if (!moves) throw new Error('debug: no stored solution for puzzle "' + id + '"');
    moves.forEach((move, n) => {
      if (!play(level, puzzle, move, starts)) throw new Error('debug: move ' + (n + 1) + ' of puzzle "' + id + '" (' + JSON.stringify(move) + ') is not allowed');
    });
  };

  // The C key (only in the browser, not in the tests).
  if (!DEBUG_KEYS || typeof document === 'undefined' || !C.game) return;
  const game = C.game;
  // Each level set has its own level, so starting cells are recorded per
  // level, as soon as the menu opens it for the first time (before the
  // player can move anything in it).
  const startsOf = new Map(); // level -> C.recordStarts(level)
  const original = game.play;
  game.play = function (set) {
    original(set);
    if (!startsOf.has(game.level)) startsOf.set(game.level, C.recordStarts(game.level));
  };
  // Which stored solution the C key plays next. A puzzle can have more than one:
  // `id@colour` or `id@shape` (e.g. `top@top+left`). If the puzzle is solved right now,
  // pressing C goes on to the next way (and round again), as a player would re-solve it.
  function nextSolution(level, puzzle) {
    const id = puzzle === level.root ? 'top' : level.tileOf.get(puzzle).tileId;
    const others = Object.keys(C.DEBUG_SOLUTIONS[level.id] || {}).filter((k) => k.startsWith(id + '@')).map((k) => k.slice(id.length + 1));
    const now = C.getConnections(puzzle).valid;
    if (!others.length || !now.length) return undefined;
    const isNow = (other) => now.some((n) => n.type === other || n.points.join('+') === other);
    const order = [undefined, ...others];
    return order[(others.findIndex(isNow) + 2) % order.length];
  }
  // The T key, on the goal layer: awards the next trophy, to see the animations.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 't' && e.key !== 'T') return;
    if (game.busy || game.inMenu || e.ctrlKey || e.metaKey || e.altKey) return;
    game.debugTrophy();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'c' && e.key !== 'C') return;
    if (game.busy || game.inMenu || e.ctrlKey || e.metaKey || e.altKey) return;
    try {
      C.debugSolve(game.level, game.puzzle, startsOf.get(game.level), nextSolution(game.level, game.puzzle));
    } catch (err) {
      console.error(err.message);
    }
    // A meta tile may have moved between puzzles: game.refresh() redraws the board and the inventory.
    game.afterMove(game.refresh());
  });
})(window.Circuit);
