// Level data, in the "Level file format" from the design document.
// Kept as a JS file (not .json) so the game runs by opening index.html directly,
// but every level is written exactly like the JSON in the design doc.
//
// A level has:
//   id          - a name for the level
//   set         - the level set it belongs to: '5x5', '3x3' or 'rotation' (one button
//                 each in the main menu, see C.menuItems in js/flow.js)
//   firstPuzzle - the id of the sub-puzzle the game opens on
//   puzzle      - the top layer (layer 3 in level 1, whose tiles are whole
//                 overviews; layer 5 in the 3x3 level)
// A puzzle has a `name` (shown above the grid), `points`, `blocked` and
// `cells`, and a `size` (3 for a 3x3 grid; left out, it is 5). Each cell holds either a `piece` (a piece name from js/pieces.js)
// or a whole `puzzle` with an `id`.
// Typed connectors: `types` gives each connection point a type, e.g.
// types: { left: 'swap', bottom: 'swap' }. A point left out is a 'slide' point.
// A connection only joins points of the same type, and a tile takes the type
// of the points its puzzle joins: swap points make it a swap tile one layer up.
// A piece cell can have type: 'swap' or 'rotate' (left out, the piece slides).
// A tile never has a type written on it.
// Rows and columns run from 0 at the top left (0-4 in a 5x5 grid, 0-2 in 3x3).
window.Circuit = window.Circuit || {};

window.Circuit.LEVELS = [
  {
    id: 'level-1',
    set: '5x5',
    firstPuzzle: 'a',
    puzzle: {
      name: 'Level 1',
      // Layer 3. Its tiles are whole overviews: two regular ones that slide
      // (overview-1, the one the game starts in, and overview-3) and two swap
      // overviews (overview-2 and overview-4). The plain pieces here slide.
      // Connecting this layer does nothing yet.
      //
      //   row 0:  1  #  #  4  #        1 = overview-1 (left + right)
      //   row 1:  #  #  #  .  #        2 = overview-2 (swap, left + bottom)
      //   row 2:  -  |  #  |  -        3 = overview-3 (top + right)
      //   row 3:  #  .  2  .  #        4 = overview-4 (swap, right + bottom)
      //   row 4:  #  3  #  ┘  #        # = blocked
      //
      // The trick: overview-1 starts in a pocket of blocked cells, so it can
      // never slide out. The path needs it (it is the third straight), so a
      // swap overview has to swap places with it. The solution (5 moves):
      //   1. overview-2 swaps with overview-1: overview-1 lands at [3, 2],
      //      and overview-2 goes into the pocket.
      //   2. overview-2 swaps with the vertical straight at [2, 1], so the
      //      straight ends up in the pocket instead.
      //   3. overview-4 swaps with the vertical straight at [2, 3].
      //   4. overview-3 slides up into [3, 1].
      //   5. the corner at [4, 3] slides up into [3, 3].
      // The path then runs: left - [2, 1] down - [3, 1] right - [3, 2] -
      // [3, 3] up - [2, 3] right - right.
      points: ['left', 'right'],
      blocked: [[0, 1], [0, 2], [0, 4], [1, 0], [1, 1], [1, 2], [1, 4], [2, 2], [3, 0], [3, 4], [4, 0], [4, 2], [4, 4]],
      cells: [
        {
          at: [0, 0],
          id: 'overview-1',
          puzzle: {
            name: 'First Circuit',
            // The overview. The blocked cell right of tile a means a straight `a`
            // leads nowhere: the path has to turn down. So the player solves `a` as
            // a straight first (its easiest shape, 3 moves), finds it stuck against
            // the blocked cell, and goes back to re-solve it as a left + bottom
            // corner (5 moves). The path then runs along row 3 and up to the right:
            //
            //   row 2:  a  #  .  .  g        a = left+bottom   g = bottom+right
            //   row 3:  b  c  d  e  f        b = top+right     f = left+top
            //                                c, d, e = left+right
            //
            // Tiles c, d and e start one cell off row 3, so each must be powered
            // before it can slide into place. The sub-puzzles get harder in path
            // order (fewest moves): a 3, b 3, c 4, d 4, e 5, f 5, g 6.
            points: ['left', 'right'],
            blocked: [[2, 1]],
            cells: [
              {
                at: [2, 0],
                id: 'a',
                // The first puzzle the player sees, kept simple.
                // Easiest: slide the three straights in row 1 down -> left + right (3 moves).
                // Harder: left + bottom with the corner and the two vertical straights
                // (the straight at [1, 1] down, the corner right then up, both
                // vertical straights left: 5 moves). The overview needs this one.
                puzzle: {
                  name: 'First Light',
                  points: ['left', 'right', 'bottom'],
                  blocked: [],
                  cells: [
                    { at: [2, 0], piece: 'straight-h' },
                    { at: [2, 4], piece: 'straight-h' },
                    { at: [1, 1], piece: 'straight-h' },
                    { at: [1, 2], piece: 'straight-h' },
                    { at: [1, 3], piece: 'straight-h' },
                    { at: [3, 1], piece: 'corner-bottom-left' },
                    { at: [3, 3], piece: 'straight-v' },
                    { at: [4, 3], piece: 'straight-v' },
                  ],
                },
              },
              {
                at: [3, 0],
                id: 'b',
                // New idea: a tile that is a corner. No blocked cells.
                // Top + right in 3 moves: the straight at [1, 1] right, the corner
                // up, the straight at [3, 3] up.
                puzzle: {
                  name: 'Corner',
                  points: ['top', 'right'],
                  blocked: [],
                  cells: [
                    { at: [0, 2], piece: 'straight-v' },
                    { at: [1, 1], piece: 'straight-v' },
                    { at: [3, 2], piece: 'corner-top-right' },
                    { at: [3, 3], piece: 'straight-h' },
                    { at: [2, 4], piece: 'straight-h' },
                  ],
                },
              },
              {
                at: [4, 1],
                id: 'c',
                // New idea: a piece in the way. A vertical straight blocks the
                // middle of row 2. Left + right in 4 moves: the vertical at [2, 2]
                // down, the straight at [2, 3] left, the straights at [1, 3] down
                // and [3, 1] up.
                puzzle: {
                  name: 'In the Way',
                  points: ['top', 'left', 'right'],
                  blocked: [[1, 1], [3, 3]],
                  cells: [
                    { at: [0, 2], piece: 'straight-v' },
                    { at: [1, 2], piece: 'straight-v' },
                    { at: [2, 2], piece: 'straight-v' },
                    { at: [2, 0], piece: 'straight-h' },
                    { at: [3, 1], piece: 'straight-h' },
                    { at: [2, 3], piece: 'straight-h' },
                    { at: [1, 3], piece: 'straight-h' },
                    { at: [2, 4], piece: 'straight-h' },
                  ],
                },
              },
              {
                at: [2, 2],
                id: 'd',
                // New idea: a detour. The centre is blocked, so the path goes over
                // the top. Left + right in 4 moves: the corner at [0, 0] down, the
                // straights at [0, 2] and [0, 3] down, the corner at [3, 4] up.
                puzzle: {
                  name: 'Detour',
                  points: ['left', 'right'],
                  blocked: [[2, 2]],
                  cells: [
                    { at: [2, 0], piece: 'corner-left-top' },
                    { at: [0, 0], piece: 'corner-right-bottom' },
                    { at: [1, 1], piece: 'straight-h' },
                    { at: [0, 2], piece: 'straight-h' },
                    { at: [0, 3], piece: 'straight-h' },
                    { at: [1, 4], piece: 'corner-bottom-left' },
                    { at: [3, 4], piece: 'corner-top-right' },
                  ],
                },
              },
              {
                at: [4, 3],
                id: 'e',
                // A longer detour: [2, 1] is blocked, so the path dips into row 3
                // and comes back up. Left + right in 5 moves: the corner at [4, 0]
                // up, the straight at [4, 1] up, the corner at [3, 3] left, the
                // corner at [1, 2] down, the straight at [1, 3] down.
                puzzle: {
                  name: 'Long Detour',
                  points: ['left', 'right', 'bottom'],
                  blocked: [[2, 1]],
                  cells: [
                    { at: [2, 0], piece: 'corner-bottom-left' },
                    { at: [4, 0], piece: 'corner-top-right' },
                    { at: [4, 1], piece: 'straight-h' },
                    { at: [3, 3], piece: 'corner-left-top' },
                    { at: [1, 2], piece: 'corner-right-bottom' },
                    { at: [1, 3], piece: 'straight-h' },
                    { at: [2, 4], piece: 'straight-h' },
                    { at: [4, 2], piece: 'straight-v' },
                  ],
                },
              },
              {
                at: [3, 4],
                id: 'f',
                // A corner with a piece in the way. Left + top in 5 moves: the
                // vertical at [2, 2] down, the straight at [3, 1] up, the corner at
                // [2, 3] left, the vertical at [1, 3] left, the vertical at [0, 0]
                // right twice.
                puzzle: {
                  name: 'Blocked Corner',
                  points: ['left', 'top'],
                  blocked: [[1, 1], [3, 3]],
                  cells: [
                    { at: [2, 0], piece: 'straight-h' },
                    { at: [3, 1], piece: 'straight-h' },
                    { at: [2, 2], piece: 'straight-v' },
                    { at: [2, 3], piece: 'corner-left-top' },
                    { at: [1, 3], piece: 'straight-v' },
                    { at: [0, 0], piece: 'straight-v' },
                  ],
                },
              },
              {
                at: [2, 4],
                id: 'g',
                // The last one, and the hardest: the order of moves matters.
                // Bottom + right in 6 moves: the vertical at [2, 3] up, the
                // straight at [2, 2] right, the corner at [1, 1] right then down,
                // the verticals at [3, 1] and [4, 1] right.
                puzzle: {
                  name: 'Order Matters',
                  points: ['bottom', 'right'],
                  blocked: [[2, 1], [3, 3]],
                  cells: [
                    { at: [4, 1], piece: 'straight-v' },
                    { at: [3, 1], piece: 'straight-v' },
                    { at: [1, 1], piece: 'corner-right-bottom' },
                    { at: [2, 3], piece: 'straight-v' },
                    { at: [2, 2], piece: 'straight-h' },
                    { at: [2, 4], piece: 'straight-h' },
                  ],
                },
              },
            ],
          },
        },
        {
          at: [3, 2],
          id: 'overview-2',
          // The first swap overview: its points are swap points, so it swaps
          // in layer 3 once connected. Its sub-puzzles have swap points too,
          // and every piece inside swaps.
          puzzle: {
            name: 'Swap Circuit',
            // Swapping never fills an empty cell, so the occupied cells are
            // the route: left along row 2, down at [2, 3], back left along
            // row 3 and down to the bottom point:
            //
            //   row 2:  h  i  j  k  .       start: the tiles in a row,
            //   row 3:  .  .  -  l  .       two plain straights below
            //   row 4:  .  .  -  .  .
            //
            // Each tile has one shape the route needs: h a left + bottom
            // corner at [2, 3], i a left + top corner at [3, 3], j a right +
            // bottom corner at [3, 2], k a vertical straight at [4, 2], and
            // l and the two plain straights fill [2, 0] to [2, 2].
            // The twist: tile h's easiest shape is a straight (1 swap), but
            // with h as a straight there is no corner for [2, 3], so the
            // player goes back and re-solves h as a corner (3 swaps).
            // Fewest swaps here: 4. The sub-puzzles get harder in order:
            // h 1 (corner 3), i 2, j 3, k 3, l 5.
            points: ['left', 'bottom'],
            types: { left: 'swap', bottom: 'swap' },
            blocked: [],
            cells: [
              {
                at: [2, 0],
                id: 'h',
                // New idea: swapping. A vertical straight breaks row 2.
                // Easiest: swap it with the straight below -> left + right (1 swap).
                // Harder: left + bottom down column 2. Swap the vertical in the
                // middle with the corner at the top, then the vertical (now at
                // [0, 2]) with the straight at [3, 2], then the straight at
                // [4, 2] with the vertical in the corner (3 swaps).
                // The swap overview needs the corner.
                puzzle: {
                  name: 'Two Ways',
                  points: ['left', 'right', 'bottom'],
                  types: { left: 'swap', right: 'swap', bottom: 'swap' },
                  blocked: [],
                  cells: [
                    { at: [2, 0], piece: 'straight-h', type: 'swap' },
                    { at: [2, 1], piece: 'straight-h', type: 'swap' },
                    { at: [2, 2], piece: 'straight-v', type: 'swap' },
                    { at: [2, 3], piece: 'straight-h', type: 'swap' },
                    { at: [2, 4], piece: 'straight-h', type: 'swap' },
                    { at: [3, 2], piece: 'straight-h', type: 'swap' },
                    { at: [4, 2], piece: 'straight-h', type: 'swap' },
                    { at: [0, 2], piece: 'corner-bottom-left', type: 'swap' },
                    { at: [0, 0], piece: 'straight-v', type: 'swap' },
                  ],
                },
              },
              {
                at: [2, 1],
                id: 'i',
                // New idea: three pieces in a ring. Each of [2, 1], [2, 2] and
                // [1, 2] holds the piece another one needs, so one swap is not
                // enough. Left + top in 2 swaps: [2, 1] with [2, 2], then
                // [2, 2] with [1, 2].
                puzzle: {
                  name: 'Round Trip',
                  points: ['left', 'top'],
                  types: { left: 'swap', top: 'swap' },
                  blocked: [],
                  cells: [
                    { at: [2, 0], piece: 'straight-h', type: 'swap' },
                    { at: [2, 1], piece: 'straight-v', type: 'swap' },
                    { at: [2, 2], piece: 'straight-h', type: 'swap' },
                    { at: [1, 2], piece: 'corner-left-top', type: 'swap' },
                    { at: [0, 2], piece: 'straight-v', type: 'swap' },
                  ],
                },
              },
              {
                at: [2, 2],
                id: 'j',
                // New idea: spare parts. The pieces in the far corners are
                // spares to swap in. Right + bottom in 3 swaps: the vertical
                // at [2, 4] with the straight at [3, 2], the two corners, then
                // the corner (now at [4, 2]) with the vertical at [0, 0].
                puzzle: {
                  name: 'Spare Parts',
                  points: ['right', 'bottom'],
                  types: { right: 'swap', bottom: 'swap' },
                  blocked: [],
                  cells: [
                    { at: [2, 4], piece: 'straight-v', type: 'swap' },
                    { at: [2, 3], piece: 'straight-h', type: 'swap' },
                    { at: [2, 2], piece: 'corner-left-top', type: 'swap' },
                    { at: [3, 2], piece: 'straight-h', type: 'swap' },
                    { at: [4, 2], piece: 'corner-right-bottom', type: 'swap' },
                    { at: [0, 0], piece: 'straight-v', type: 'swap' },
                    { at: [0, 4], piece: 'straight-h', type: 'swap' },
                    { at: [4, 0], piece: 'straight-h', type: 'swap' },
                  ],
                },
              },
              {
                at: [2, 3],
                id: 'k',
                // New idea: a gap stays a gap. Nothing can swap into the empty
                // centre, so the path winds round it to the left:
                //   [0, 2] down, [1, 2] left+top, [1, 1] right+bottom, [2, 1]
                //   down, [3, 1] top+right, [3, 2] left+bottom, [4, 2] down.
                // Top + bottom in 3 swaps: [1, 2] with [2, 1], [1, 2] with
                // [3, 1], [3, 1] with [3, 2].
                puzzle: {
                  name: 'Mind the Gap',
                  points: ['top', 'bottom'],
                  types: { top: 'swap', bottom: 'swap' },
                  blocked: [],
                  cells: [
                    { at: [0, 2], piece: 'straight-v', type: 'swap' },
                    { at: [1, 2], piece: 'straight-v', type: 'swap' },
                    { at: [1, 1], piece: 'corner-right-bottom', type: 'swap' },
                    { at: [2, 1], piece: 'corner-bottom-left', type: 'swap' },
                    { at: [3, 1], piece: 'corner-left-top', type: 'swap' },
                    { at: [3, 2], piece: 'corner-top-right', type: 'swap' },
                    { at: [4, 2], piece: 'straight-v', type: 'swap' },
                    { at: [0, 0], piece: 'straight-v', type: 'swap' },
                  ],
                },
              },
              {
                at: [3, 3],
                id: 'l',
                // The last one, and the hardest: everything at once. The
                // centre is blocked and [3, 2] is a gap, so the bottom route is
                // a dead end and the path goes over the top:
                //   [2, 0], [2, 1] left+top, [1, 1] right+bottom, [1, 2],
                //   [1, 3] left+bottom, [2, 3] top+right, [2, 4].
                // Left + right in 5 swaps: [2, 0] with [3, 1], [2, 1] with
                // [1, 3], [1, 1] with [1, 2], [2, 1] with [2, 3], [2, 3] with [2, 4].
                puzzle: {
                  name: 'Shuffle',
                  points: ['left', 'right'],
                  types: { left: 'swap', right: 'swap' },
                  blocked: [[2, 2]],
                  cells: [
                    { at: [2, 0], piece: 'straight-v', type: 'swap' },
                    { at: [2, 1], piece: 'corner-bottom-left', type: 'swap' },
                    { at: [1, 1], piece: 'straight-h', type: 'swap' },
                    { at: [1, 2], piece: 'corner-right-bottom', type: 'swap' },
                    { at: [1, 3], piece: 'straight-h', type: 'swap' },
                    { at: [2, 3], piece: 'corner-left-top', type: 'swap' },
                    { at: [2, 4], piece: 'corner-top-right', type: 'swap' },
                    { at: [3, 1], piece: 'straight-h', type: 'swap' },
                    { at: [3, 3], piece: 'straight-v', type: 'swap' },
                  ],
                },
              },
              { at: [3, 2], piece: 'straight-h', type: 'swap' },
              { at: [4, 2], piece: 'straight-h', type: 'swap' },
            ],
          },
        },
        {
          at: [4, 1],
          id: 'overview-3',
          puzzle: {
            name: 'Turning Point',
            // The second regular overview: everything slides. The path runs
            // from the top point down column 2 and turns right along row 2:
            //
            //   row 0:  .  p  .  .  .       p = top+bottom    m = top+right
            //   row 1:  .  #  .  |  o       n, o = left+right
            //   row 2:  .  .  .  .  .       | = a plain vertical straight
            //   row 3:  .  .  m  n  #
            //
            // Solution (5 slides): p right, the straight left, m up, n up,
            // o down. The twist: tile m's easiest shape is a vertical straight
            // (3 moves), but this overview has no other corner, so the path
            // can't turn unless m is re-solved as a top + right corner
            // (6 moves). Sub-puzzles (fewest moves): m 3 (corner 6), n 5,
            // o 6, p 7.
            points: ['top', 'right'],
            blocked: [[1, 1], [3, 4]],
            cells: [
              {
                at: [3, 2],
                id: 'm',
                // A twist like tile a. Easiest: three verticals slide in under
                // the two at the top -> top + bottom (3 moves).
                // Harder: top + right. The corner at [3, 3] left then up into
                // [2, 2], the straight at [0, 4] down twice, the vertical at
                // [2, 3] down out of the way, the straight at [1, 3] down
                // (6 moves). The overview needs the corner.
                puzzle: {
                  name: 'Change of Course',
                  points: ['top', 'right', 'bottom'],
                  blocked: [[1, 1], [3, 4]],
                  cells: [
                    { at: [0, 2], piece: 'straight-v' },
                    { at: [1, 2], piece: 'straight-v' },
                    { at: [2, 1], piece: 'straight-v' },
                    { at: [3, 1], piece: 'straight-v' },
                    { at: [4, 3], piece: 'straight-v' },
                    { at: [3, 3], piece: 'corner-top-right' },
                    { at: [1, 3], piece: 'straight-h' },
                    { at: [0, 4], piece: 'straight-h' },
                    { at: [2, 3], piece: 'straight-v' },
                  ],
                },
              },
              {
                at: [3, 3],
                id: 'n',
                // A piece in the way that has to go the long way round: the
                // vertical in the middle can't go up or down. Left + right in
                // 5 moves: the vertical left then up, the straights at [1, 2]
                // down, [3, 1] up and [3, 3] up.
                puzzle: {
                  name: 'Make Way',
                  points: ['left', 'right'],
                  blocked: [[3, 2], [0, 1], [0, 3]],
                  cells: [
                    { at: [2, 0], piece: 'straight-h' },
                    { at: [2, 4], piece: 'straight-h' },
                    { at: [2, 2], piece: 'straight-v' },
                    { at: [1, 2], piece: 'straight-h' },
                    { at: [3, 1], piece: 'straight-h' },
                    { at: [3, 3], piece: 'straight-h' },
                    { at: [0, 2], piece: 'straight-v' },
                  ],
                },
              },
              {
                at: [1, 4],
                id: 'o',
                // A detour over the top, where the order matters. Left + right
                // in 6 moves: the corner at [0, 0] down, the straight at
                // [0, 1] down, the vertical at [1, 2] up out of the way, the
                // straight at [1, 3] left, then the corner at [0, 4] down and left.
                puzzle: {
                  name: 'Over the Top',
                  points: ['left', 'right'],
                  blocked: [[2, 1], [2, 2], [3, 1]],
                  cells: [
                    { at: [2, 0], piece: 'corner-left-top' },
                    { at: [0, 0], piece: 'corner-right-bottom' },
                    { at: [0, 1], piece: 'straight-h' },
                    { at: [1, 2], piece: 'straight-v' },
                    { at: [1, 3], piece: 'straight-h' },
                    { at: [0, 4], piece: 'corner-bottom-left' },
                    { at: [2, 3], piece: 'corner-top-right' },
                    { at: [2, 4], piece: 'straight-h' },
                  ],
                },
              },
              {
                at: [0, 1],
                id: 'p',
                // The hardest sliding one: a winding road round the blocked
                // centre, through [1, 2], [1, 1], column 1 and [3, 2]. Top +
                // bottom in 7 moves: the corner at [1, 3] left, the straight at
                // [1, 1] left out of the way, the corner at [0, 1] down, the
                // vertical at [3, 0] up and right, the corner at [4, 1] up, the
                // corner at [3, 3] left.
                puzzle: {
                  name: 'Winding Road',
                  points: ['top', 'bottom'],
                  blocked: [[2, 2]],
                  cells: [
                    { at: [0, 2], piece: 'straight-v' },
                    { at: [1, 3], piece: 'corner-left-top' },
                    { at: [0, 1], piece: 'corner-right-bottom' },
                    { at: [1, 1], piece: 'straight-h' },
                    { at: [3, 0], piece: 'straight-v' },
                    { at: [4, 1], piece: 'corner-top-right' },
                    { at: [3, 3], piece: 'corner-bottom-left' },
                    { at: [4, 2], piece: 'straight-v' },
                  ],
                },
              },
              { at: [1, 3], piece: 'straight-v' },
            ],
          },
        },
        {
          at: [0, 3],
          id: 'overview-4',
          // The second swap overview.
          puzzle: {
            name: 'Swap Back',
            // The route is the occupied cells: from the right point left
            // along row 2, turning down column 2:
            //
            //   row 2:  .  .  r  t  s       start
            //   row 3:  .  .  q  .  .       - = a plain straight
            //   row 4:  .  .  -  .  .
            //
            // It needs q as a right + bottom corner at [2, 2], r and the plain
            // straight in row 2, and s and t (top + bottom) down column 2.
            // Solution (3 swaps): s with r, then s (now at [2, 2]) with q,
            // then t with the plain straight.
            // The twist: tile q's easiest shape is a straight (3 swaps), but
            // then there is no corner at all, so q is re-solved as a right +
            // bottom corner (4 swaps). Sub-puzzles: q 3 (corner 4), r 3, s 4, t 5.
            points: ['right', 'bottom'],
            types: { right: 'swap', bottom: 'swap' },
            blocked: [],
            cells: [
              {
                at: [3, 2],
                id: 'q',
                // A twist like tile h. Easiest: left + right, swapping the two
                // verticals and the corner in row 2 for straights (3 swaps).
                // Harder: right + bottom, with the corner from [0, 0] in the
                // middle and the verticals moved down column 2 (4 swaps).
                // The overview needs the corner.
                puzzle: {
                  name: 'Second Thoughts',
                  points: ['left', 'right', 'bottom'],
                  types: { left: 'swap', right: 'swap', bottom: 'swap' },
                  blocked: [],
                  cells: [
                    { at: [2, 0], piece: 'straight-v', type: 'swap' },
                    { at: [2, 1], piece: 'straight-v', type: 'swap' },
                    { at: [2, 2], piece: 'straight-h', type: 'swap' },
                    { at: [2, 3], piece: 'corner-left-top', type: 'swap' },
                    { at: [2, 4], piece: 'straight-h', type: 'swap' },
                    { at: [3, 2], piece: 'straight-h', type: 'swap' },
                    { at: [4, 2], piece: 'straight-h', type: 'swap' },
                    { at: [0, 0], piece: 'corner-right-bottom', type: 'swap' },
                    { at: [0, 4], piece: 'straight-h', type: 'swap' },
                  ],
                },
              },
              {
                at: [2, 2],
                id: 'r',
                // Two routes round the blocked centre, but only the bottom one
                // has the pieces it needs (the top row is spares). Left + right
                // in 3 swaps: three corners in a ring ([2, 1] with [3, 1], then
                // [2, 1] with [3, 3]) and the vertical at [3, 2] with the
                // straight at [1, 2].
                puzzle: {
                  name: 'Two Roads',
                  points: ['left', 'right'],
                  types: { left: 'swap', right: 'swap' },
                  blocked: [[2, 2]],
                  cells: [
                    { at: [2, 0], piece: 'straight-h', type: 'swap' },
                    { at: [2, 1], piece: 'corner-top-right', type: 'swap' },
                    { at: [3, 1], piece: 'corner-left-top', type: 'swap' },
                    { at: [3, 2], piece: 'straight-v', type: 'swap' },
                    { at: [3, 3], piece: 'corner-bottom-left', type: 'swap' },
                    { at: [2, 3], piece: 'corner-right-bottom', type: 'swap' },
                    { at: [2, 4], piece: 'straight-h', type: 'swap' },
                    { at: [1, 1], piece: 'straight-v', type: 'swap' },
                    { at: [1, 2], piece: 'straight-h', type: 'swap' },
                    { at: [1, 3], piece: 'straight-v', type: 'swap' },
                  ],
                },
              },
              {
                at: [2, 4],
                id: 's',
                // A long way down with two gaps ([1, 2] and [3, 2]): the path
                // zigzags left, across row 2, and back. Top + bottom in 4
                // swaps, two rings of three: [0, 2] with [2, 1], [1, 1] with
                // [2, 2], [0, 2] with [2, 3], [1, 1] with [4, 2].
                puzzle: {
                  name: 'Long Way Down',
                  points: ['top', 'bottom'],
                  types: { top: 'swap', bottom: 'swap' },
                  blocked: [],
                  cells: [
                    { at: [0, 2], piece: 'corner-top-right', type: 'swap' },
                    { at: [0, 1], piece: 'corner-right-bottom', type: 'swap' },
                    { at: [1, 1], piece: 'straight-h', type: 'swap' },
                    { at: [2, 1], piece: 'corner-bottom-left', type: 'swap' },
                    { at: [2, 2], piece: 'corner-right-bottom', type: 'swap' },
                    { at: [2, 3], piece: 'corner-left-top', type: 'swap' },
                    { at: [3, 3], piece: 'straight-v', type: 'swap' },
                    { at: [4, 3], piece: 'corner-left-top', type: 'swap' },
                    { at: [4, 2], piece: 'straight-v', type: 'swap' },
                  ],
                },
              },
              {
                at: [2, 3],
                id: 't',
                // The last one: the zigzag the other way, with spares in two
                // corners. Top + bottom in 5 swaps: a ring of four ([0, 2] with
                // [1, 3], [2, 3] and [2, 1] in turn) and a ring of three
                // ([2, 2] with [3, 1], then [3, 1] with [4, 2]).
                puzzle: {
                  name: 'Every Trick',
                  points: ['top', 'bottom'],
                  types: { top: 'swap', bottom: 'swap' },
                  blocked: [],
                  cells: [
                    { at: [0, 2], piece: 'straight-v', type: 'swap' },
                    { at: [0, 3], piece: 'corner-bottom-left', type: 'swap' },
                    { at: [1, 3], piece: 'corner-left-top', type: 'swap' },
                    { at: [2, 3], piece: 'corner-right-bottom', type: 'swap' },
                    { at: [2, 2], piece: 'corner-bottom-left', type: 'swap' },
                    { at: [2, 1], piece: 'corner-top-right', type: 'swap' },
                    { at: [3, 1], piece: 'straight-h', type: 'swap' },
                    { at: [4, 1], piece: 'corner-top-right', type: 'swap' },
                    { at: [4, 2], piece: 'straight-v', type: 'swap' },
                    { at: [0, 0], piece: 'straight-h', type: 'swap' },
                    { at: [4, 4], piece: 'corner-left-top', type: 'swap' },
                  ],
                },
              },
              { at: [4, 2], piece: 'straight-h', type: 'swap' },
            ],
          },
        },
        // Plain pieces in layer 3 (they slide).
        { at: [2, 0], piece: 'straight-h' },
        { at: [2, 1], piece: 'straight-v' },
        { at: [2, 3], piece: 'straight-v' },
        { at: [2, 4], piece: 'straight-h' },
        { at: [4, 3], piece: 'corner-left-top' },
      ],
    },
  },
  // ---------------------------------------------------------------------------
  // The Mini level, redesigned (2026-12-04): easier, and sliding only until
  // layer 4. Three 3x3 layers teach the core mechanic, going back and forth
  // between layers to make different shapes; layer 4 is a 5x5 grid and
  // introduces the swap tiles (amber), whose insides go all the way down.
  //
  //   layer 4  Mini World    5x5  slide tiles `layer-3` and `blockade`, swap tiles `two-ways`, `swap-3`
  //   layer 3  Mini Level 1  3x3  the overviews `mini-1`, `mini-2`, `mini-3`
  //            Swap Tower    3x3  (inside `swap-3`) the overviews `so-1`, `so-2`
  //            Blockade      5x5  (inside `blockade`, slide) the overviews `k1`, `k2`
  //            Two Ways      3x3  (the swap tile `two-ways`, with x1-x3 one layer below)
  //   layer 2  overviews     3x3  `mini-1` (a-c), `mini-2` (d-f), `mini-3` (g, h)
  //                               `so-1` (s1, s2), `so-2` (s3, s4, s5), `x1`-`x3` (Two Ways), `k1` (a1, a2), `k2` (a3, a4)
  //   layer 1  sub-puzzles   3x3  a to h (straights and corners only), a1 to a4 (blockade, slide), s1 to s5 (swaps)
  //
  // The back-and-forth idea, in three steps:
  //   - `b` (in mini-1): a tile only slides while it is powered, so you solve
  //     it to move it; its easy shape (vertical) is the wrong one for where
  //     it ends up, so you step back in and re-solve it (horizontal).
  //   - `e` (in mini-2): the overview itself comes in two shapes, a straight
  //     (easy) and a corner (what layer 3 needs). Changing it means going down
  //     and re-solving `e`.
  //   - `h` (in mini-3): like `b`, but one layer up from a puzzle that is
  //     already part of a bigger shape.
  // Each puzzle's fewest moves are in tests/level-basics.test.js.
  // ---------------------------------------------------------------------------
  {
    id: 'mini-basics',
    set: '3x3',
    firstPuzzle: 'a',
    puzzle: {
      name: 'Mini World',
      size: 5,
      // Layer 4, the top: the first 5x5 grid, a 5x5 slide tile with its own nested
      // sliding levels (`blockade`) and the two swap tiles.
      // Points left and top. The tile `layer-3` is a left + top corner once
      // solved. The path: row 2 left to the tile, then up the column:
      //
      //        0  1  2  3  4
      //   0    .  #  V  #  .        V = a vertical (slides)
      //   1    .  #  D  #  .        D = a decoy corner, boxed in by walls
      //   2    S  ┌  T  .  .        S = the slide tile `blockade`, T = layer-3, ┌ = a blocking corner
      //   3    .  X  .  c  .        X = the swap tile `two-ways` (amber), c = a spare corner
      //   4    .  .  W  .  .        W = the swap tile `swap-3` (amber)
      //
      // The column above the tile is a corridor: D sits in it and the tile
      // below keeps it shut, so D can't just slide out of the way. W never
      // slides, but a swap reaches anywhere: swap W with D. Row 2 is shut by
      // a corner that can't slide away (walls around it); X swaps with it, and
      // only X fits the row (a horizontal) while only W fits the corridor (a vertical).
      // X and W are tiles, so they only swap once they are powered: the
      // player must solve everything inside them, down to layer 1. Layer 3
      // (Mini Level 1) only slides; the two swap tiles only swap. The
      // solution (2 swaps after layer 3, `two-ways` and `swap-3` are solved):
      // X swaps with the corner, then W swaps with D.
      // Layer 4 only joins two slide points, so connecting it does nothing yet.
      points: ['left', 'top'],
      blocked: [[0, 1], [0, 3], [1, 1], [1, 3]],
      cells: [
        {
          at: [2, 0],
          id: 'blockade',
          // A slide tile with its own nested levels, all sliding and all walled in
          // (it replaces the plain horizontal that used to start row 2). Three
          // layers like the other branches:
          //
          //   blockade  (layer 3)  5x5, 12 blocked cells; left + right      7 slides
          //   k1, k2    (layer 2)  3x3 overviews, 3 blocked cells each       3 and 4 slides
          //   a1-a4     (layer 1)  3x3 puzzles, 3 blocked cells each         3, 3, 4, 4 slides
          //
          // The walls leave a ring of cells round the middle block, so the route
          // has to bend up, across and down again:
          //
          //   solved:   #  #  #  #  #      # = blocked, H = horizontal,
          //             .  RB H  k2 .      RB, TR = plain corners,
          //             H  k1 #  TR H      k1 = left + top tile, k2 = bottom + left tile
          //             .  #  #  #  .
          //             .  #  #  #  .
          //
          // The pieces start scrambled out in the side corridors; k1 and k2 only
          // slide once they are solved. Fewest moves are in
          // tests/level-basics.test.js.
          puzzle: {
            name: 'Blockade',
            size: 5,
            points: ['left', 'right'],
            blocked: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [2, 2], [3, 1], [3, 2], [3, 3], [4, 1], [4, 2], [4, 3]],
            cells: [
              { at: [3, 0], piece: 'straight-h' },
              {
                at: [1, 0],
                id: 'k1',
                // The first wing: a left + top corner made of two corner tiles and a plain
                // corner between them (3 slides once its tiles are solved).
                puzzle: {
                  name: 'Left Wing',
                  size: 3,
                  points: ['left', 'top'],
                  blocked: [[1, 1], [1, 2], [2, 2]],
                  cells: [
                    {
                      at: [0, 0],
                      id: 'a1',
                      // A corner in 3 slides: the walls leave a small L of free cells, and the
                      // spare horizontal is in the way.
                      puzzle: {
                        name: 'Cornered',
                        size: 3,
                        points: ['left', 'top'],
                        blocked: [[0, 0], [0, 2], [2, 0]],
                        cells: [
                          { at: [1, 1], piece: 'straight-h' },
                          { at: [2, 2], piece: 'corner-left-top' },
                          { at: [0, 1], piece: 'straight-v' },
                          { at: [2, 1], piece: 'straight-h' },
                        ],
                      },
                    },
                    { at: [0, 1], piece: 'corner-right-bottom' },
                    {
                      at: [0, 2],
                      id: 'a2',
                      // Three corners round a bend, on a single track (the walls leave one path
                      // of free cells), so the order of the pieces never changes.
                      puzzle: {
                        name: 'Three Corners',
                        size: 3,
                        points: ['left', 'top'],
                        blocked: [[1, 1], [1, 2], [2, 2]],
                        cells: [
                          { at: [0, 0], piece: 'corner-left-top' },
                          { at: [0, 1], piece: 'corner-right-bottom' },
                          { at: [0, 2], piece: 'corner-left-top' },
                          { at: [2, 0], piece: 'straight-v' },
                        ],
                      },
                    },
                    { at: [2, 0], piece: 'straight-v' },
                  ],
                },
              },
              { at: [2, 0], piece: 'corner-right-bottom' },
              { at: [1, 2], piece: 'straight-h' },
              {
                at: [1, 3],
                id: 'k2',
                // The second wing: a bottom + left corner, a horizontal tile, a plain corner
                // and a vertical tile (4 slides once its tiles are solved).
                puzzle: {
                  name: 'Lower Wing',
                  size: 3,
                  points: ['left', 'bottom'],
                  blocked: [[0, 0], [0, 2], [2, 2]],
                  cells: [
                    {
                      at: [1, 0],
                      id: 'a3',
                      // Left + right in 4 slides along a corridor with a wall on both ends.
                      puzzle: {
                        name: 'Long Corridor',
                        size: 3,
                        points: ['left', 'right'],
                        blocked: [[0, 0], [2, 0], [2, 2]],
                        cells: [
                          { at: [1, 2], piece: 'straight-h' },
                          { at: [0, 1], piece: 'straight-h' },
                          { at: [0, 2], piece: 'straight-h' },
                          { at: [2, 1], piece: 'corner-bottom-left' },
                        ],
                      },
                    },
                    { at: [1, 2], piece: 'corner-bottom-left' },
                    {
                      at: [2, 0],
                      id: 'a4',
                      // Top + bottom in 4 slides: a vertical run with a horizontal in the way.
                      puzzle: {
                        name: 'Up and Down',
                        size: 3,
                        points: ['top', 'bottom'],
                        blocked: [[0, 0], [0, 2], [2, 2]],
                        cells: [
                          { at: [2, 1], piece: 'straight-v' },
                          { at: [1, 2], piece: 'straight-v' },
                          { at: [2, 0], piece: 'straight-v' },
                          { at: [1, 0], piece: 'straight-h' },
                        ],
                      },
                    },
                    { at: [2, 1], piece: 'straight-h' },
                  ],
                },
              },
              { at: [2, 4], piece: 'corner-top-right' },
              { at: [1, 4], piece: 'straight-h' },
            ],
          },
        },
        { at: [2, 1], piece: 'corner-top-right' },
        {
          at: [3, 1],
          id: 'two-ways',
          // The second swap tile (it used to be inside Mini Level 1, which now
          // only slides). A left + right straight once solved: it swaps up into
          // [2, 1] in place of the corner that blocks the row. Its inside is
          // all swaps, and the routes bend instead of running in straight lines.
          puzzle: {
            name: 'Two Ways',
            size: 3,
            // The overview comes in two shapes:
            //
            //   row 0:  F  f  Q        F, f = wrong-way corners,
            //   row 1:  x1 -  z        Q = a corner (right + bottom)
            //   row 2:  .  x3 x2       - = a horizontal, z = a spare corner
            //
            // Straight (what the top layer needs): x1 and x3 as left + right,
            // x3 swaps with z (1 swap). Corner (left + top): the route winds
            // up through the top row, x1 (left + top), Q (swapped with F) and
            // x2 (left + top, swapped with f): 3 swaps.
            points: ['left', 'right', 'top'],
            types: { left: 'swap', right: 'swap', top: 'swap' },
            blocked: [],
            cells: [
              { at: [0, 0], piece: 'corner-top-right', type: 'swap' },
              { at: [0, 1], piece: 'corner-right-bottom', type: 'swap' },
              { at: [0, 2], piece: 'corner-right-bottom', type: 'swap' },
              { at: [1, 1], piece: 'straight-h', type: 'swap' },
              { at: [1, 2], piece: 'corner-bottom-left', type: 'swap' },
          {
            at: [1, 0],
            id: 'x1',
            // The shape changer, as `b` was. Easiest: left + right (1 swap).
            // Left + top takes 2 swaps, and the route loops round the right-hand side:
            // the horizontal goes out, a corner comes in, and so on.
            puzzle: {
              name: 'Loop the Loop',
              size: 3,
              points: ['left', 'right', 'top', 'bottom'],
              types: { left: 'swap', right: 'swap', top: 'swap', bottom: 'swap' },
              blocked: [],
              cells: [
                { at: [1, 0], piece: 'straight-h', type: 'swap' },
                { at: [1, 1], piece: 'corner-left-top', type: 'swap' },
                { at: [1, 2], piece: 'straight-h', type: 'swap' },
                { at: [2, 2], piece: 'straight-h', type: 'swap' },
                { at: [0, 0], piece: 'corner-top-right', type: 'swap' },
                { at: [0, 1], piece: 'straight-h', type: 'swap' },
                { at: [2, 0], piece: 'corner-left-top', type: 'swap' },
                { at: [2, 1], piece: 'corner-right-bottom', type: 'swap' },
                { at: [0, 2], piece: 'corner-bottom-left', type: 'swap' },
              ],
            },
          },
          {
            at: [2, 1],
            id: 'x3',
            // Left + right in 3 swaps, but there is no straight run: the only way
            // is a loop over the top, five pieces, four of them corners.
            puzzle: {
              name: 'Over the Top',
              size: 3,
              points: ['left', 'right'],
              types: { left: 'swap', right: 'swap' },
              blocked: [],
              cells: [
                { at: [1, 0], piece: 'straight-h', type: 'swap' },
                { at: [0, 0], piece: 'corner-right-bottom', type: 'swap' },
                { at: [0, 1], piece: 'straight-h', type: 'swap' },
                { at: [0, 2], piece: 'straight-v', type: 'swap' },
                { at: [1, 2], piece: 'straight-v', type: 'swap' },
                { at: [2, 0], piece: 'corner-left-top', type: 'swap' },
                { at: [2, 1], piece: 'corner-bottom-left', type: 'swap' },
                { at: [2, 2], piece: 'corner-top-right', type: 'swap' },
              ],
            },
          },
          {
            at: [2, 2],
            id: 'x2',
            // Left + top in 3 swaps: an empty middle forces a route of three corners.
            puzzle: {
              name: 'Three Corners',
              size: 3,
              points: ['left', 'top'],
              types: { left: 'swap', top: 'swap' },
              blocked: [],
              cells: [
                { at: [1, 0], piece: 'straight-h', type: 'swap' },
                { at: [0, 0], piece: 'corner-top-right', type: 'swap' },
                { at: [0, 1], piece: 'straight-v', type: 'swap' },
                { at: [2, 0], piece: 'corner-left-top', type: 'swap' },
                { at: [2, 1], piece: 'corner-right-bottom', type: 'swap' },
                { at: [2, 2], piece: 'corner-left-top', type: 'swap' },
              ],
            },
          },
            ],
          },
        },
        { at: [0, 2], piece: 'straight-v' },
        { at: [1, 2], piece: 'corner-right-bottom' },
        {
          at: [4, 2],
          id: 'swap-3',
          // The swap tile: a top + bottom vertical once solved, and it never
          // slides. Its inside is a second branch of the same depth as
          // `layer-3`, all amber (swap points, swap pieces), and built round
          // bends, loops and one shape-changing twist, like Two Ways (mini-2):
          //
          //   swap-3  Swap Tower     (layer 3)  winds top to bottom: so-1 as a top + right
          //                                     corner, so-2 as a right + bottom corner
          //   so-1    Corner Office  (layer 2)  s1, s2, both top + right        (2 swaps)
          //   so-2    Two Ways Down  (layer 2)  s3, s4, s5; a straight or the corner (3 swaps)
          //   s1-s5   (layer 1)  2, 3, 1 or 2 (s3, the twist), 3, 3 swaps
          //
          // A swap needs both tiles powered, so every tile has to be solved
          // before it can move: the player must go all the way down to layer 1.
          // The tower's route (row 0 to row 2):
          //
          //   row 0:  .  so-1 ┐        the pieces start scrambled; so-1 and so-2
          //   row 1:  .  so-2 ┘        are swapped in, and a vertical swaps into
          //   row 2:  .  |    .        the bottom of the middle column
          // Fewest moves are in tests/level-basics.test.js.
          puzzle: {
            name: 'Swap Tower',
            size: 3,
            points: ['top', 'bottom'],
            types: { top: 'swap', bottom: 'swap' },
            blocked: [],
            cells: [
              {
                at: [0, 0],
                id: 'so-1',
                puzzle: {
                  name: 'Corner Office',
                  size: 3,
                  points: ['top', 'right'],
                  types: { top: 'swap', right: 'swap' },
                  blocked: [],
                  cells: [
                    {
                      at: [0, 0],
                      id: 's1',
                      // Top + right in 2 swaps. Corners all round: only one straight in the
                      // whole puzzle, so the route has to bend.
                      puzzle: {
                        name: 'Spiral In',
                        size: 3,
                        points: ['top', 'right'],
                        types: { top: 'swap', right: 'swap' },
                        blocked: [],
                        cells: [
                          { at: [0, 0], piece: 'corner-right-bottom', type: 'swap' },
                          { at: [0, 1], piece: 'corner-top-right', type: 'swap' },
                          { at: [2, 1], piece: 'straight-v', type: 'swap' },
                          { at: [2, 0], piece: 'corner-left-top', type: 'swap' },
                          { at: [1, 2], piece: 'corner-right-bottom', type: 'swap' },
                          { at: [1, 1], piece: 'corner-bottom-left', type: 'swap' },
                          { at: [0, 2], piece: 'corner-top-right', type: 'swap' },
                        ],
                      },
                    },
                    {
                      at: [2, 0],
                      id: 's2',
                      // Top + right in 3 swaps. An empty middle forces a route of three
                      // corners (a turned copy of Three Corners).
                      puzzle: {
                        name: 'Three Turns',
                        size: 3,
                        points: ['top', 'right'],
                        types: { top: 'swap', right: 'swap' },
                        blocked: [],
                        cells: [
                          { at: [0, 1], piece: 'straight-v', type: 'swap' },
                          { at: [0, 2], piece: 'corner-right-bottom', type: 'swap' },
                          { at: [1, 2], piece: 'straight-h', type: 'swap' },
                          { at: [0, 0], piece: 'corner-top-right', type: 'swap' },
                          { at: [1, 0], piece: 'corner-bottom-left', type: 'swap' },
                          { at: [2, 0], piece: 'corner-top-right', type: 'swap' },
                        ],
                      },
                    },
                    { at: [0, 1], piece: 'straight-h', type: 'swap' },
                    { at: [0, 2], piece: 'straight-v', type: 'swap' },
                    { at: [1, 2], piece: 'corner-top-right', type: 'swap' },
                    { at: [2, 2], piece: 'corner-bottom-left', type: 'swap' },
                    { at: [1, 1], piece: 'corner-right-bottom', type: 'swap' },
                  ],
                },
              },
              {
                at: [2, 2],
                id: 'so-2',
                puzzle: {
                  name: 'Two Ways Down',
                  size: 3,
                  points: ['left', 'right', 'bottom'],
                  types: { left: 'swap', right: 'swap', bottom: 'swap' },
                  blocked: [],
                  cells: [
                    {
                      at: [0, 2],
                      id: 's3',
                      // The overview twist, as `x1` was. Easiest: left + right (1 swap), the wrong
                      // shape for so-2. Right + bottom takes 2 swaps, and it is what so-2 needs.
                      puzzle: {
                        name: 'Fork Again',
                        size: 3,
                        points: ['left', 'right', 'top', 'bottom'],
                        types: { left: 'swap', right: 'swap', top: 'swap', bottom: 'swap' },
                        blocked: [],
                        cells: [
                          { at: [1, 2], piece: 'straight-h', type: 'swap' },
                          { at: [1, 1], piece: 'corner-right-bottom', type: 'swap' },
                          { at: [1, 0], piece: 'straight-h', type: 'swap' },
                          { at: [0, 0], piece: 'straight-h', type: 'swap' },
                          { at: [2, 2], piece: 'corner-bottom-left', type: 'swap' },
                          { at: [2, 1], piece: 'straight-h', type: 'swap' },
                          { at: [0, 2], piece: 'corner-right-bottom', type: 'swap' },
                          { at: [0, 1], piece: 'corner-left-top', type: 'swap' },
                          { at: [2, 0], piece: 'corner-top-right', type: 'swap' },
                        ],
                      },
                    },
                    {
                      at: [1, 0],
                      id: 's5',
                      // Left + right in 3 swaps, but there is no straight run: the only way is a
                      // loop over the top (as Over the Top).
                      puzzle: {
                        name: 'Over the Top',
                        size: 3,
                        points: ['left', 'right'],
                        types: { left: 'swap', right: 'swap' },
                        blocked: [],
                        cells: [
                          { at: [1, 0], piece: 'straight-h', type: 'swap' },
                          { at: [0, 0], piece: 'corner-right-bottom', type: 'swap' },
                          { at: [0, 1], piece: 'straight-h', type: 'swap' },
                          { at: [0, 2], piece: 'straight-v', type: 'swap' },
                          { at: [1, 2], piece: 'straight-v', type: 'swap' },
                          { at: [2, 0], piece: 'corner-left-top', type: 'swap' },
                          { at: [2, 1], piece: 'corner-bottom-left', type: 'swap' },
                          { at: [2, 2], piece: 'corner-top-right', type: 'swap' },
                        ],
                      },
                    },
                    {
                      at: [0, 0],
                      id: 's4',
                      // Right + bottom in 3 swaps, mostly corners: the route bends down the left
                      // and across the top before it gets out.
                      puzzle: {
                        name: 'Down the Drain',
                        size: 3,
                        points: ['right', 'bottom'],
                        types: { right: 'swap', bottom: 'swap' },
                        blocked: [],
                        cells: [
                          { at: [1, 2], piece: 'corner-bottom-left', type: 'swap' },
                          { at: [2, 0], piece: 'corner-right-bottom', type: 'swap' },
                          { at: [0, 0], piece: 'corner-right-bottom', type: 'swap' },
                          { at: [2, 2], piece: 'corner-bottom-left', type: 'swap' },
                          { at: [0, 1], piece: 'straight-h', type: 'swap' },
                          { at: [0, 2], piece: 'corner-top-right', type: 'swap' },
                          { at: [2, 1], piece: 'corner-left-top', type: 'swap' },
                        ],
                      },
                    },
                    { at: [1, 2], piece: 'corner-top-right', type: 'swap' },
                    { at: [1, 1], piece: 'straight-h', type: 'swap' },
                    { at: [0, 1], piece: 'corner-left-top', type: 'swap' },
                    { at: [2, 2], piece: 'straight-h', type: 'swap' },
                    { at: [2, 1], piece: 'corner-bottom-left', type: 'swap' },
                  ],
                },
              },
              { at: [0, 1], piece: 'straight-h', type: 'swap' },
              { at: [0, 2], piece: 'corner-bottom-left', type: 'swap' },
              { at: [1, 0], piece: 'straight-v', type: 'swap' },
              { at: [1, 1], piece: 'straight-h', type: 'swap' },
              { at: [1, 2], piece: 'corner-left-top', type: 'swap' },
              { at: [2, 1], piece: 'corner-top-right', type: 'swap' },
            ],
          },
        },
        { at: [3, 3], piece: 'corner-top-right' },
        {
          at: [2, 2],
          id: 'layer-3',
          puzzle: {
            name: 'Mini Level 1',
            size: 3,
            // Layer 3: three overviews that must line up into a left + top
            // corner: mini-1 straight along row 1, mini-2 turning up in the
            // middle, mini-3 standing in the top cell.
            //
            //   row 0:  .  3  .        1 = mini-1 (left + right)
            //   row 1:  1  .  3'       2 = mini-2 (left + top, needs its corner)
            //   row 2:  ┌  2  #        3 = mini-3 (top + bottom), starts at 3'
            //                          ┌ = a spare corner
            //
            // Solution (3 slides): mini-2 up into [1, 1], mini-3 up and left.
            // Only mini-2 as a corner works: with it straight, nothing opens
            // up to the top point. mini-2 is easiest as a straight, so the
            // player re-solves it (the same trick as `b`, one layer up).
            points: ['left', 'top'],
            blocked: [[2, 2]],
            cells: [
              {
                at: [1, 0],
                id: 'mini-1',
                puzzle: {
                  name: 'First Link',
                  size: 3,
                  // The first overview: a row of three straights.
                  //
                  //   row 0:  .  b  .        a = left + right
                  //   row 1:  a  .  .        b = left + right (easy: vertical)
                  //   row 2:  .  .  c        c = left + right
                  //
                  // Solution (2 slides): b down into [1, 1], c up into [1, 2].
                  points: ['left', 'right'],
                  blocked: [],
                  cells: [
                    {
                      at: [1, 0],
                      id: 'a',
                      // The first puzzle the player sees. Left + right in 2
                      // moves; left + bottom takes 3 (a thing to find out).
                      puzzle: {
                        name: 'First Light',
                        size: 3,
                        points: ['left', 'right', 'bottom'],
                        blocked: [[0, 0]],
                        cells: [
                          { at: [0, 1], piece: 'straight-h' },
                          { at: [1, 0], piece: 'straight-h' },
                          { at: [2, 0], piece: 'corner-right-bottom' },
                          { at: [2, 2], piece: 'straight-v' },
                          { at: [2, 1], piece: 'corner-bottom-left' },
                          { at: [1, 1], piece: 'straight-h' },
                        ],
                      },
                    },
                    {
                      at: [0, 1],
                      id: 'b',
                      // The first twist. Easiest: top + bottom (2 moves), which
                      // is the wrong way round for the overview. Left + right
                      // takes 4 moves.
                      puzzle: {
                        name: 'Wrong Way Round',
                        size: 3,
                        points: ['top', 'right', 'bottom', 'left'],
                        blocked: [[2, 2]],
                        cells: [
                          { at: [0, 2], piece: 'straight-v' },
                          { at: [2, 0], piece: 'straight-h' },
                          { at: [1, 2], piece: 'straight-h' },
                          { at: [0, 1], piece: 'straight-h' },
                          { at: [2, 1], piece: 'straight-v' },
                          { at: [1, 1], piece: 'straight-v' },
                        ],
                      },
                    },
                    {
                      at: [2, 2],
                      id: 'c',
                      // The straights sit one row too low. Left + right in 3
                      // moves: the middle one left, then the two in row 2 up.
                      puzzle: {
                        name: 'Step Up',
                        size: 3,
                        points: ['top', 'left', 'right'],
                        blocked: [],
                        cells: [
                          { at: [1, 1], piece: 'straight-h' },
                          { at: [2, 1], piece: 'straight-h' },
                          { at: [2, 2], piece: 'straight-h' },
                          { at: [0, 1], piece: 'straight-v' },
                          { at: [0, 2], piece: 'straight-v' },
                        ],
                      },
                    },
                  ],
                },
              },
              {
                at: [2, 1],
                id: 'mini-2',
                puzzle: {
                  name: 'Crossroads',
                  size: 3,
                  // The second overview comes in two shapes:
                  //
                  //   row 0:  .  |  .        | = a plain vertical
                  //   row 1:  d  .  f        d, f = left + right
                  //   row 2:  .  e  .        e = left + right (easy) or left + top
                  //
                  // Straight: e up, all of row 1 lit (left + right, 1 slide).
                  // Corner: e up as a left + top corner and the path turns up
                  // through the vertical to the top point (1 slide).
                  points: ['left', 'right', 'top'],
                  blocked: [],
                  cells: [
                    { at: [0, 1], piece: 'straight-v' },
                    {
                      at: [1, 0],
                      id: 'd',
                      // Warm-up: left + right in 2 moves.
                      puzzle: {
                        name: 'Open Row',
                        size: 3,
                        points: ['left', 'right'],
                        blocked: [],
                        cells: [
                          { at: [1, 1], piece: 'straight-h' },
                          { at: [1, 0], piece: 'straight-h' },
                          { at: [2, 1], piece: 'straight-h' },
                          { at: [0, 2], piece: 'straight-v' },
                        ],
                      },
                    },
                    {
                      at: [2, 1],
                      id: 'e',
                      // The shape changer. Easiest: left + right (2 moves).
                      // Harder: left + top (4 moves), which layer 3 needs.
                      puzzle: {
                        name: 'Fork in the Road',
                        size: 3,
                        points: ['left', 'right', 'top'],
                        blocked: [],
                        cells: [
                          { at: [2, 1], piece: 'straight-h' },
                          { at: [0, 0], piece: 'corner-top-right' },
                          { at: [0, 1], piece: 'corner-left-top' },
                          { at: [0, 2], piece: 'corner-bottom-left' },
                          { at: [1, 0], piece: 'straight-h' },
                          { at: [2, 2], piece: 'straight-h' },
                        ],
                      },
                    },
                    {
                      at: [1, 2],
                      id: 'f',
                      // Left + right in 3 moves. It matters for the straight
                      // shape only; the corner doesn't use it.
                      puzzle: {
                        name: 'Last Link',
                        size: 3,
                        points: ['left', 'right', 'top'],
                        blocked: [],
                        cells: [
                          { at: [0, 2], piece: 'straight-h' },
                          { at: [1, 1], piece: 'straight-h' },
                          { at: [0, 1], piece: 'straight-h' },
                          { at: [2, 0], piece: 'straight-v' },
                        ],
                      },
                    },
                  ],
                },
              },
              {
                at: [1, 2],
                id: 'mini-3',
                puzzle: {
                  name: 'Upright',
                  size: 3,
                  // The third overview is a vertical: down the middle column.
                  //
                  //   row 0:  g  .  .        g = top + bottom
                  //   row 1:  .  |  .        | = a plain vertical
                  //   row 2:  .  .  h        h = top + bottom (easy: horizontal)
                  //
                  // Solution (2 slides): g right into [0, 1], h left into [2, 1].
                  points: ['top', 'bottom'],
                  blocked: [],
                  cells: [
                    { at: [1, 1], piece: 'straight-v' },
                    {
                      at: [0, 0],
                      id: 'g',
                      // Top + bottom in 3 moves.
                      puzzle: {
                        name: 'Straight Up',
                        size: 3,
                        points: ['top', 'bottom'],
                        blocked: [[1, 0]],
                        cells: [
                          { at: [0, 1], piece: 'straight-v' },
                          { at: [2, 0], piece: 'straight-v' },
                          { at: [0, 0], piece: 'straight-v' },
                          { at: [2, 2], piece: 'straight-h' },
                          { at: [0, 2], piece: 'straight-h' },
                        ],
                      },
                    },
                    {
                      at: [2, 2],
                      id: 'h',
                      // The twist again. Easiest: left + right (2 moves). The
                      // overview needs top + bottom (4 moves).
                      puzzle: {
                        name: 'Stand Up',
                        size: 3,
                        points: ['top', 'right', 'bottom', 'left'],
                        blocked: [],
                        cells: [
                          { at: [0, 0], piece: 'straight-v' },
                          { at: [0, 1], piece: 'straight-v' },
                          { at: [2, 2], piece: 'straight-v' },
                          { at: [0, 2], piece: 'straight-h' },
                          { at: [2, 1], piece: 'straight-h' },
                          { at: [1, 0], piece: 'straight-h' },
                        ],
                      },
                    },
                  ],
                },
              },
              { at: [2, 0], piece: 'corner-top-right' },
            ],
          },
        },
      ],
    },
  },
  // ---------------------------------------------------------------------------
  // The 3x3 levels (milestone 13): the same rules and the same kind of level
  // as level 1, but every grid is 3x3 (`size: 3`): the sub-puzzles, the
  // overviews and layer 3. In a 3x3 grid the points sit in the middle cell of
  // each edge, and rows and columns run 0-2.
  //
  // Milestone 18 added two layers on top, so this level has 5:
  //   layer 5  Mini World    - points of different types
  //   layer 4  Mini Stage    - the old layer 3 (layer-3a) and a rotation one (layer-3b)
  //   layer 3  Mini Level 1  - unchanged (layer-3a) / Mini Level 2, all rotation (layer-3b)
  //   layer 2  overviews     - mini-1 to mini-4 / rotation overviews mini-5, mini-6
  //   layer 1  sub-puzzles   - a to n / rotation puzzles o to t
  // Up to layer 4 every puzzle's points have one type, the type of what moves
  // inside it (green points hold rotation pieces or tiles). Layer 5 is the
  // first to mix types.
  // ---------------------------------------------------------------------------
  {
    id: 'mini-1',
    // Archived 2026-12-04: the first Mini level (5 layers, all three types)
    // moved out of the menu when `mini-basics` (above) replaced it. Its tests
    // still run; delete it and tests/level-mini.test.js together if not needed.
    set: 'mini-old',
    hidden: true,
    firstPuzzle: 'a',
    puzzle: {
      name: 'Mini World',
      size: 3,
      // Layer 5, the top (milestone 18). Its tile is the whole of layer 4.
      // It is the first puzzle whose points have different types:
      // left and top are slide (blue), right is swap (amber) and bottom is
      // rotate (green). A connection only joins points of one type, so the
      // only connection that counts is left + top.
      //
      //   row 0:  .  =  .        4 = layer-4 (a slide tile, left + right)
      //   row 1:  .  -  -        = = a rotation straight (green)
      //   row 2:  .  4  ┘        - = plain straights, ┘ = a swap corner (amber)
      //
      // The trap: once layer-4 slides into [1, 0], row 1 is a straight line
      // from the left point to the right one, but it never lights, because
      // the right point is a swap point. The path has to turn up to the top
      // point instead. The solution (4 moves, every kind of move):
      //   1. layer-4 slides left, then up into [1, 0].
      //   2. the swap corner swaps with the straight in the centre.
      //   3. the rotation straight at [0, 1] turns once, to a vertical.
      // The path: left - layer-4 - the corner up - the rotation straight - top.
      // Connecting this layer does nothing yet.
      points: ['top', 'right', 'bottom', 'left'],
      types: { right: 'swap', bottom: 'rotate' },
      blocked: [],
      cells: [
        {
          at: [2, 1],
          id: 'layer-4',
          puzzle: {
            name: 'Mini Stage',
            size: 3,
            // Layer 4 (milestone 18). Its tiles are whole layer-3 puzzles: the
            // old layer 3 (layer-3a, a slide tile) and the rotation layer 3
            // (layer-3b, a rotation tile). The plain corners slide.
            //
            //   row 0:  A  .  ┌        A = layer-3a (left + right)
            //   row 1:  .  B  .        B = layer-3b (rotation, top + right)
            //   row 2:  └  .  ┘
            //
            // The rotation tile never moves, so the path has to run through
            // the centre: there is no bottom + left corner for a path around
            // it. The solution (5 moves: 3 slides, 2 turns):
            //   1. layer-3a slides down into [1, 0].
            //   2. layer-3b turns twice, from top + right to left + bottom.
            //   3. the corner at [2, 0] slides right, the one at [0, 2] down.
            // The path: left - A - B down - [2, 1] right - [2, 2] up - [1, 2] right.
            points: ['left', 'right'],
            blocked: [],
            cells: [
              {
                at: [0, 0],
                id: 'layer-3a',
                // The old layer 3 (milestone 13), unchanged.
                puzzle: {
                  name: 'Mini Level 1',
                  size: 3,
                  // Layer 3. The same four kinds of overview as level 1: two regular
                  // ones (mini-1 and mini-3) and two swap overviews (mini-2 and mini-4),
                  // plus one plain corner.
                  //
                  //   row 0:  .  2  1        1 = mini-1 (left + right)
                  //   row 1:  ┘  #  3        2 = mini-2 (swap, left + bottom)
                  //   row 2:  .  4  #        3 = mini-3 (top + right)
                  //                          4 = mini-4 (swap, right + bottom)
                  //                          ┘ = a plain corner
                  //
                  // The trick: mini-1 starts walled in. Swap tiles never slide, so mini-2
                  // beside it never moves out of the way, and mini-3 below it is boxed
                  // in by blocked cells and mini-1 itself. So mini-1 can never slide out:
                  // a swap overview has to swap it out. The solution (5 moves):
                  //   1. the corner slides up into [0, 0].
                  //   2. mini-2 swaps with mini-1 (mini-1 lands at [0, 1]).
                  //   3. mini-4 swaps with the corner (the corner lands at [2, 1]).
                  //   4. the corner slides left, then up into [1, 0].
                  // The path then runs over the top: left - the corner up - mini-4 -
                  // mini-1 - mini-2 down - mini-3 right - right.
                  points: ['left', 'right'],
                  blocked: [[1, 1], [2, 2]],
                  cells: [
                    {
                      at: [0, 2],
                      id: 'mini-1',
                      puzzle: {
                        name: 'Mini Circuit',
                        size: 3,
                        // The first overview. The centre is blocked, so a straight `a`
                        // leads nowhere: the path dips down and comes back up the right:
                        //
                        //   row 0:  .  e  .        a = left+bottom   d = left+top
                        //   row 1:  a  #  d        b = top+right     e = right+bottom
                        //   row 2:  b  c  .        c = left+right
                        //
                        // Solution (3 slides): d down, then e right and down.
                        // The twist (like level 1): a's easiest shape is a straight
                        // (2 moves), so the player re-solves it as a left + bottom corner
                        // (3 moves). Sub-puzzles (fewest moves): a 2 (corner 3), b 2,
                        // c 3, d 4, e 5.
                        points: ['left', 'right'],
                        blocked: [[1, 1]],
                        cells: [
                          {
                            at: [1, 0],
                            id: 'a',
                            // The first puzzle the player sees.
                            // Easiest: the straight at [0, 1] right then down -> left + right (2 moves).
                            // Harder: left + bottom. The straight in the middle right, the
                            // corner up, the vertical right (3 moves). The overview needs this one.
                            puzzle: {
                              name: 'Tiny Light',
                              size: 3,
                              points: ['left', 'right', 'bottom'],
                              blocked: [],
                              cells: [
                                { at: [1, 0], piece: 'straight-h' },
                                { at: [0, 1], piece: 'straight-h' },
                                { at: [1, 1], piece: 'straight-h' },
                                { at: [2, 1], piece: 'corner-bottom-left' },
                                { at: [2, 0], piece: 'straight-v' },
                              ],
                            },
                          },
                          {
                            at: [2, 0],
                            id: 'b',
                            // A tile that is a corner. Top + right in 2 moves: the
                            // vertical at [0, 0] right, the straight at [0, 2] down.
                            puzzle: {
                              name: 'Small Turn',
                              size: 3,
                              points: ['top', 'right'],
                              blocked: [],
                              cells: [
                                { at: [0, 0], piece: 'straight-v' },
                                { at: [1, 1], piece: 'corner-top-right' },
                                { at: [0, 2], piece: 'straight-h' },
                                { at: [2, 1], piece: 'straight-h' },
                              ],
                            },
                          },
                          {
                            at: [2, 1],
                            id: 'c',
                            // The straights sit one row too low, and the top point is a
                            // red herring. Left + right in 3 moves: the straight in the
                            // middle left, then the two in row 2 up.
                            puzzle: {
                              name: 'Step Up',
                              size: 3,
                              points: ['top', 'left', 'right'],
                              blocked: [],
                              cells: [
                                { at: [1, 1], piece: 'straight-h' },
                                { at: [2, 1], piece: 'straight-h' },
                                { at: [2, 2], piece: 'straight-h' },
                                { at: [0, 1], piece: 'straight-v' },
                                { at: [0, 2], piece: 'straight-v' },
                              ],
                            },
                          },
                          {
                            at: [1, 2],
                            id: 'd',
                            // The corner has to get past a vertical. Left + top in 4
                            // moves: the vertical at [2, 1] up, the corner right, the
                            // vertical (now at [1, 1]) right, the corner up.
                            puzzle: {
                              name: 'Squeeze',
                              size: 3,
                              points: ['left', 'top'],
                              blocked: [[2, 2]],
                              cells: [
                                { at: [0, 2], piece: 'straight-h' },
                                { at: [2, 0], piece: 'corner-left-top' },
                                { at: [0, 1], piece: 'straight-v' },
                                { at: [2, 1], piece: 'straight-v' },
                                { at: [1, 0], piece: 'straight-h' },
                              ],
                            },
                          },
                          {
                            at: [0, 1],
                            id: 'e',
                            // The hardest one here. Right + bottom in 5 moves: the
                            // straight in the middle down then right, the corner left, the
                            // straight (now at [2, 2]) up, the vertical at [2, 0] right.
                            puzzle: {
                              name: 'Tight Spot',
                              size: 3,
                              points: ['right', 'bottom'],
                              blocked: [[0, 0]],
                              cells: [
                                { at: [1, 1], piece: 'straight-h' },
                                { at: [1, 2], piece: 'corner-right-bottom' },
                                { at: [2, 0], piece: 'straight-v' },
                                { at: [1, 0], piece: 'corner-left-top' },
                                { at: [0, 2], piece: 'straight-h' },
                                { at: [0, 1], piece: 'straight-v' },
                              ],
                            },
                          },
                        ],
                      },
                    },
                    {
                      at: [0, 1],
                      id: 'mini-2',
                      // The first swap overview: swap points and swap pieces all the way down.
                      puzzle: {
                        name: 'Mini Swap',
                        size: 3,
                        // The occupied cells are the route: along row 1, down at the
                        // right, and back left to the bottom point:
                        //
                        //   row 1:  -  h  g        start (- = a plain straight)
                        //   row 2:  .  f  -
                        //
                        // It needs f (left + bottom) at [1, 2], g (left + top) at [2, 2],
                        // h (right + bottom) at [2, 1] and the plain straights in row 1.
                        // Solution (3 swaps): f with g, then g (now at [2, 1]) with h,
                        // then g (now at [1, 1]) with the straight at [2, 2]. The twist: f's easiest shape is a straight (1 swap), but
                        // there is no other left + bottom corner, so f is re-solved as a
                        // corner (2 swaps). Sub-puzzles: f 1 (corner 2), g 2, h 3.
                        points: ['left', 'bottom'],
                        types: { left: 'swap', bottom: 'swap' },
                        blocked: [],
                        cells: [
                          {
                            at: [2, 1],
                            id: 'f',
                            // Swapping, small. Easiest: swap the vertical in the middle
                            // with the straight below -> left + right (1 swap).
                            // Harder: left + bottom. Swap the vertical with the corner,
                            // then the vertical (now at [2, 2]) with the straight at
                            // [2, 1] (2 swaps). The swap overview needs the corner.
                            puzzle: {
                              name: 'Either Way',
                              size: 3,
                              points: ['left', 'right', 'bottom'],
                              types: { left: 'swap', right: 'swap', bottom: 'swap' },
                              blocked: [],
                              cells: [
                                { at: [1, 0], piece: 'straight-h', type: 'swap' },
                                { at: [1, 1], piece: 'straight-v', type: 'swap' },
                                { at: [1, 2], piece: 'straight-h', type: 'swap' },
                                { at: [2, 2], piece: 'corner-bottom-left', type: 'swap' },
                                { at: [2, 1], piece: 'straight-h', type: 'swap' },
                              ],
                            },
                          },
                          {
                            at: [1, 2],
                            id: 'g',
                            // Two pairs in the wrong places. Left + top in 2 swaps: the
                            // corner with the vertical in the middle, then the vertical
                            // at [1, 0] with the straight at [0, 1].
                            puzzle: {
                              name: 'Pairs',
                              size: 3,
                              points: ['left', 'top'],
                              types: { left: 'swap', top: 'swap' },
                              blocked: [],
                              cells: [
                                { at: [2, 2], piece: 'straight-h', type: 'swap' },
                                { at: [1, 2], piece: 'corner-left-top', type: 'swap' },
                                { at: [1, 0], piece: 'straight-v', type: 'swap' },
                                { at: [0, 1], piece: 'straight-h', type: 'swap' },
                                { at: [1, 1], piece: 'straight-v', type: 'swap' },
                              ],
                            },
                          },
                          {
                            at: [1, 1],
                            id: 'h',
                            // A ring of four: every piece on the route is one place off.
                            // Right + bottom in 3 swaps: the piece at [1, 0] swaps with
                            // [1, 2], then with [1, 1], then with [2, 1].
                            puzzle: {
                              name: 'Ring Road',
                              size: 3,
                              points: ['right', 'bottom'],
                              types: { right: 'swap', bottom: 'swap' },
                              blocked: [],
                              cells: [
                                { at: [1, 0], piece: 'straight-h', type: 'swap' },
                                { at: [1, 2], piece: 'corner-right-bottom', type: 'swap' },
                                { at: [1, 1], piece: 'straight-v', type: 'swap' },
                                { at: [2, 1], piece: 'corner-left-top', type: 'swap' },
                                { at: [2, 2], piece: 'straight-v', type: 'swap' },
                                { at: [0, 0], piece: 'straight-h', type: 'swap' },
                              ],
                            },
                          },
                          { at: [1, 0], piece: 'straight-h', type: 'swap' },
                          { at: [2, 2], piece: 'straight-h', type: 'swap' },
                        ],
                      },
                    },
                    {
                      at: [1, 2],
                      id: 'mini-3',
                      puzzle: {
                        name: 'Mini Turn',
                        size: 3,
                        // The second regular overview: everything slides. The path runs
                        // from the top point down to the centre and turns right:
                        //
                        //   row 0:  .  .  j        i = top+right    j = top+bottom
                        //   row 1:  .  k  ┘        k = left+right   ┘ = a plain corner
                        //   row 2:  .  i  .
                        //
                        // Solution (4 slides): j left, the corner up (out of the way),
                        // k right, i up. The twist: i's easiest shape is a vertical
                        // straight (2 moves), but there is no other corner, so it is
                        // re-solved as a top + right corner (4 moves).
                        // Sub-puzzles: i 2 (corner 4), j 3, k 4.
                        points: ['top', 'right'],
                        blocked: [],
                        cells: [
                          {
                            at: [2, 1],
                            id: 'i',
                            // A twist like tile a. Easiest: the straight in the middle
                            // right, then the vertical at [1, 0] right -> top + bottom
                            // (2 moves). Harder: top + right. The vertical at [2, 1]
                            // right, the corner right, the straight in the middle right,
                            // the corner up (4 moves). The overview needs the corner.
                            puzzle: {
                              name: 'Second Guess',
                              size: 3,
                              points: ['top', 'right', 'bottom'],
                              blocked: [],
                              cells: [
                                { at: [2, 1], piece: 'straight-v' },
                                { at: [1, 0], piece: 'straight-v' },
                                { at: [0, 1], piece: 'straight-v' },
                                { at: [2, 0], piece: 'corner-top-right' },
                                { at: [0, 2], piece: 'straight-h' },
                                { at: [1, 1], piece: 'straight-h' },
                              ],
                            },
                          },
                          {
                            at: [0, 2],
                            id: 'j',
                            // Three verticals, none in the middle column. Top + bottom in
                            // 3 moves: the vertical at [0, 1] down, then the verticals at
                            // [2, 0] and [0, 0] right.
                            puzzle: {
                              name: 'Line Up',
                              size: 3,
                              points: ['top', 'bottom'],
                              blocked: [[1, 0]],
                              cells: [
                                { at: [0, 1], piece: 'straight-v' },
                                { at: [2, 0], piece: 'straight-v' },
                                { at: [0, 0], piece: 'straight-v' },
                                { at: [2, 2], piece: 'straight-h' },
                                { at: [0, 2], piece: 'straight-h' },
                              ],
                            },
                          },
                          {
                            at: [1, 1],
                            id: 'k',
                            // A vertical in the way and a corner below. Left + right in 4
                            // moves: the vertical at [1, 2] down, the two straights in
                            // row 1 right, the straight at [2, 0] up.
                            puzzle: {
                              name: 'Shift Right',
                              size: 3,
                              points: ['left', 'right'],
                              blocked: [[0, 0]],
                              cells: [
                                { at: [1, 0], piece: 'straight-h' },
                                { at: [1, 1], piece: 'straight-h' },
                                { at: [2, 0], piece: 'straight-h' },
                                { at: [1, 2], piece: 'straight-v' },
                                { at: [0, 2], piece: 'straight-v' },
                                { at: [2, 1], piece: 'corner-left-top' },
                              ],
                            },
                          },
                          { at: [1, 2], piece: 'corner-left-top' },
                        ],
                      },
                    },
                    {
                      at: [2, 1],
                      id: 'mini-4',
                      // The second swap overview.
                      puzzle: {
                        name: 'Mini Swap Back',
                        size: 3,
                        // The route is the occupied cells from the right point to the
                        // bottom one:
                        //
                        //   row 0:  .  .  └        start: n = top+bottom,
                        //   row 1:  n  ┘  l        l = right+bottom, m = left+right,
                        //   row 2:  .  m  .        └ ┘ = plain corners (spares)
                        //
                        // It needs m at [1, 2], l at [1, 1] and n at [2, 1].
                        // Solution (3 swaps): l with m, l (now at [2, 1]) with n, then l
                        // (now at [1, 0]) with the plain corner at [1, 1].
                        // The twist: l's easiest shape is a straight (1 swap), but there
                        // is no other right + bottom corner, so l is re-solved as a corner
                        // (2 swaps). Sub-puzzles: l 1 (corner 2), m 3, n 4.
                        points: ['right', 'bottom'],
                        types: { right: 'swap', bottom: 'swap' },
                        blocked: [],
                        cells: [
                          {
                            at: [1, 2],
                            id: 'l',
                            // A twist like tile f. Easiest: swap the vertical at [1, 2]
                            // with the straight at [0, 1] -> left + right (1 swap).
                            // Harder: right + bottom. Swap the straight in the middle with
                            // the vertical, then the vertical (now in the middle) with the
                            // corner (2 swaps). The overview needs the corner.
                            puzzle: {
                              name: 'Other Way',
                              size: 3,
                              points: ['left', 'right', 'bottom'],
                              types: { left: 'swap', right: 'swap', bottom: 'swap' },
                              blocked: [],
                              cells: [
                                { at: [1, 0], piece: 'straight-h', type: 'swap' },
                                { at: [1, 1], piece: 'straight-h', type: 'swap' },
                                { at: [1, 2], piece: 'straight-v', type: 'swap' },
                                { at: [2, 1], piece: 'corner-right-bottom', type: 'swap' },
                                { at: [0, 1], piece: 'straight-h', type: 'swap' },
                              ],
                            },
                          },
                          {
                            at: [2, 1],
                            id: 'm',
                            // A dip: the path runs along row 1, down into row 2 and back
                            // up to the right point. Left + right in 3 swaps: the straight
                            // at [2, 2] with the corner at [0, 0], the vertical in the
                            // middle with the corner at [0, 2], then the corners at
                            // [2, 2] and [2, 1].
                            puzzle: {
                              name: 'Dip',
                              size: 3,
                              points: ['left', 'right'],
                              types: { left: 'swap', right: 'swap' },
                              blocked: [[0, 1]],
                              cells: [
                                { at: [2, 2], piece: 'straight-h', type: 'swap' },
                                { at: [1, 1], piece: 'straight-v', type: 'swap' },
                                { at: [0, 0], piece: 'corner-top-right', type: 'swap' },
                                { at: [0, 2], piece: 'corner-bottom-left', type: 'swap' },
                                { at: [2, 1], piece: 'corner-left-top', type: 'swap' },
                                { at: [1, 2], piece: 'corner-right-bottom', type: 'swap' },
                                { at: [1, 0], piece: 'straight-h', type: 'swap' },
                              ],
                            },
                          },
                          {
                            at: [1, 0],
                            id: 'n',
                            // The last one: a winding road. From the top point it turns
                            // left into [0, 0], down to [1, 0], right into the centre and
                            // down to the bottom point. Top + bottom in 4 swaps; the
                            // corner at [2, 2] ends up as a spare.
                            puzzle: {
                              name: 'Winding Down',
                              size: 3,
                              points: ['top', 'bottom'],
                              types: { top: 'swap', bottom: 'swap' },
                              blocked: [],
                              cells: [
                                { at: [1, 0], piece: 'straight-v', type: 'swap' },
                                { at: [0, 0], piece: 'straight-v', type: 'swap' },
                                { at: [2, 2], piece: 'corner-left-top', type: 'swap' },
                                { at: [2, 1], piece: 'corner-top-right', type: 'swap' },
                                { at: [0, 1], piece: 'corner-bottom-left', type: 'swap' },
                                { at: [1, 1], piece: 'corner-right-bottom', type: 'swap' },
                              ],
                            },
                          },
                          { at: [1, 1], piece: 'corner-left-top', type: 'swap' },
                          { at: [0, 2], piece: 'corner-top-right', type: 'swap' },
                        ],
                      },
                    },
                    // A plain corner in layer 3 (it slides).
                    { at: [1, 0], piece: 'corner-left-top' },
                  ],
                },
              },
              {
                at: [1, 1],
                id: 'layer-3b',
                // The rotation layer 3: rotate (green) points all the way
                // down, so everything inside it turns instead of sliding.
                puzzle: {
                  name: 'Mini Level 2',
                  size: 3,
                  // Two rotation overviews and rotation pieces. Nothing here
                  // moves, it only turns:
                  //
                  //   row 0:  .  5  .        5 = mini-5 (left + right)
                  //   row 1:  -  6  |        6 = mini-6 (top + left)
                  //   row 2:  .  └  .        - | └ = rotation pieces
                  //
                  // Solution (3 turns): mini-5 turns once (vertical), mini-6
                  // once (top + right), and the straight at [1, 2] once.
                  // The path: top - mini-5 down - mini-6 right - right.
                  points: ['top', 'right'],
                  types: { top: 'rotate', right: 'rotate' },
                  blocked: [],
                  cells: [
                    {
                      at: [0, 1],
                      id: 'mini-5',
                      // The first rotation overview.
                      puzzle: {
                        name: 'Mini Spin',
                        size: 3,
                        // The centre is blocked, so the path runs round the
                        // bottom:
                        //
                        //   row 1:  o  #  q        o = left+bottom (twist)
                        //   row 2:  └  p  ┐        p = top+bottom, q = top+right
                        //                          └ ┐ = rotation corners
                        //
                        // Solution (4 turns): the corner at [2, 0], p, the
                        // corner at [2, 2] and q, once each.
                        // The twist: o's easiest shape is a straight (2 turns),
                        // but a straight at [1, 0] runs into the blocked
                        // centre, so o is re-solved as a corner (3 turns).
                        // Sub-puzzles (fewest turns): o 2 (corner 3), p 3, q 4.
                        points: ['left', 'right'],
                        types: { left: 'rotate', right: 'rotate' },
                        blocked: [[1, 1]],
                        cells: [
                          {
                            at: [1, 0],
                            id: 'o',
                            // The first rotation puzzle. Easiest: turn the
                            // corner at [1, 0] twice -> left + right over the
                            // top (2 turns). Harder: left + bottom. The corners
                            // at [1, 0], [2, 0] and [2, 1] once each (3 turns).
                            // The overview needs the corner.
                            puzzle: {
                              name: 'First Spin',
                              size: 3,
                              points: ['left', 'right', 'bottom'],
                              types: { left: 'rotate', right: 'rotate', bottom: 'rotate' },
                              blocked: [[1, 1]],
                              cells: [
                                { at: [1, 0], piece: 'corner-right-bottom', type: 'rotate' },
                                { at: [0, 0], piece: 'corner-right-bottom', type: 'rotate' },
                                { at: [0, 1], piece: 'straight-h', type: 'rotate' },
                                { at: [0, 2], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [1, 2], piece: 'corner-top-right', type: 'rotate' },
                                { at: [2, 0], piece: 'corner-left-top', type: 'rotate' },
                                { at: [2, 1], piece: 'corner-right-bottom', type: 'rotate' },
                              ],
                            },
                          },
                          {
                            at: [2, 1],
                            id: 'p',
                            // The centre is a corner, so the path detours
                            // round the right. Top + bottom in 3 turns: the
                            // corners at [1, 1], [1, 2] and [2, 2].
                            puzzle: {
                              name: 'Detour',
                              size: 3,
                              points: ['top', 'bottom'],
                              types: { top: 'rotate', bottom: 'rotate' },
                              blocked: [],
                              cells: [
                                { at: [0, 1], piece: 'straight-v', type: 'rotate' },
                                { at: [1, 1], piece: 'corner-left-top', type: 'rotate' },
                                { at: [1, 2], piece: 'corner-right-bottom', type: 'rotate' },
                                { at: [2, 2], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [2, 1], piece: 'corner-right-bottom', type: 'rotate' },
                                { at: [1, 0], piece: 'straight-h', type: 'rotate' },
                                { at: [2, 0], piece: 'corner-top-right', type: 'rotate' },
                              ],
                            },
                          },
                          {
                            at: [1, 2],
                            id: 'q',
                            // Top + right in 4 turns: the straight at [0, 1]
                            // once, the centre corner twice, the straight at
                            // [1, 2] once.
                            puzzle: {
                              name: 'Quarter Turns',
                              size: 3,
                              points: ['top', 'right'],
                              types: { top: 'rotate', right: 'rotate' },
                              blocked: [[0, 2]],
                              cells: [
                                { at: [0, 1], piece: 'straight-h', type: 'rotate' },
                                { at: [1, 1], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [1, 2], piece: 'straight-v', type: 'rotate' },
                                { at: [0, 0], piece: 'corner-left-top', type: 'rotate' },
                                { at: [1, 0], piece: 'corner-left-top', type: 'rotate' },
                                { at: [2, 1], piece: 'corner-top-right', type: 'rotate' },
                                { at: [2, 2], piece: 'straight-v', type: 'rotate' },
                              ],
                            },
                          },
                          { at: [2, 0], piece: 'corner-left-top', type: 'rotate' },
                          { at: [2, 2], piece: 'corner-bottom-left', type: 'rotate' },
                          { at: [0, 1], piece: 'straight-h', type: 'rotate' },
                        ],
                      },
                    },
                    {
                      at: [1, 1],
                      id: 'mini-6',
                      // The second rotation overview.
                      puzzle: {
                        name: 'Mini Spin Back',
                        size: 3,
                        // Two blocked cells, so the path winds all the way
                        // round from the top point to the left one:
                        //
                        //   row 0:  #  r  ┐        r = top+left (twist)
                        //   row 1:  ┐  #  s        s = left+right
                        //   row 2:  t  -  ┘        t = left+bottom
                        //                          ┐ - ┘ = rotation pieces
                        //
                        // Solution (5 turns): r once, the corner at [0, 2]
                        // once, s once, t twice.
                        // The twist: r's easiest shape is a straight (3 turns),
                        // but a straight at [0, 1] runs into the blocked
                        // centre, so r is re-solved as a corner (4 turns).
                        // Sub-puzzles (fewest turns): r 3 (corner 4), s 4, t 5.
                        points: ['top', 'left'],
                        types: { top: 'rotate', left: 'rotate' },
                        blocked: [[0, 0], [1, 1]],
                        cells: [
                          {
                            at: [0, 1],
                            id: 'r',
                            // A twist like tile o. Easiest: top + bottom round
                            // the right (3 turns). Harder: top + left. The
                            // corner at [0, 1] three times, the one at [0, 0]
                            // once (4 turns). The overview needs the corner.
                            puzzle: {
                              name: 'Which Way',
                              size: 3,
                              points: ['top', 'left', 'bottom'],
                              types: { top: 'rotate', left: 'rotate', bottom: 'rotate' },
                              blocked: [[1, 1]],
                              cells: [
                                { at: [0, 1], piece: 'corner-top-right', type: 'rotate' },
                                { at: [0, 2], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [1, 2], piece: 'straight-h', type: 'rotate' },
                                { at: [2, 2], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [2, 1], piece: 'corner-top-right', type: 'rotate' },
                                { at: [0, 0], piece: 'corner-top-right', type: 'rotate' },
                                { at: [1, 0], piece: 'corner-left-top', type: 'rotate' },
                              ],
                            },
                          },
                          {
                            at: [1, 2],
                            id: 's',
                            // The centre is a corner: the path dips into row 2.
                            // Left + right in 4 turns: the corners at [1, 1],
                            // [2, 1], [2, 2] and [1, 2], once each.
                            puzzle: {
                              name: 'Dip and Turn',
                              size: 3,
                              points: ['left', 'right'],
                              types: { left: 'rotate', right: 'rotate' },
                              blocked: [],
                              cells: [
                                { at: [1, 0], piece: 'straight-h', type: 'rotate' },
                                { at: [1, 1], piece: 'corner-right-bottom', type: 'rotate' },
                                { at: [2, 1], piece: 'corner-left-top', type: 'rotate' },
                                { at: [2, 2], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [1, 2], piece: 'corner-top-right', type: 'rotate' },
                                { at: [0, 1], piece: 'straight-h', type: 'rotate' },
                                { at: [2, 0], piece: 'corner-bottom-left', type: 'rotate' },
                              ],
                            },
                          },
                          {
                            at: [2, 0],
                            id: 't',
                            // The last one: the long way round. Left + bottom in
                            // 5 turns: from the centre corner up, over the top,
                            // down the right and back into the bottom point.
                            puzzle: {
                              name: 'Full Circle',
                              size: 3,
                              points: ['left', 'bottom'],
                              types: { left: 'rotate', bottom: 'rotate' },
                              blocked: [[2, 0]],
                              cells: [
                                { at: [1, 0], piece: 'straight-h', type: 'rotate' },
                                { at: [1, 1], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [0, 1], piece: 'corner-top-right', type: 'rotate' },
                                { at: [0, 2], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [1, 2], piece: 'straight-h', type: 'rotate' },
                                { at: [2, 2], piece: 'corner-bottom-left', type: 'rotate' },
                                { at: [2, 1], piece: 'corner-top-right', type: 'rotate' },
                              ],
                            },
                          },
                          { at: [0, 2], piece: 'corner-right-bottom', type: 'rotate' },
                          { at: [2, 2], piece: 'corner-left-top', type: 'rotate' },
                          { at: [2, 1], piece: 'straight-h', type: 'rotate' },
                          { at: [1, 0], piece: 'corner-bottom-left', type: 'rotate' },
                        ],
                      },
                    },
                    { at: [1, 2], piece: 'straight-v', type: 'rotate' },
                    { at: [1, 0], piece: 'straight-h', type: 'rotate' },
                    { at: [2, 1], piece: 'corner-top-right', type: 'rotate' },
                  ],
                },
              },
              // Plain corners in layer 4 (they slide).
              { at: [2, 0], piece: 'corner-top-right' },
              { at: [2, 2], piece: 'corner-left-top' },
              { at: [0, 2], piece: 'corner-right-bottom' },
            ],
          },
        },
        // Layer 5's pieces: one of each type.
        { at: [0, 1], piece: 'straight-h', type: 'rotate' },
        { at: [1, 1], piece: 'straight-h' },
        { at: [1, 2], piece: 'straight-h' },
        { at: [2, 2], piece: 'corner-left-top', type: 'swap' },
      ],
    },
  },
  {
    // A small level to try rotation (milestone 17). No menu button any more:
    // the Rotation button opens `rotation-2` at the end of this file.
    // Two layers, every grid 3x3. Every sub-puzzle has rotate (green) points,
    // so every tile here is a rotation tile once solved: drag it to turn it,
    // tap it to go inside.
    id: 'rotation-1',
    set: 'rotation-old',
    hidden: true,
    look: 'flow-juice', // drawn like the New look level
    firstPuzzle: 'r1',
    puzzle: {
      name: 'Rotation',
      // The overview. Solved, r1 is a horizontal straight, but r2 and r3 are
      // vertical straights, so each has to be turned once (2 turns):
      //
      //   row 1:  r1  r2  r3      points left + right (slide)
      size: 3,
      points: ['left', 'right'],
      blocked: [],
      cells: [
        {
          at: [1, 0],
          id: 'r1',
          // Rotation pieces: tap the two vertical straights to turn them
          // (2 turns). The corner below is a slide piece, in the way of nothing.
          puzzle: {
            name: 'First Turn',
            size: 3,
            points: ['left', 'right'],
            types: { left: 'rotate', right: 'rotate' },
            blocked: [],
            cells: [
              { at: [1, 0], piece: 'straight-v', type: 'rotate' },
              { at: [1, 1], piece: 'straight-h' },
              { at: [1, 2], piece: 'straight-v', type: 'rotate' },
              { at: [2, 1], piece: 'corner-top-right' },
            ],
          },
        },
        {
          at: [1, 1],
          id: 'r2',
          // Slide the straight at [1, 0] right (1 move): top + bottom. In the
          // overview the tile then needs one turn, and going back inside
          // shows the whole puzzle turned with it.
          puzzle: {
            name: 'Turned Inside',
            size: 3,
            points: ['top', 'bottom'],
            types: { top: 'rotate', bottom: 'rotate' },
            blocked: [],
            cells: [
              { at: [0, 1], piece: 'straight-v' },
              { at: [1, 0], piece: 'straight-v' },
              { at: [2, 1], piece: 'straight-v' },
            ],
          },
        },
        {
          at: [1, 2],
          id: 'r3',
          // Turn the two horizontal straights in column 1 (2 turns): top +
          // bottom. The corner at [1, 2] turns too, but leads nowhere.
          puzzle: {
            name: 'Corner Turns',
            size: 3,
            points: ['top', 'bottom'],
            types: { top: 'rotate', bottom: 'rotate' },
            blocked: [],
            cells: [
              { at: [0, 1], piece: 'straight-h', type: 'rotate' },
              { at: [1, 1], piece: 'straight-h', type: 'rotate' },
              { at: [2, 1], piece: 'straight-v' },
              { at: [1, 2], piece: 'corner-left-top', type: 'rotate' },
            ],
          },
        },
      ],
    },
  },
];

// The Flow look prototype (milestone 20). Menu button: 'New look' (flow-juice):
//   'flow-light' - the look, on a copy of the Rotation level (hidden, no menu button)
//   'flow-juice' - the look plus a feel pass, on a copy of the 3x3 level (`mini-basics`)
// A `look` makes the game draw in the new style (js/render.js, style.css); levels
// without one keep today's art. In flow-light, layer 1 shows all three types:
// slide pieces (most of them), rotation pieces, and one amber swap piece added to
// `r2` (a decoy: nothing needs it).
(function (C) {
  function copyOf(baseId, tone) {
    const copy = JSON.parse(JSON.stringify(C.LEVELS.find((l) => l.id === baseId)));
    copy.id = 'flow-' + tone;
    copy.set = 'flow-' + tone;
    copy.look = 'flow-' + tone;
    return copy;
  }

  const light = copyOf('rotation-1', 'light');
  light.puzzle.name = 'Flow';
  const r2 = light.puzzle.cells.find((cell) => cell.id === 'r2');
  r2.puzzle.cells.push({ at: [2, 2], piece: 'corner-left-top', type: 'swap' });
  light.hidden = true; // not in the menu any more (the 'New look' button is flow-juice); kept so it can come back
  C.LEVELS.push(light);

  C.LEVELS.push(copyOf('mini-basics', 'juice'));
})(window.Circuit);

// The meta tile prototype (experimental, menu button 'Meta'): a 3x3 level in the
// Flow look where purple meta tiles are carried through the inventory. See
// js/inventory.js. It has four layers: layers 1-3 below (the tile `meta-a`),
// and a layer 4 with a second layer 3, Workshop, added in the block after this one.
//
//   layer 3  meta-a    Meta Test  points left + bottom: needs Donor (a straight) and Receiver (a corner)
//   layer 2  donor     Donor      m1 blocks its route; lift m1 out, then b slides down
//   layer 2  receiver  Receiver   a gap only m1 can fill (no tile can slide into it)
//   layer 1  m1 (meta), a, b, c (in Donor), d, e (in Receiver)
//
// The intended play: solve m1 (the game opens there), then a, b and c, lift m1
// into the inventory (or move it aside), slide b down: Donor connects. Zoom out,
// enter Receiver, solve d and e, slide e down, drop m1 into the gap: Receiver
// connects. In the top, Receiver slides down and the vertical slides left.
window.Circuit.LEVELS.push({
  id: 'meta-1',
  set: 'meta',
  look: 'flow-juice',
  firstPuzzle: 'm1',
  puzzle: {
    name: 'Meta Test',
    size: 3,
    // Points left and bottom. Route: Donor at [1,0] (a straight), Receiver
    // slides down into [1,1] (a left + bottom corner), the vertical slides left
    // into [2,1]. 2 moves. The blocked corners keep Donor where it is.
    //
    //   row 0:  #  R  .        D = donor, R = receiver
    //   row 1:  D  .  .        | = a vertical
    //   row 2:  #  .  |
    //
    // m1 dropped here doesn't help: it is a vertical, and the route needs a
    // corner at [1,1], which only Receiver can be (and Receiver needs m1).
    points: ['left', 'bottom'],
    blocked: [[0, 0], [2, 0]],
    cells: [
      { at: [2, 2], piece: 'straight-v' },
      {
        at: [1, 0],
        id: 'donor',
        puzzle: {
          name: 'Donor',
          size: 3,
          // Points left and right: a, the middle cell and c in row 1. m1 (a
          // vertical once solved) sits in the middle and never slides: lift it
          // out (or move it to [2,1]), then b slides down.
          //
          //   row 0:  #  b  #
          //   row 1:  a  m1 c
          //   row 2:  #  .  #
          points: ['left', 'right'],
          blocked: [[0, 0], [0, 2], [2, 0], [2, 2]],
          cells: [
            {
              at: [1, 1],
              id: 'm1',
              puzzle: {
                name: 'Carry Me',
                size: 3,
                // The meta tile: purple points top and bottom (a vertical).
                // 2 moves: the left vertical slides right, the corner one slides left.
                //   row 0:  .  |  .
                //   row 1:  |  .  .
                //   row 2:  .  .  |
                points: ['top', 'bottom'],
                types: { top: 'meta', bottom: 'meta' },
                cells: [
                  { at: [0, 1], piece: 'straight-v' },
                  { at: [1, 0], piece: 'straight-v' },
                  { at: [2, 2], piece: 'straight-v' },
                ],
              },
            },
            {
              at: [1, 0],
              id: 'a',
              puzzle: {
                name: 'Step In',
                size: 3,
                // 1 move: the top one slides down.
                points: ['left', 'right'],
                cells: [
                  { at: [1, 0], piece: 'straight-h' },
                  { at: [0, 1], piece: 'straight-h' },
                  { at: [1, 2], piece: 'straight-h' },
                ],
              },
            },
            {
              at: [0, 1],
              id: 'b',
              puzzle: {
                name: 'Two Up',
                size: 3,
                // 2 moves: the bottom left one up, the top one down.
                points: ['left', 'right'],
                cells: [
                  { at: [2, 0], piece: 'straight-h' },
                  { at: [0, 1], piece: 'straight-h' },
                  { at: [1, 2], piece: 'straight-h' },
                ],
              },
            },
            {
              at: [1, 2],
              id: 'c',
              puzzle: {
                name: 'Crossing',
                size: 3,
                // 2 moves: the bottom one up, the top right one down.
                points: ['left', 'right'],
                cells: [
                  { at: [1, 0], piece: 'straight-h' },
                  { at: [2, 1], piece: 'straight-h' },
                  { at: [0, 2], piece: 'straight-h' },
                ],
              },
            },
          ],
        },
      },
      {
        at: [0, 1],
        id: 'receiver',
        puzzle: {
          name: 'Receiver',
          size: 3,
          // Points left and bottom: d at [1,0], e (a corner) slides down into
          // [1,1], and the gap at [2,1] needs a vertical. No tile can slide into
          // it (its sides are blocked, and e must stay above it): only m1 fits.
          //
          //   row 0:  .  e  .
          //   row 1:  d  .  .
          //   row 2:  #  _  #
          points: ['left', 'bottom'],
          blocked: [[2, 0], [2, 2]],
          cells: [
            {
              at: [1, 0],
              id: 'd',
              puzzle: {
                name: 'Diagonal',
                size: 3,
                // 2 moves: the top left one down, the bottom right one up.
                points: ['left', 'right'],
                cells: [
                  { at: [0, 0], piece: 'straight-h' },
                  { at: [1, 1], piece: 'straight-h' },
                  { at: [2, 2], piece: 'straight-h' },
                ],
              },
            },
            {
              at: [0, 1],
              id: 'e',
              puzzle: {
                name: 'Turn Down',
                size: 3,
                // A left + bottom corner, 3 moves: the corner slides left, the
                // vertical slides left, the top left horizontal slides down.
                points: ['left', 'bottom'],
                cells: [
                  { at: [0, 0], piece: 'straight-h' },
                  { at: [1, 2], piece: 'corner-bottom-left' },
                  { at: [2, 2], piece: 'straight-v' },
                ],
              },
            },
          ],
        },
      },
    ],
  },
});

// (The 3x3 Meta World below was replaced by the 5x5 one at the end of this file;
// its Meta Test and Workshop are kept.)
// The Meta level grows to four layers. The level above becomes the tile
// `meta-a` (layer 3) inside a new top, Meta World (layer 4), next to a second
// layer 3, Workshop, which tries two more ways to use a meta tile:
//
//   layer 4  top          Meta World   needs the overview Courier carried up into its gap
//   layer 3  meta-a       Meta Test    (the level above, unchanged)
//   layer 3  workshop     Workshop     Courier blocks its route: carry it out (up to layer 4)
//   layer 2  full-house   Full House   no empty cell, nothing slides: lift m2 to make a gap,
//                                      slide two things, drop m2 back into the new gap
//   layer 2  courier      Courier      an overview that is itself a meta tile (meta points)
//   layer 1  m2 (meta), f1 (in Full House), k1, k2 (in Courier)
//
// m1 and m2 are both verticals, so either one fits Receiver's gap and Full
// House's top cell: meta tiles of the same shape are interchangeable.
(function (C) {
  const level = C.LEVELS.find((l) => l.id === 'meta-1');
  const metaTest = level.puzzle; // the old top, now the tile meta-a

  level.puzzle = {
    name: 'Meta World',
    size: 3,
    // Points left and right. Route: meta-a at [1,0] (a left + bottom corner),
    // c1 slides left into [2,0], Courier (a straight) drops into the gap at
    // [2,1], Workshop slides down into [2,2] (a left + top corner), c2 slides
    // down into [1,2]. 3 slides and 1 drop.
    //
    //   row 0:  #  .  c2       A = meta-a, W = workshop
    //   row 1:  A  #  W        c1 = a top + right corner
    //   row 2:  .  c1 .        c2 = a right + bottom corner
    //
    // Nothing else is a straight, so only Courier fills [2,1]. Courier is a
    // layer 2 tile carried up into layer 4: its puzzles are numbered again
    // (Courier becomes layer 3, k1 and k2 layer 2).
    points: ['left', 'right'],
    blocked: [[0, 0], [1, 1]],
    cells: [
      { at: [0, 2], piece: 'corner-right-bottom' },
      { at: [2, 1], piece: 'corner-top-right' },
      { at: [1, 0], id: 'meta-a', puzzle: metaTest },
      {
        at: [1, 2],
        id: 'workshop',
        puzzle: {
          name: 'Workshop',
          size: 3,
          // Points left and top, the middle blocked, so the only route is round
          // the top left corner: Full House at [1,0] (a left + top corner), a
          // right + bottom corner at [0,0], a left + top corner at [0,1].
          // Courier (a meta straight) starts in [0,0] and never slides: carry it
          // out (lift it, or move it aside first), then both corners slide left.
          // 3 slides and 1 lift.
          //
          //   row 0:  K  ┌  ┘        K = courier, F = full-house
          //   row 1:  .  #  .
          //   row 2:  F  .  .
          //
          // A straight fits nowhere on this route, so Courier can't help here.
          points: ['left', 'top'],
          blocked: [[1, 1]],
          cells: [
            { at: [0, 1], piece: 'corner-right-bottom' },
            { at: [0, 2], piece: 'corner-left-top' },
            {
              at: [2, 0],
              id: 'full-house',
              puzzle: {
                name: 'Full House',
                size: 3,
                // Points left and top. Only 5 cells (the rest blocked), all full,
                // so nothing can slide. Lift m2 (a meta vertical): its cell is
                // the gap. f1 slides left, the corner slides down, and m2 goes
                // back in at [0,1], the new gap. 2 slides, a lift and a drop.
                //
                //   row 0:  -  ┘  -        - = plain straights (fillers): neither fits the
                //                          top cell, which needs a vertical (only m2 is one)
                //   row 1:  m2 f1 #        ┘ = a left + top corner
                //   row 2:  #  #  #
                points: ['left', 'top'],
                blocked: [[1, 2], [2, 0], [2, 1], [2, 2]],
                cells: [
                  { at: [0, 0], piece: 'straight-h' },
                  { at: [0, 1], piece: 'corner-left-top' },
                  { at: [0, 2], piece: 'straight-h' },
                  {
                    at: [1, 0],
                    id: 'm2',
                    puzzle: {
                      name: 'Second Key',
                      size: 3,
                      // A meta vertical, 2 moves: the top right one slides
                      // left, the bottom left one slides right.
                      points: ['top', 'bottom'],
                      types: { top: 'meta', bottom: 'meta' },
                      cells: [
                        { at: [0, 2], piece: 'straight-v' },
                        { at: [1, 1], piece: 'straight-v' },
                        { at: [2, 0], piece: 'straight-v' },
                      ],
                    },
                  },
                  {
                    at: [1, 1],
                    id: 'f1',
                    puzzle: {
                      name: 'Filler',
                      size: 3,
                      // 2 moves: the top left one down, the bottom one up.
                      points: ['left', 'right'],
                      cells: [
                        { at: [0, 0], piece: 'straight-h' },
                        { at: [2, 1], piece: 'straight-h' },
                        { at: [1, 2], piece: 'straight-h' },
                      ],
                    },
                  },
                ],
              },
            },
            {
              at: [0, 0],
              id: 'courier',
              puzzle: {
                name: 'Courier',
                size: 3,
                // An overview with meta points: once connected, the whole
                // overview is a meta tile (a straight). 2 slides: k1 down, the
                // straight up.
                //
                //   row 0:  k1 .  .
                //   row 1:  .  k2 .
                //   row 2:  .  .  -
                points: ['left', 'right'],
                types: { left: 'meta', right: 'meta' },
                cells: [
                  { at: [2, 2], piece: 'straight-h' },
                  {
                    at: [0, 0],
                    id: 'k1',
                    puzzle: {
                      name: 'Parcel',
                      size: 3,
                      // 2 moves: the top one down, the bottom right one up.
                      points: ['left', 'right'],
                      cells: [
                        { at: [1, 0], piece: 'straight-h' },
                        { at: [0, 1], piece: 'straight-h' },
                        { at: [2, 2], piece: 'straight-h' },
                      ],
                    },
                  },
                  {
                    at: [1, 1],
                    id: 'k2',
                    puzzle: {
                      name: 'Stamp',
                      size: 3,
                      // 3 moves: the bottom left one up, the top one down, the
                      // bottom right one up.
                      points: ['left', 'right'],
                      cells: [
                        { at: [2, 0], piece: 'straight-h' },
                        { at: [0, 1], piece: 'straight-h' },
                        { at: [2, 2], piece: 'straight-h' },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    ],
  };
})(window.Circuit);

// The Meta level grows again (it now also holds what was tried as "Meta 2"):
// its top, Meta World, becomes a 5x5 grid with five layer 3 puzzles (and Key):
//
//   layer 4  top        Meta World  5x5: needs all five layer 3s, and a meta straight dropped into its gap
//   layer 3  meta-a     Meta Test   (above: m1 carried from Donor to Receiver)
//   layer 3  workshop   Workshop    (above: lift m2 in Full House, carry Courier out)
//   layer 3  exchange   Exchange    West and East swap their meta tiles through the inventory
//   layer 3  refit      Refit       the meta overview Hub moves, and must be changed inside
//   layer 3  yard       Yard        a full swap overview: lift the spare, drop Key, swap it into place
//   layer 3  key        Key         a meta corner on the top (carried down into Yard)
//   layer 2  west, east (in Exchange); hub (meta), r1, r2 (in Refit); y1, y2 (swap), spare (meta) (in Yard)
//   layer 1  e1-e3, w1-w3 (meta, start in West and East); h2 (in Hub)
//
// Exchange: West and East both need the other one's tiles. Each has one
// parking cell off its route, so one round trip is enough: in West lift e1,
// e2 and e3; in East drop e1 in the parking cell, lift w1, move e1 into its
// place (a meta tile moves straight to any empty cell of its puzzle), and the
// same for e2 and e3; back in West drop w1, w2 and w3. w2 comes out of East as
// a straight (1 move) but West needs it as a corner (4 moves): enter it again
// in West and re-solve it.
//
// Yard: a swap overview (amber) that is full, so nothing can be dropped in
// it. Lift its spare meta tile to make a gap, drop Key (a meta corner that
// starts in Meta World, in Workshop's way) into the gap, and swap it into
// place with a swap piece. In Meta World, Yard is a swap tile: once
// connected, it swaps with the vertical in the route.
//
// Refit: Hub, a meta overview, is a straight the easy way, but Refit needs it
// as a corner: go into Hub, then into h2, and re-solve h2 as a corner.
//
// Meta tiles of the same shape stand in for each other all over the level
// (m1, m2 and w3 are verticals; Courier, w1 and Hub can be straights; w2 and
// Hub can be left + bottom corners). Each is needed somewhere at the end.
(function (C) {
  const level = C.LEVELS.find((l) => l.id === 'meta-1');
  const tileOf = (id) => level.puzzle.cells.find((c) => c.id === id).puzzle;
  const metaTest = tileOf('meta-a');
  const workshop = tileOf('workshop');

  const exchange = {
    name: 'Exchange',
    size: 3,
    // Points left and right. Route: West at [1,0] (a left + bottom corner),
    // the top + right corner slides left into [2,0], the straight slides left
    // into [2,1], East slides down into [2,2] (a left + top corner), the
    // corner slides down into [1,2]. 4 slides.
    //
    //   row 0:  #  .  ┌        W = west, E = east
    //   row 1:  W  #  E
    //   row 2:  .  └  -
    //
    // East only slides once it is connected (powered), so it can't just be
    // replaced by a meta corner dropped into [2,2].
    points: ['left', 'right'],
    blocked: [[0, 0], [1, 1]],
    cells: [
      { at: [0, 2], piece: 'corner-right-bottom' },
      { at: [2, 1], piece: 'corner-top-right' },
      { at: [2, 2], piece: 'straight-h' },
      {
        at: [1, 0],
        id: 'west',
        puzzle: {
          name: 'West',
          size: 3,
          // Points left and bottom. Three cells make the route: [1,0] needs a
          // straight, [1,1] a left + bottom corner, [2,1] a vertical. It starts
          // full of East's corners (e1, e2, e3), so nothing slides. [0,2] is a
          // parking cell (P): walled in, off the route, a place to drop a tile.
          //   row 0:  #  #  P
          //   row 1:  e1 e2 #
          //   row 2:  #  e3 #
          points: ['left', 'bottom'],
          blocked: [[0, 0], [0, 1], [1, 2], [2, 0], [2, 2]],
          cells: [
            {
              at: [1, 0],
              id: 'e1',
              puzzle: {
                name: 'Hook',
                size: 3,
                // Meta points left and top (a corner). 2 slides.
                //   row 0:  .  .  |
                //   row 1:  .  ┘  .
                //   row 2:  -  .  .
                points: ['left', 'top'],
                types: { left: 'meta', top: 'meta' },
                cells: [
                  { at: [0, 2], piece: 'straight-v' },
                  { at: [1, 1], piece: 'corner-left-top' },
                  { at: [2, 0], piece: 'straight-h' },
                ],
              },
            },
            {
              at: [1, 1],
              id: 'e2',
              puzzle: {
                name: 'Bend',
                size: 3,
                // Meta points right and bottom (a corner). 2 slides.
                //   row 0:  .  ┌  .
                //   row 1:  .  .  -
                //   row 2:  |  .  .
                points: ['right', 'bottom'],
                types: { right: 'meta', bottom: 'meta' },
                cells: [
                  { at: [0, 1], piece: 'corner-right-bottom' },
                  { at: [1, 2], piece: 'straight-h' },
                  { at: [2, 0], piece: 'straight-v' },
                ],
              },
            },
            {
              at: [2, 1],
              id: 'e3',
              puzzle: {
                name: 'Elbow',
                size: 3,
                // Meta points left and top (a corner, like e1). 2 slides.
                //   row 0:  |  .  .
                //   row 1:  -  .  ┘
                //   row 2:  .  .  .
                points: ['left', 'top'],
                types: { left: 'meta', top: 'meta' },
                cells: [
                  { at: [0, 0], piece: 'straight-v' },
                  { at: [1, 0], piece: 'straight-h' },
                  { at: [1, 2], piece: 'corner-left-top' },
                ],
              },
            },
          ],
        },
      },
      {
        at: [1, 2],
        id: 'east',
        puzzle: {
          name: 'East',
          size: 3,
          // Points left and top. Three cells make the route: [1,0] needs a
          // left + top corner, [0,0] a right + bottom corner, [0,1] a left + top
          // corner. It starts full of West's tiles (w1, w2, w3), so nothing
          // slides. [2,2] is a parking cell (P), like West's.
          //   row 0:  w2 w3 #
          //   row 1:  w1 #  #
          //   row 2:  #  #  P
          points: ['left', 'top'],
          blocked: [[0, 2], [1, 1], [1, 2], [2, 0], [2, 1]],
          cells: [
            {
              at: [1, 0],
              id: 'w1',
              puzzle: {
                name: 'Bar',
                size: 3,
                // Meta points left and right (a straight). 2 slides.
                //   row 0:  .  -  .
                //   row 1:  -  .  .
                //   row 2:  .  .  -
                points: ['left', 'right'],
                types: { left: 'meta', right: 'meta' },
                cells: [
                  { at: [0, 1], piece: 'straight-h' },
                  { at: [1, 0], piece: 'straight-h' },
                  { at: [2, 2], piece: 'straight-h' },
                ],
              },
            },
            {
              at: [0, 0],
              id: 'w2',
              puzzle: {
                name: 'Two Ways',
                size: 3,
                // Meta points left, top and bottom: it can be a vertical (1 slide:
                // [1,2] slides left) or a left + bottom corner (4 slides: the
                // straight below slides up, the vertical on the right slides down,
                // the corner slides down and then left). West needs the corner.
                //   row 0:  .  |  ┐
                //   row 1:  .  .  |
                //   row 2:  -  |  .
                points: ['left', 'top', 'bottom'],
                types: { left: 'meta', top: 'meta', bottom: 'meta' },
                cells: [
                  { at: [0, 1], piece: 'straight-v' },
                  { at: [0, 2], piece: 'corner-bottom-left' },
                  { at: [1, 2], piece: 'straight-v' },
                  { at: [2, 0], piece: 'straight-h' },
                  { at: [2, 1], piece: 'straight-v' },
                ],
              },
            },
            {
              at: [0, 1],
              id: 'w3',
              puzzle: {
                name: 'Post',
                size: 3,
                // Meta points top and bottom (a vertical). 1 slide.
                //   row 0:  |  .  .
                //   row 1:  .  |  .
                //   row 2:  .  |  .
                points: ['top', 'bottom'],
                types: { top: 'meta', bottom: 'meta' },
                cells: [
                  { at: [0, 0], piece: 'straight-v' },
                  { at: [1, 1], piece: 'straight-v' },
                  { at: [2, 1], piece: 'straight-v' },
                ],
              },
            },
          ],
        },
      },
    ],
  };

  const refit = {
    name: 'Refit',
    size: 3,
    // Points top and right. Route: r1 slides up into [0,1] (a top + right
    // corner), Hub at [0,2] as a left + bottom corner, r2 slides up into [1,2]
    // (a top + right corner). Hub starts in [1,2], in r2's way, and never
    // slides: move it (or lift it and drop it) into [0,2]. Hub is a straight
    // the easy way: it only fits as the corner, changed inside (in h2).
    //
    //   row 0:  #  .  .        H = hub
    //   row 1:  .  r1 H
    //   row 2:  .  .  r2
    points: ['top', 'right'],
    blocked: [[0, 0]],
    cells: [
      {
        at: [1, 1],
        id: 'r1',
        puzzle: {
          name: 'Way In',
          size: 3,
          // Points top and right. 2 slides: the corner slides right, the
          // straight in the corner slides up.
          //   row 0:  .  |  .
          //   row 1:  └  .  .
          //   row 2:  .  .  -
          points: ['top', 'right'],
          cells: [
            { at: [0, 1], piece: 'straight-v' },
            { at: [1, 0], piece: 'corner-top-right' },
            { at: [2, 2], piece: 'straight-h' },
          ],
        },
      },
      {
        at: [2, 2],
        id: 'r2',
        puzzle: {
          name: 'Way Out',
          size: 3,
          // Points top and right. 3 slides: the vertical slides right, the
          // corner slides up, the straight slides down.
          //   row 0:  |  .  -
          //   row 1:  .  .  .
          //   row 2:  .  └  .
          points: ['top', 'right'],
          cells: [
            { at: [0, 0], piece: 'straight-v' },
            { at: [0, 2], piece: 'straight-h' },
            { at: [2, 1], piece: 'corner-top-right' },
          ],
        },
      },
      {
        at: [1, 2],
        id: 'hub',
        puzzle: {
          name: 'Hub',
          size: 3,
          // A meta overview with three meta points: left, right and bottom.
          // With h2 a straight, the straight on top slides down: a straight (1
          // slide). With h2 a left + bottom corner, the vertical slides left: a
          // left + bottom corner (1 slide). Refit needs the corner.
          //   row 0:  .  .  -
          //   row 1:  -  h2 .
          //   row 2:  .  .  |
          points: ['left', 'right', 'bottom'],
          types: { left: 'meta', right: 'meta', bottom: 'meta' },
          cells: [
            { at: [0, 2], piece: 'straight-h' },
            { at: [1, 0], piece: 'straight-h' },
            { at: [2, 2], piece: 'straight-v' },
            {
              at: [1, 1],
              id: 'h2',
              puzzle: {
                name: 'Switch',
                size: 3,
                // Points left, right and bottom. A straight in 1 slide (the top
                // one slides down), or a left + bottom corner in 4 (the
                // vertical slides right, the top straight slides left, the
                // corner slides left and then down).
                //   row 0:  .  -  ┐
                //   row 1:  -  .  -
                //   row 2:  |  .  .
                points: ['left', 'right', 'bottom'],
                cells: [
                  { at: [0, 1], piece: 'straight-h' },
                  { at: [0, 2], piece: 'corner-bottom-left' },
                  { at: [1, 0], piece: 'straight-h' },
                  { at: [1, 2], piece: 'straight-h' },
                  { at: [2, 0], piece: 'straight-v' },
                ],
              },
            },
          ],
        },
      },
    ],
  };

  // Every piece in Yard swaps (type 'swap'); its tiles y1 and y2 have swap
  // points. The spare (a meta straight) and Key (a meta corner) don't swap
  // themselves, but swap pieces and tiles can swap with them.
  const yard = {
    name: 'Yard',
    size: 3,
    // Swap points left and right. Route: y1 at [1,0] (a straight), Key at
    // [1,1] (a left + bottom corner), the corner at [2,1], y2 at [2,2] (a left
    // + top corner), the corner at [1,2]. It starts full, so nothing can be
    // dropped in: lift the spare (S) for a gap at [0,0], drop Key there and
    // swap the vertical at [1,1] with it. y2 swaps down with [2,2], the corner
    // at [2,0] swaps into [1,2]. 3 swaps, a lift and a drop. (Key is no use
    // where it is dropped: in the corner it opens onto the board's edge.)
    //
    //   row 0:  S  |  |
    //   row 1:  y1 |  y2
    //   row 2:  ┌  └  |
    //
    // Nothing else in reach is a left + bottom corner, so only Key (or another
    // meta corner of that shape) fills [1,1].
    points: ['left', 'right'],
    types: { left: 'swap', right: 'swap' },
    cells: [
      { at: [0, 1], piece: 'straight-v', type: 'swap' },
      { at: [0, 2], piece: 'straight-v', type: 'swap' },
      { at: [1, 1], piece: 'straight-v', type: 'swap' },
      { at: [2, 0], piece: 'corner-right-bottom', type: 'swap' },
      { at: [2, 1], piece: 'corner-top-right', type: 'swap' },
      { at: [2, 2], piece: 'straight-v', type: 'swap' },
      {
        at: [1, 0],
        id: 'y1',
        puzzle: {
          name: 'Rail',
          size: 3,
          // Swap points left and right. 2 swaps: each vertical in row 1 swaps
          // with the straight above it.
          //   row 0:  -  .  -
          //   row 1:  |  -  |
          points: ['left', 'right'],
          types: { left: 'swap', right: 'swap' },
          cells: [
            { at: [0, 0], piece: 'straight-h', type: 'swap' },
            { at: [0, 2], piece: 'straight-h', type: 'swap' },
            { at: [1, 0], piece: 'straight-v', type: 'swap' },
            { at: [1, 1], piece: 'straight-h', type: 'swap' },
            { at: [1, 2], piece: 'straight-v', type: 'swap' },
          ],
        },
      },
      {
        at: [1, 2],
        id: 'y2',
        puzzle: {
          name: 'Turn',
          size: 3,
          // Swap points left and top. 2 swaps: the vertical and the straight
          // trade places, the two corners trade places.
          //   row 0:  .  -  .
          //   row 1:  |  └  .
          //   row 2:  .  .  ┘
          points: ['left', 'top'],
          types: { left: 'swap', top: 'swap' },
          cells: [
            { at: [0, 1], piece: 'straight-h', type: 'swap' },
            { at: [1, 0], piece: 'straight-v', type: 'swap' },
            { at: [1, 1], piece: 'corner-top-right', type: 'swap' },
            { at: [2, 2], piece: 'corner-left-top', type: 'swap' },
          ],
        },
      },
      {
        at: [0, 0],
        id: 'spare',
        puzzle: {
          name: 'Spare',
          size: 3,
          // A meta straight, 2 slides: the top left one slides down, the
          // bottom right one slides up.
          //   row 0:  -  .  .
          //   row 1:  .  -  .
          //   row 2:  .  .  -
          points: ['left', 'right'],
          types: { left: 'meta', right: 'meta' },
          cells: [
            { at: [0, 0], piece: 'straight-h' },
            { at: [1, 1], piece: 'straight-h' },
            { at: [2, 2], piece: 'straight-h' },
          ],
        },
      },
    ],
  };

  const key = {
    name: 'Key',
    size: 3,
    // A meta corner, left + bottom. 2 slides: the corner slides down, the
    // vertical slides right.
    //   row 0:  .  ┐  .
    //   row 1:  -  .  .
    //   row 2:  |  .  .
    points: ['left', 'bottom'],
    types: { left: 'meta', bottom: 'meta' },
    cells: [
      { at: [0, 1], piece: 'corner-bottom-left' },
      { at: [1, 0], piece: 'straight-h' },
      { at: [2, 0], piece: 'straight-v' },
    ],
  };

  level.puzzle = {
    name: 'Meta World',
    size: 5,
    // Points left and right. Route: Exchange (a straight) slides down into
    // [2,0], Meta Test (a left + bottom corner) down into [2,1], Refit (a top +
    // right corner) up into [3,1], Courier (a meta straight) dropped into the
    // gap at [3,2], Workshop (a left + top corner) down into [3,3], the corner
    // down into [2,3], and Yard (a swap tile, a straight) swaps with the
    // vertical at [2,4]. Key (K) starts at [3,3], in Workshop's way: lift it
    // (it belongs in Yard). 5 slides, a lift, a drop and a swap.
    //
    //   row 0:  #  #  Y  #  #        X = exchange, A = meta-a, R = refit,
    //   row 1:  X  A  .  ┌  #        W = workshop, Y = yard, K = key
    //   row 2:  .  .  #  W  |
    //   row 3:  .  .  .  K  #
    //   row 4:  #  R  #  .  #
    //
    // Two meta straights are free at the end (Courier from Workshop, the spare
    // from Yard): either one fills the gap at [3,2], the other can go anywhere.
    points: ['left', 'right'],
    blocked: [[0, 0], [0, 1], [0, 3], [0, 4], [1, 4], [2, 2], [3, 4], [4, 0], [4, 2], [4, 4]],
    cells: [
      { at: [1, 3], piece: 'corner-right-bottom' },
      { at: [2, 4], piece: 'straight-v' },
      { at: [1, 0], id: 'exchange', puzzle: exchange },
      { at: [0, 2], id: 'yard', puzzle: yard },
      { at: [3, 3], id: 'key', puzzle: key },
      { at: [1, 1], id: 'meta-a', puzzle: metaTest },
      { at: [4, 1], id: 'refit', puzzle: refit },
      { at: [2, 3], id: 'workshop', puzzle: workshop },
    ],
  };
})(window.Circuit);

// The Rotation level (menu button 'Rotation'): three layers, every grid 3x3,
// in the Flow look. Only rotation: every piece turns, every point is green, so
// every solved tile is a rotation tile. Nothing slides or swaps.
//
//   layer 3  top          Rotation    needs all three overviews, each turned
//   layer 2  spin         Spin        turning only: a1, a2, a3
//   layer 2  detours      Detours     decoys, and b3 must be re-solved as a corner
//   layer 2  switchback   Switchback  long routes, and c1 must be re-solved as a straight
//
// Shapes in the code below: h, v = straights; tr, rb, bl, lt = corners, named
// by the two sides they open to (top, right, bottom, left).
(function (C) {
  const SHAPE = { h: 'straight-h', v: 'straight-v', tr: 'corner-top-right', rb: 'corner-right-bottom', bl: 'corner-bottom-left', lt: 'corner-left-top' };
  const turn = (row, col, shape) => ({ at: [row, col], piece: SHAPE[shape], type: 'rotate' }); // a rotation piece
  const tile = (row, col, id, puzzle) => ({ at: [row, col], id, puzzle });
  // A 3x3 puzzle with green points.
  const puzzle = (name, points, cells, blocked) => ({
    name,
    size: 3,
    points,
    types: Object.fromEntries(points.map((side) => [side, 'rotate'])),
    blocked: blocked || [],
    cells,
  });

  // ---- Spin: turning only ----
  // a1: a straight. Turn the two ends of the middle row (2 turns).
  const a1 = puzzle('First Turn', ['left', 'right'], [turn(1, 0, 'v'), turn(1, 1, 'h'), turn(1, 2, 'v')]);
  // a2: a left + top corner (2 turns).
  const a2 = puzzle('Round the Bend', ['left', 'top'], [turn(1, 0, 'v'), turn(1, 1, 'rb'), turn(0, 1, 'v')]);
  // a3: a vertical, the long way round the blocked middle (3 turns).
  const a3 = puzzle('The Long Way', ['top', 'bottom'],
    [turn(0, 1, 'tr'), turn(0, 0, 'rb'), turn(1, 0, 'h'), turn(2, 0, 'lt'), turn(2, 1, 'bl')], [[1, 1]]);
  // A right + bottom corner: all three tiles have to be turned.
  const spin = puzzle('Spin', ['right', 'bottom'], [tile(2, 1, 'a1', a1), tile(1, 1, 'a2', a2), tile(1, 2, 'a3', a3)]);

  // ---- Detours: decoys and the first re-solve ----
  // b1: a straight, but the route bends over the top (4 turns). Two decoys.
  const b1 = puzzle('Over the Top', ['left', 'right'],
    [turn(1, 0, 'rb'), turn(0, 0, 'rb'), turn(0, 1, 'tr'), turn(1, 1, 'lt'), turn(1, 2, 'v'), turn(2, 0, 'bl'), turn(0, 2, 'v')]);
  // b2: a left + bottom corner round the right side (4 turns). Two decoys.
  const b2 = puzzle('Wrong Turns', ['left', 'bottom'],
    [turn(1, 0, 'v'), turn(1, 1, 'h'), turn(1, 2, 'tr'), turn(2, 2, 'rb'), turn(2, 1, 'lt'), turn(0, 1, 'rb'), turn(2, 0, 'tr')]);
  // b3 (twist): a vertical is 1 turn away (round the left), but Detours needs
  // the top + right corner (3 turns).
  const b3 = puzzle('Two Ways', ['top', 'right', 'bottom'],
    [turn(0, 1, 'lt'), turn(0, 0, 'rb'), turn(1, 0, 'h'), turn(2, 0, 'tr'), turn(2, 1, 'bl'), turn(0, 2, 'tr'), turn(1, 2, 'bl')], [[1, 1]]);
  // A vertical, winding: b1, a corner, b2, a corner, b3. Two decoys.
  const detours = puzzle('Detours', ['top', 'bottom'],
    [tile(0, 1, 'b1', b1), turn(1, 1, 'rb'), tile(1, 0, 'b2', b2), turn(2, 0, 'bl'), tile(2, 1, 'b3', b3), turn(0, 0, 'tr'), turn(2, 2, 'h')]);

  // ---- Switchback: long routes and the second re-solve ----
  // c1 (twist): a top + left corner is 1 turn away, but Switchback needs the
  // vertical, the long way round the right side (5 turns).
  const c1 = puzzle('Bend or Bar', ['top', 'bottom', 'left'],
    [turn(0, 1, 'lt'), turn(0, 0, 'rb'), turn(1, 0, 'tr'), turn(0, 2, 'tr'), turn(1, 2, 'h'), turn(2, 2, 'rb'), turn(2, 1, 'bl')], [[1, 1]]);
  // c2: a straight that zigzags through every row (5 turns). Two decoys.
  const c2 = puzzle('Zigzag', ['left', 'right'],
    [turn(1, 2, 'bl'), turn(2, 2, 'lt'), turn(2, 1, 'rb'), turn(1, 1, 'h'), turn(0, 1, 'tr'), turn(0, 0, 'rb'), turn(1, 0, 'tr'),
      turn(0, 2, 'rb'), turn(2, 0, 'h')]);
  // c3: a top + right corner all the way round the edge (6 turns). One decoy.
  const c3 = puzzle('Horseshoe', ['top', 'right'],
    [turn(0, 1, 'tr'), turn(0, 0, 'rb'), turn(1, 0, 'h'), turn(2, 0, 'bl'), turn(2, 1, 'v'), turn(2, 2, 'tr'), turn(1, 2, 'lt'),
      turn(1, 1, 'bl')]);
  // A left + bottom corner: all the way round the board. One decoy in the middle.
  const switchback = puzzle('Switchback', ['left', 'bottom'],
    [tile(1, 0, 'c3', c3), turn(0, 0, 'lt'), tile(0, 1, 'c1', c1), turn(0, 2, 'tr'), tile(1, 2, 'c2', c2), turn(2, 2, 'rb'), turn(2, 1, 'tr'),
      turn(1, 1, 'bl')]);

  // ---- The top ----
  // A row can't be used (the middle only holds a decoy): the route goes over
  // the top. Spin and Switchback turn half round, Detours a quarter.
  C.LEVELS.push({
    id: 'rotation-2',
    set: 'rotation',
    look: 'flow-juice',
    firstPuzzle: 'a1',
    puzzle: puzzle('Rotation', ['left', 'right'],
      [tile(1, 0, 'spin', spin), turn(0, 0, 'tr'), tile(0, 1, 'detours', detours), turn(0, 2, 'lt'), tile(1, 2, 'switchback', switchback),
        turn(1, 1, 'tr')]),
  });
})(window.Circuit);

// The Colours level (menu button 'Colours', Flow look): tiles that change type.
// A puzzle with two slide points and two swap (or rotate) points can be solved
// either way, and its tile one layer up takes that colour and moves like it.
// Every move can be undone, so going back in to change a tile never gets stuck.
// All grids are 3x3, three layers. In the pictures: - | └ ┌ ┐ ┘ are pieces,
// an "a" after one means amber (swaps), a "g" green (turns), otherwise it slides.
//
//   top     Spectrum          hue-2 jumps round as amber, is re-solved blue, hue-3 turns
//   hue-1   Three Colours     each tile needs one particular colour (a amber, b green, c blue)
//   hue-2   Change of Heart   solved amber first; solving it blue needs d to change colour
//   hue-3   Turn, Then Go     solved green: g is turned while green, then re-solved blue
window.Circuit.LEVELS.push({
  id: 'colour-1',
  set: 'colour',
  look: 'flow-juice',
  firstPuzzle: 'a',
  puzzle: {
    name: 'Spectrum',
    size: 3,
    // Slide points right and bottom. hue-2 (amber) swaps with hue-1, hue-1
    // slides right, hue-2 swaps with hue-3, then with hue-1 again. Now it is at
    // the bottom point: re-solve it blue (a right + bottom corner), and turn
    // hue-3 once. 5 moves and 1 change of colour.
    // There is a second way, also with 1 change: keep hue-2 blue, turn hue-3
    // while green, then re-solve it blue.
    //
    //   row 0:  .  3  .        1 = hue-1, 2 = hue-2, 3 = hue-3
    //   row 1:  .  .  1
    //   row 2:  2  .  ┘
    points: ['right', 'bottom'],
    cells: [
      { at: [2, 2], piece: 'corner-left-top' },
      {
        at: [1, 2],
        id: 'hue-1',
        puzzle: {
          name: 'Three Colours',
          size: 3,
          // Slide points left and top. 4 moves: a (amber) swaps with c, then
          // with b; b (green) turns; c (blue) slides left. A left + top corner.
          //   row 0:  c  .  a
          //   row 1:  b  #  .
          //   row 2:  .  .  .
          points: ['left', 'top'],
          blocked: [[1, 1]],
          cells: [
            {
              at: [0, 2],
              id: 'a',
              puzzle: {
                name: 'Either Way',
                size: 3,
                // Amber points left and top (2 moves), blue points right and bottom (3).
                //   row 0:  .  |a .
                //   row 1:  .  -  .
                //   row 2:  ┘a ┌  .
                points: ['left', 'top', 'right', 'bottom'],
                types: { left: 'swap', top: 'swap' },
                cells: [
                  { at: [2, 0], piece: 'corner-left-top', type: 'swap' },
                  { at: [0, 1], piece: 'straight-v', type: 'swap' },
                  { at: [2, 1], piece: 'corner-right-bottom' },
                  { at: [1, 1], piece: 'straight-h' },
                ],
              },
            },
            {
              at: [1, 0],
              id: 'b',
              puzzle: {
                name: 'Turn or Slide',
                size: 3,
                // Green points top and right (2 moves), blue points bottom and left (3).
                //   row 0:  .  .  |
                //   row 1:  .  └g |g
                //   row 2:  -  |  .
                points: ['top', 'right', 'bottom', 'left'],
                types: { top: 'rotate', right: 'rotate' },
                cells: [
                  { at: [0, 2], piece: 'straight-v' },
                  { at: [2, 1], piece: 'straight-v' },
                  { at: [2, 0], piece: 'straight-h' },
                  { at: [1, 1], piece: 'corner-top-right', type: 'rotate' },
                  { at: [1, 2], piece: 'straight-v', type: 'rotate' },
                ],
              },
            },
            {
              at: [0, 0],
              id: 'c',
              puzzle: {
                name: 'Two Roads',
                size: 3,
                // Blue points left and top (3 moves), amber points right and bottom (2).
                //   row 0:  .  ┘a .
                //   row 1:  .  |  -
                //   row 2:  ┌a .  .
                points: ['left', 'top', 'right', 'bottom'],
                types: { right: 'swap', bottom: 'swap' },
                cells: [
                  { at: [1, 2], piece: 'straight-h' },
                  { at: [1, 1], piece: 'straight-v' },
                  { at: [2, 0], piece: 'corner-right-bottom', type: 'swap' },
                  { at: [0, 1], piece: 'corner-left-top', type: 'swap' },
                ],
              },
            },
          ],
        },
      },
      {
        at: [2, 0],
        id: 'hue-2',
        puzzle: {
          name: 'Change of Heart',
          size: 3,
          // Amber points left and top, blue points right and bottom.
          // Amber, 3 moves: d (blue) slides left, e (amber) swaps with it, d
          // slides left again.
          // Blue, 3 moves and 1 change: d slides down, the amber straight swaps
          // with it, d slides down into the middle, then d is re-solved amber (a
          // right + bottom corner).
          //   row 0:  .  |a .
          //   row 1:  .  d  e
          //   row 2:  .  .  .
          points: ['left', 'top', 'right', 'bottom'],
          types: { left: 'swap', top: 'swap' },
          cells: [
            { at: [0, 1], piece: 'straight-v', type: 'swap' },
            {
              at: [1, 1],
              id: 'd',
              puzzle: {
                name: 'Fork',
                size: 3,
                // Blue points left and top (3 moves), amber points right and bottom (4).
                //   row 0:  .  -a .
                //   row 1:  |a .  ┌
                //   row 2:  .  .  ┘
                points: ['left', 'top', 'right', 'bottom'],
                types: { right: 'swap', bottom: 'swap' },
                cells: [
                  { at: [1, 2], piece: 'corner-right-bottom' },
                  { at: [1, 0], piece: 'straight-v', type: 'swap' },
                  { at: [0, 1], piece: 'straight-h', type: 'swap' },
                  { at: [2, 2], piece: 'corner-left-top' },
                ],
              },
            },
            {
              at: [1, 2],
              id: 'e',
              puzzle: {
                name: 'Crossing',
                size: 3,
                // Amber points left and right (4 moves), blue points top and bottom (3).
                //   row 0:  -  .  |
                //   row 1:  |  .  .
                //   row 2:  -a -  |a
                points: ['left', 'top', 'right', 'bottom'],
                types: { left: 'swap', right: 'swap' },
                cells: [
                  { at: [2, 0], piece: 'straight-h', type: 'swap' },
                  { at: [2, 1], piece: 'straight-h' },
                  { at: [0, 0], piece: 'straight-h' },
                  { at: [2, 2], piece: 'straight-v', type: 'swap' },
                  { at: [1, 0], piece: 'straight-v' },
                  { at: [0, 2], piece: 'straight-v' },
                ],
              },
            },
          ],
        },
      },
      {
        at: [0, 1],
        id: 'hue-3',
        puzzle: {
          name: 'Turn, Then Go',
          size: 3,
          // Green points top and right, blue points bottom and left.
          // Green, 3 moves and 1 change: f (blue) slides right, g (green) turns
          // once, g is re-solved blue (it stays turned: now a top + right
          // corner) and slides up. Blue, 5 slides with f and g both blue.
          //   row 0:  f  .  ┐
          //   row 1:  .  .  .
          //   row 2:  .  ┐  g
          points: ['top', 'right', 'bottom', 'left'],
          types: { top: 'rotate', right: 'rotate' },
          cells: [
            { at: [2, 1], piece: 'corner-bottom-left' },
            { at: [0, 2], piece: 'corner-bottom-left' },
            {
              at: [0, 0],
              id: 'f',
              puzzle: {
                name: 'Spin Choice',
                size: 3,
                // Blue points top and right (2 moves), green points bottom and left (3).
                //   row 0:  .  -g -
                //   row 1:  -g └g .
                //   row 2:  .  -g .
                points: ['top', 'right', 'bottom', 'left'],
                types: { bottom: 'rotate', left: 'rotate' },
                cells: [
                  { at: [1, 0], piece: 'straight-h', type: 'rotate' },
                  { at: [0, 2], piece: 'straight-h' },
                  { at: [2, 1], piece: 'straight-h', type: 'rotate' },
                  { at: [1, 1], piece: 'corner-top-right', type: 'rotate' },
                  { at: [0, 1], piece: 'straight-h', type: 'rotate' },
                ],
              },
            },
            {
              at: [2, 2],
              id: 'g',
              puzzle: {
                name: 'Back Again',
                size: 3,
                // Green points right and bottom (4 moves), blue points left and top (3).
                //   row 0:  .  ┌  ┘
                //   row 1:  ┐g .  .
                //   row 2:  .  -  |
                points: ['left', 'top', 'right', 'bottom'],
                types: { right: 'rotate', bottom: 'rotate' },
                cells: [
                  { at: [1, 0], piece: 'corner-bottom-left', type: 'rotate' },
                  { at: [2, 2], piece: 'straight-v' },
                  { at: [2, 1], piece: 'straight-h' },
                  { at: [0, 2], piece: 'corner-left-top' },
                  { at: [0, 1], piece: 'corner-right-bottom' },
                ],
              },
            },
          ],
        },
      },
    ],
  },
});

// The focus swap prototype (menu button 'Focus'). Four coloured sliding puzzles
// are played side by side. The game opens on purple; solving it fades in the
// other three in the slots below the board (`focus`), and tapping one swaps it
// with the puzzle on screen (C.swapFocus in js/flow.js). Nothing zooms out to
// the top puzzle: it only holds the four tiles and is never shown.
//
// Each coloured puzzle holds small sliding tiles (tap to go in), and linked
// boxes (`box`, see C.makeBox) copy whatever another coloured puzzle is
// connected as, live. A box never moves. All four must be connected at the same
// time. The short way: purple top + right, amber top + right, rose top + right,
// and then green can not be solved. Green needs purple right + bottom and rose
// straight across, so purple, amber and rose each have to be solved a second way.
window.Circuit.LEVELS.push({
  id: 'focus-3',
  set: 'focus',
  look: 'flow-juice',
  firstPuzzle: 'p',
  focus: ['a', 'r', 'g'], // the tiles that appear once firstPuzzle is solved
  puzzle: {
    name: 'Four Colours',
    size: 3,
    points: ['right', 'bottom'],
    cells: [
      { at: [1, 2], piece: 'straight-h' },
      { at: [2, 1], piece: 'straight-v' },
      {
        at: [1, 1],
        id: 'p',
        puzzle: {
          name: 'Purple',
          size: 3,
          // Top + right in 2 moves, right + bottom in 6.
          points: ['top', 'right', 'bottom'],
          types: { top: 'meta', right: 'meta', bottom: 'meta' },
          cells: [
            {
              at: [2, 1],
              id: 'p1',
              puzzle: {
                name: 'Purple 1',
                size: 3,
                points: ['top', 'right'],
                blocked: [[0, 2]],
                cells: [
                  { at: [2, 2], piece: 'straight-h' },
                  { at: [1, 1], piece: 'straight-v' },
                  { at: [2, 1], piece: 'straight-v' },
                  { at: [0, 0], piece: 'corner-top-right' },
                ],
              },
            },
            { at: [2, 2], piece: 'straight-h' },
            {
              at: [0, 2],
              id: 'p2',
              puzzle: {
                name: 'Purple 2',
                size: 3,
                points: ['right', 'bottom'],
                blocked: [[1, 0]],
                cells: [
                  { at: [2, 2], piece: 'straight-v' },
                  { at: [0, 2], piece: 'straight-h' },
                  { at: [0, 0], piece: 'corner-right-bottom' },
                ],
              },
            },
            { at: [0, 1], piece: 'straight-v' },
          ],
        },
      },
      {
        at: [0, 0],
        id: 'a',
        puzzle: {
          name: 'Amber',
          size: 3,
          // Takes the same shape as purple: top + right in 4, right + bottom in 6.
          points: ['top', 'right', 'bottom'],
          types: { top: 'swap', right: 'swap', bottom: 'swap' },
          cells: [
            { at: [1, 1], box: 'p' },
            {
              at: [2, 0],
              id: 'a1',
              puzzle: {
                name: 'Amber 1',
                size: 3,
                points: ['right', 'left'],
                cells: [
                  { at: [0, 2], piece: 'straight-h' },
                  { at: [0, 0], piece: 'straight-h' },
                  { at: [1, 1], piece: 'straight-h' },
                ],
              },
            },
            {
              at: [0, 0],
              id: 'a2',
              puzzle: {
                name: 'Amber 2',
                size: 3,
                points: ['top', 'bottom'],
                cells: [
                  { at: [1, 1], piece: 'straight-v' },
                  { at: [0, 0], piece: 'straight-v' },
                  { at: [1, 0], piece: 'straight-v' },
                ],
              },
            },
          ],
        },
      },
      {
        at: [2, 2],
        id: 'r',
        puzzle: {
          name: 'Rose',
          size: 3,
          // Amber top + right: top + right in 5. Amber right + bottom:
          // straight across in 4.
          points: ['top', 'right', 'left'],
          types: { top: 'rose', right: 'rose', left: 'rose' },
          cells: [
            { at: [1, 2], box: 'a' },
            {
              at: [2, 1],
              id: 'r1',
              puzzle: {
                name: 'Rose 1',
                size: 3,
                points: ['bottom', 'left'],
                cells: [
                  { at: [1, 1], piece: 'straight-v' },
                  { at: [0, 1], piece: 'corner-bottom-left' },
                  { at: [1, 2], piece: 'straight-h' },
                ],
              },
            },
            { at: [0, 0], piece: 'straight-h' },
            {
              at: [1, 0],
              id: 'r2',
              puzzle: {
                name: 'Rose 2',
                size: 3,
                // Two shapes: top + left is no use above, top + right is the one.
                points: ['top', 'right', 'left'],
                cells: [
                  { at: [1, 2], piece: 'corner-bottom-left' },
                  { at: [1, 1], piece: 'straight-h' },
                  { at: [0, 1], piece: 'straight-v' },
                  { at: [2, 1], piece: 'corner-left-top' },
                  { at: [2, 2], piece: 'corner-top-right' },
                ],
              },
            },
            { at: [2, 2], piece: 'corner-left-top' },
          ],
        },
      },
      {
        at: [2, 0],
        id: 'g',
        puzzle: {
          name: 'Green',
          size: 3,
          // Needs rose straight across and purple right + bottom: 6 moves.
          points: ['right', 'bottom', 'left'],
          types: { right: 'rotate', bottom: 'rotate', left: 'rotate' },
          cells: [
            { at: [1, 2], box: 'r' },
            { at: [1, 1], box: 'p' },
            {
              at: [2, 0],
              id: 'g1',
              puzzle: {
                name: 'Green 1',
                size: 3,
                // Has an amber box: only solvable while amber is right + bottom.
                points: ['top', 'left'],
                cells: [
                  { at: [0, 0], box: 'a' },
                  { at: [0, 2], piece: 'corner-left-top' },
                  { at: [0, 1], piece: 'corner-left-top' },
                ],
              },
            },
            {
              at: [0, 1],
              id: 'g2',
              puzzle: {
                name: 'Green 2',
                size: 3,
                points: ['top', 'bottom'],
                cells: [
                  { at: [0, 0], piece: 'straight-v' },
                  { at: [2, 0], piece: 'straight-v' },
                  { at: [0, 2], piece: 'straight-v' },
                ],
              },
            },
          ],
        },
      },
    ],
  },
});
// The Play level (`flow-juice`) grows (2026-12-12): Mini World, its top, becomes a
// tiles-only puzzle with points on all four sides, eight tiles and several ways to
// connect two points. Every tile holds three layers of its own:
//
//   blockade   slide    left + right      (from the 3x3 level; slides)
//   layer-3    slide    left + top        (from the 3x3 level; slides)
//   swap-3     swap     top + bottom      (from the 3x3 level; swaps)
//   two-ways   swap     left + right      (the old two-ways got a third layer, Crossroads)
//   rot-top    rotate   left + right      (a copy of the Rotation level; turns)
//   col-top    slide    right + bottom    (a copy of the Colours level; slides)
//   gyre       rotate   top + right       (new rotation level; turns)
//   prism      slide left + top, or green right + bottom   (new colour level)
//
// Copies get a prefix on every puzzle id (`rot-`, `col-`, `gy-`, `pr-`) because ids
// must be unique in a level. The debug solutions for them are in js/debug.js.
// Nothing here is a plain piece: only tiles slide, swap and turn on the top.
(function (C) {
  const SHAPE = { h: 'straight-h', v: 'straight-v', tr: 'corner-top-right', rb: 'corner-right-bottom', bl: 'corner-bottom-left', lt: 'corner-left-top' };
  const rot = (row, col, shape) => ({ at: [row, col], piece: SHAPE[shape], type: 'rotate' }); // a rotation piece
  const slide = (row, col, shape) => ({ at: [row, col], piece: SHAPE[shape] }); // a sliding piece
  const tile = (row, col, id, puzzle) => ({ at: [row, col], id, puzzle });
  // A 3x3 puzzle with only green points (rotation).
  const green = (name, points, cells, blocked) => ({
    name,
    size: 3,
    points,
    types: Object.fromEntries(points.map((side) => [side, 'rotate'])),
    blocked: blocked || [],
    cells,
  });
  // A 3x3 puzzle with all four points: two slide (blue) and two rotate (green).
  const twoColour = (name, greenPoints, cells) => ({
    name,
    size: 3,
    points: ['left', 'top', 'right', 'bottom'],
    types: Object.fromEntries(greenPoints.map((side) => [side, 'rotate'])),
    cells,
  });

  function prefixed(levelId, prefix) {
    const copy = JSON.parse(JSON.stringify(C.LEVELS.find((l) => l.id === levelId).puzzle));
    (function walk(puzzle) {
      puzzle.cells.forEach((cell) => {
        if (!cell.puzzle) return;
        cell.id = prefix + cell.id;
        walk(cell.puzzle);
      });
    })(copy);
    return copy;
  }

  // ---- Gyre: a rotation tile (all green, three layers, 7 puzzles) ----
  //   gyre   Gyre    top + right    swirl, eddy, one corner piece (turned twice)
  //   swirl  Swirl   top + right    s1 (top + bottom), s2 (left + bottom, turned twice), one piece
  //   eddy   Eddy    left + bottom  e1 (left + top, turned three times), e2 (top + right), one piece
  const e1 = green('Quarter Back', ['left', 'top'],
    [rot(1, 0, 'v'), rot(1, 1, 'rb'), rot(0, 1, 'h'), rot(2, 0, 'tr'), rot(2, 1, 'h')]);
  const e2 = green('Dead End', ['top', 'right'],
    [rot(0, 1, 'lt'), rot(0, 2, 'tr'), rot(1, 2, 'lt'), rot(1, 1, 'v'), rot(2, 2, 'bl')]);
  const s1 = green('Long Haul', ['top', 'bottom'],
    [rot(0, 1, 'bl'), rot(0, 2, 'tr'), rot(1, 2, 'h'), rot(2, 2, 'rb'), rot(2, 1, 'tr')], [[1, 1]]);
  const s2 = green('Underpass', ['left', 'bottom'],
    [rot(1, 0, 'tr'), rot(2, 0, 'bl'), rot(2, 1, 'tr'), rot(1, 1, 'v'), rot(0, 2, 'h')]);
  const eddy = green('Eddy', ['left', 'bottom'],
    [tile(1, 0, 'gy-e1', e1), tile(2, 0, 'gy-e2', e2), rot(2, 1, 'tr'), rot(0, 0, 'h'), rot(1, 1, 'rb'), rot(0, 2, 'lt')]);
  const swirl = green('Swirl', ['top', 'right'],
    [tile(0, 1, 'gy-s1', s1), tile(1, 1, 'gy-s2', s2), rot(1, 2, 'v'), rot(0, 0, 'rb'), rot(0, 2, 'v'), rot(2, 1, 'tr')]);
  const gyre = green('Gyre', ['top', 'right'],
    [tile(0, 1, 'gy-swirl', swirl), tile(0, 2, 'gy-eddy', eddy), rot(1, 2, 'bl'), rot(0, 0, 'rb'), rot(1, 1, 'h'), rot(2, 1, 'tr'), rot(2, 2, 'lt')]);

  // ---- Prism: a colour tile (3 layers, 5 puzzles) ----
  // Blue points are left + top, green points right + bottom (so the tile is a blue left + top
  // corner that slides, or a green right + bottom corner that turns). Both routes cross the
  // middle cell:
  //   pr-q      Corner Pair   a corner: green needs 2 turns, blue 2 slides + 2 turns
  //   pr-b      Bar           a straight: blue (left + right) 2 slides + 1 turn, green (top + bottom) 2 turns
  //   pr-hub1   Corner Hub    pr-q in the middle: green 2 turns, blue 2 slides
  //   pr-hub2   Bar Hub       pr-b in the middle: blue 2 slides, green 2 turns
  //   prism     Prism         pr-hub1 in the middle, pr-hub2 starts below the left edge:
  //                           green 2 turns, blue 2 slides and pr-hub1 re-solved blue
  const prQ = twoColour('Corner Pair', ['right', 'bottom'],
    [rot(1, 1, 'rb'), rot(1, 2, 'v'), rot(2, 1, 'h'), slide(2, 0, 'h'), slide(0, 2, 'v')]);
  const prB = twoColour('Bar', ['top', 'bottom'],
    [rot(1, 1, 'v'), rot(0, 1, 'h'), rot(2, 1, 'h'), slide(0, 0, 'h'), slide(2, 2, 'h')]);
  const prHub1 = twoColour('Corner Hub', ['right', 'bottom'],
    [tile(1, 1, 'pr-q', prQ), rot(1, 2, 'v'), rot(2, 1, 'h'), slide(2, 0, 'h'), slide(0, 2, 'v')]);
  const prHub2 = twoColour('Bar Hub', ['top', 'bottom'],
    [tile(1, 1, 'pr-b', prB), rot(0, 1, 'h'), rot(2, 1, 'h'), slide(0, 0, 'h'), slide(2, 2, 'h')]);
  const prism = twoColour('Prism', ['right', 'bottom'],
    [tile(1, 1, 'pr-hub1', prHub1), tile(2, 0, 'pr-hub2', prHub2), slide(0, 2, 'v'), rot(1, 2, 'v'), rot(2, 1, 'h')]);

  // ---- Crossroads: a third layer for the swap tile two-ways ----
  // The old two-ways (a swap puzzle of three tiles) goes inside as `two-ways-in`. Crossroads
  // only holds swap pieces: put the tile in the middle row with a horizontal on each side
  // (2 swaps). Left + right + top, all amber.
  const old = JSON.parse(JSON.stringify(C.LEVELS.find((l) => l.id === 'flow-juice').puzzle.cells.find((c) => c.id === 'two-ways').puzzle));
  const swapPiece = (row, col, shape) => ({ at: [row, col], piece: SHAPE[shape], type: 'swap' });
  const crossroads = {
    name: 'Crossroads',
    size: 3,
    points: ['left', 'right', 'top'],
    types: { left: 'swap', right: 'swap', top: 'swap' },
    cells: [tile(2, 2, 'two-ways-in', old), swapPiece(1, 0, 'h'), swapPiece(1, 1, 'v'), swapPiece(1, 2, 'lt'), swapPiece(0, 2, 'h')],
  };

  // ---- The top ----
  // LAYOUT: where each tile starts (row, col); the blocked cells.
  const LAYOUT = {
    blocked: [[3, 0], [4, 1]],
    at: {
      blockade: [1, 2], 'layer-3': [2, 0], 'col-top': [2, 1], 'two-ways': [2, 3], 'swap-3': [2, 2],
      'rot-top': [0, 2], gyre: [1, 0], prism: [4, 4],
    },
  };
  const top = C.LEVELS.find((l) => l.id === 'flow-juice').puzzle;
  const have = (id) => top.cells.find((c) => c.id === id);
  const tiles = {
    blockade: have('blockade').puzzle,
    'layer-3': have('layer-3').puzzle,
    'swap-3': have('swap-3').puzzle,
    'two-ways': crossroads,
    'rot-top': prefixed('rotation-2', 'rot-'),
    'col-top': prefixed('colour-1', 'col-'),
    gyre,
    prism,
  };
  top.points = ['left', 'top', 'right', 'bottom'];
  top.blocked = LAYOUT.blocked;
  // Colour locks (replacing the number locks, 2026-12-16): a tile with `unlock` stays locked
  // (shaking when touched) until a solved tile of each listed colour is on the top. The
  // player starts with three tiles open, one of each of the first two colours: blockade and
  // layer-3 (blue) and swap-3 (amber). Then:
  //   two-ways (amber)  needs 1 solved amber tile (swap-3)
  //   rot-top (green)   needs 1 solved blue tile (blockade or layer-3)
  //   gyre (green)      needs 1 solved green tile (rot-top)
  //   col-top, prism    need one blue, one amber and one green tile. The colour tiles
  //                     never count towards a lock themselves (`counts: false`).
  const UNLOCKS = {
    'two-ways': ['swap'],
    'rot-top': ['slide'],
    gyre: ['rotate'],
    'col-top': ['slide', 'swap', 'rotate'],
    prism: ['slide', 'swap', 'rotate'],
  };
  const COLOUR_TILES = ['col-top', 'prism'];
  top.cells = Object.keys(tiles).map((id) => {
    const cell = tile(LAYOUT.at[id][0], LAYOUT.at[id][1], id, tiles[id]);
    if (UNLOCKS[id]) cell.unlock = UNLOCKS[id];
    if (COLOUR_TILES.includes(id)) cell.counts = false;
    return cell;
  });
})(window.Circuit);

// ---------------------------------------------------------------------------
// Six Ways (menu button 'Trophies' on the Prototypes screen, Flow look): a level made for
// the six trophies. Three layers: the top is 5x5 with a blue point on every side and eight
// tiles; each tile is a 5x5 board whose pieces are all tiles too, 7 or 8 3x3 puzzles each
// (67 puzzles in all).
// Every puzzle below the top can be solved into two different tiles (another shape, another
// colour, or both), and all six pairs of points can be connected on the top.
// One-type boards: Junction only slides, Trade Winds only swaps, Whirl only turns, all the
// way down. Colour locks on the top: Junction, Lower Road, Trade Winds and Whirl
// are open (blue, blue, amber, green) and are the only boards that count towards a lock. Each mixed
// board needs the colours it uses: Amber Yard blue + amber, Turntable blue + green, Gearworks
// amber + green, Spectrum all three.
// The comments give the two ways and the moves the stored solution takes (re-solving a tile
// inside is not counted). Layouts were generated with a solver and are checked by
// tests/level-six.test.js.
// ---------------------------------------------------------------------------
(function (C) {
  const SHAPE = { h: 'straight-h', v: 'straight-v', tr: 'corner-top-right', rb: 'corner-right-bottom', bl: 'corner-bottom-left', lt: 'corner-left-top' };
  // A piece: p(row, col, shape) slides; a fourth argument 'a' makes it amber (swaps), 'g' green (turns).
  const p = (row, col, shape, type) => (type
    ? { at: [row, col], piece: SHAPE[shape], type: type === 'a' ? 'swap' : 'rotate' }
    : { at: [row, col], piece: SHAPE[shape] });
  const t = (row, col, id, puzzle) => ({ at: [row, col], id, puzzle });
  // A colour lock (see Mini World's UNLOCKS): the tile opens once a solved tile of each listed
  // colour is on the top. These mixed boards never count towards another tile's lock.
  const needs = (types, tile) => Object.assign(tile, { unlock: types, counts: false });

  // Side Step: blue right + left (4) or blue top + left (6)
  const sideStep = {
    name: 'Side Step',
    size: 3,
    points: ['top', 'right', 'left'],
    cells: [
      p(1, 1, 'h'),
      p(1, 0, 'lt'),
      p(2, 2, 'bl'),
      p(2, 1, 'v'),
      p(0, 1, 'h'),
      p(0, 0, 'h'),
    ],
  };
  // Long Way: blue top + bottom (3) or blue bottom + left (5)
  const longWay = {
    name: 'Long Way',
    size: 3,
    points: ['top', 'bottom', 'left'],
    blocked: [[1, 2]],
    cells: [
      p(0, 2, 'v'),
      p(0, 0, 'bl'),
      p(1, 1, 'v'),
      p(2, 2, 'v'),
      p(2, 1, 'h'),
    ],
  };
  // Under Pass: blue right + bottom (6) or blue bottom + left (5)
  const underPass = {
    name: 'Under Pass',
    size: 3,
    points: ['right', 'bottom', 'left'],
    blocked: [[2, 2]],
    cells: [
      p(1, 0, 'rb'),
      p(1, 2, 'bl'),
      p(0, 1, 'v'),
      p(0, 2, 'h'),
      p(0, 0, 'h'),
    ],
  };
  // Up or Over (copied from Play): blue top + bottom (2) or blue right + left (4)
  const upOrOver = {
    name: 'Up or Over',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    blocked: [[2, 2]],
    cells: [
      p(0, 2, 'v'),
      p(2, 0, 'h'),
      p(1, 2, 'h'),
      p(0, 1, 'h'),
      p(2, 1, 'v'),
      p(1, 1, 'v'),
    ],
  };
  // Hinge: blue right + left (7) or blue top + left (7)
  const hinge = {
    name: 'Hinge',
    size: 3,
    points: ['top', 'right', 'left'],
    cells: [
      p(0, 0, 'bl'),
      p(2, 0, 'h'),
      p(2, 2, 'tr'),
      p(2, 1, 'lt'),
      p(0, 1, 'rb'),
      p(1, 0, 'lt'),
    ],
  };
  // Elbow Room: blue top + right (6) or blue right + left (6)
  const elbowRoom = {
    name: 'Elbow Room',
    size: 3,
    points: ['top', 'right', 'left'],
    cells: [
      p(0, 2, 'tr'),
      p(0, 1, 'h'),
      p(2, 1, 'h'),
      p(1, 2, 'v'),
      p(2, 0, 'v'),
      p(2, 2, 'h'),
    ],
  };
  // Shortcut: blue top + left (6) or blue right + left (7)
  const shortcut = {
    name: 'Shortcut',
    size: 3,
    points: ['top', 'right', 'left'],
    cells: [
      p(0, 0, 'h'),
      p(2, 0, 'h'),
      p(0, 2, 'rb'),
      p(1, 0, 'v'),
      p(1, 1, 'lt'),
      p(0, 1, 'h'),
    ],
  };

  // Junction: blue right + left (7) or blue top + left (9)
  const junction = {
    name: 'Junction',
    size: 5,
    points: ['top', 'right', 'left'],
    blocked: [[0, 0], [0, 3], [0, 4], [1, 3], [2, 1], [3, 0], [3, 1], [3, 4], [4, 0], [4, 4], [4, 2]],
    cells: [
      t(0, 2, 'side-step', sideStep),
      t(2, 2, 'long-way', longWay),
      t(1, 1, 'under-pass', underPass),
      t(2, 3, 'up-or-over', upOrOver),
      t(3, 3, 'hinge', hinge),
      t(3, 2, 'elbow-room', elbowRoom),
      t(2, 0, 'shortcut', shortcut),
    ],
  };

  // Low Road (copied from Play): blue right + left (2) or blue top + left (4)
  const lowRoad = {
    name: 'Low Road',
    size: 3,
    points: ['left', 'right', 'top'],
    cells: [
      p(2, 1, 'h'),
      p(0, 0, 'tr'),
      p(0, 1, 'lt'),
      p(0, 2, 'bl'),
      p(1, 0, 'h'),
      p(2, 2, 'h'),
    ],
  };
  // Cross Check (copied from Play): blue right + left (2) or blue top + bottom (4)
  const crossCheck = {
    name: 'Cross Check',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    cells: [
      p(0, 0, 'v'),
      p(0, 1, 'v'),
      p(2, 2, 'v'),
      p(0, 2, 'h'),
      p(2, 1, 'h'),
      p(1, 0, 'h'),
    ],
  };
  // Either Way (copied from Play): amber top + left (2) or blue right + bottom (3)
  const eitherWay = {
    name: 'Either Way',
    size: 3,
    points: ['left', 'top', 'right', 'bottom'],
    types: { left: 'swap', top: 'swap' },
    cells: [
      p(2, 0, 'lt', 'a'),
      p(0, 1, 'v', 'a'),
      p(2, 1, 'rb'),
      p(1, 1, 'h'),
    ],
  };
  // Second Colour (copied from Play): blue top + left (3) or amber right + bottom (4)
  const secondColour = {
    name: 'Second Colour',
    size: 3,
    points: ['left', 'top', 'right', 'bottom'],
    types: { right: 'swap', bottom: 'swap' },
    cells: [
      p(1, 2, 'rb'),
      p(1, 0, 'v', 'a'),
      p(0, 1, 'h', 'a'),
      p(2, 2, 'lt'),
    ],
  };
  // Stepping Stone: blue top + bottom (6) or blue right + bottom (4)
  const steppingStone = {
    name: 'Stepping Stone',
    size: 3,
    points: ['top', 'right', 'bottom'],
    cells: [
      p(1, 2, 'v'),
      p(0, 0, 'v'),
      p(2, 1, 'rb'),
      p(1, 1, 'h'),
      p(1, 0, 'v'),
      p(0, 2, 'h'),
    ],
  };
  // Plumb Line: blue top + right (4) or amber bottom + left (6)
  const plumbLine = {
    name: 'Plumb Line',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { bottom: 'swap', left: 'swap' },
    blocked: [[1, 1]],
    cells: [
      p(0, 1, 'bl', 'a'),
      p(1, 2, 'tr'),
      p(2, 2, 'bl', 'a'),
      p(2, 0, 'tr'),
    ],
  };
  // Tight Corner: blue bottom + left (6) or blue top + bottom (6)
  const tightCorner = {
    name: 'Tight Corner',
    size: 3,
    points: ['top', 'bottom', 'left'],
    cells: [
      p(0, 0, 'v'),
      p(2, 2, 'bl'),
      p(1, 0, 'v'),
      p(1, 2, 'v'),
      p(0, 1, 'h'),
      p(1, 1, 'bl'),
    ],
  };
  // Back Door: blue top + bottom (6) or green right + left (6)
  const backDoor = {
    name: 'Back Door',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'rotate', left: 'rotate' },
    cells: [
      p(2, 1, 'h', 'g'),
      p(1, 0, 'v', 'g'),
      p(1, 2, 'v'),
      p(2, 2, 'v'),
      p(0, 2, 'h'),
      p(0, 1, 'h'),
    ],
  };

  // Lower Road: blue top + bottom (6) or blue right + bottom (6)
  const lowerRoad = {
    name: 'Lower Road',
    size: 5,
    points: ['top', 'right', 'bottom'],
    blocked: [[4, 4], [1, 4], [0, 4], [1, 3], [3, 2], [4, 1], [3, 1], [0, 1], [4, 0], [0, 0], [2, 0], [0, 3]],
    cells: [
      t(4, 3, 'low-road', lowRoad),
      t(4, 2, 'cross-check', crossCheck),
      t(3, 3, 'either-way', eitherWay),
      t(2, 2, 'second-colour', secondColour),
      t(1, 2, 'stepping-stone', steppingStone),
      t(1, 1, 'plumb-line', plumbLine),
      t(0, 2, 'tight-corner', tightCorner),
      t(2, 1, 'back-door', backDoor),
    ],
  };

  // Amber Bend: amber right + left (5) or amber top + left (6)
  const amberBend = {
    name: 'Amber Bend',
    size: 3,
    points: ['top', 'right', 'left'],
    types: { top: 'swap', right: 'swap', left: 'swap' },
    blocked: [[2, 0]],
    cells: [
      p(0, 2, 'tr', 'a'),
      p(2, 2, 'rb'),
      p(1, 2, 'lt', 'a'),
      p(2, 1, 'h', 'a'),
      p(1, 1, 'bl', 'a'),
      p(0, 0, 'lt', 'a'),
    ],
  };
  // Amber Drop: amber top + bottom (5) or amber right + bottom (6)
  const amberDrop = {
    name: 'Amber Drop',
    size: 3,
    points: ['top', 'right', 'bottom'],
    types: { top: 'swap', right: 'swap', bottom: 'swap' },
    blocked: [[0, 0]],
    cells: [
      p(0, 2, 'tr', 'a'),
      p(1, 0, 'rb'),
      p(1, 2, 'lt'),
      p(2, 0, 'bl', 'a'),
      p(0, 1, 'rb', 'a'),
      p(1, 1, 'v', 'a'),
    ],
  };
  // Two Roads (copied from Play): amber right + bottom (2) or blue top + left (3)
  const twoRoads = {
    name: 'Two Roads',
    size: 3,
    points: ['left', 'top', 'right', 'bottom'],
    types: { right: 'swap', bottom: 'swap' },
    cells: [
      p(1, 2, 'h'),
      p(1, 1, 'v'),
      p(2, 0, 'rb', 'a'),
      p(0, 1, 'lt', 'a'),
    ],
  };
  // Mirror: blue bottom + left (6) or amber top + right (5)
  const mirror = {
    name: 'Mirror',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'swap', right: 'swap' },
    cells: [
      p(2, 1, 'tr'),
      p(1, 1, 'bl', 'a'),
      p(1, 2, 'tr'),
      p(2, 2, 'bl', 'a'),
    ],
  };
  // Downpipe: blue right + left (6) or green top + bottom (5)
  const downpipe = {
    name: 'Downpipe',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'rotate', bottom: 'rotate' },
    cells: [
      p(2, 1, 'h'),
      p(0, 1, 'h'),
      p(1, 1, 'v'),
      p(2, 0, 'h'),
      p(0, 2, 'v'),
      p(2, 2, 'v'),
    ],
  };
  // Ledge: blue top + bottom (5) or amber right + left (5)
  const ledge = {
    name: 'Ledge',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'swap', left: 'swap' },
    cells: [
      p(0, 0, 'h'),
      p(0, 1, 'h'),
      p(0, 2, 'h'),
      p(1, 0, 'v'),
      p(2, 2, 'v'),
      p(1, 1, 'v'),
    ],
  };
  // Gatepost: blue right + bottom (5) or amber top + left (6)
  const gatepost = {
    name: 'Gatepost',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'swap', left: 'swap' },
    blocked: [[2, 0]],
    cells: [
      p(0, 0, 'h', 'a'),
      p(1, 2, 'lt'),
      p(2, 2, 'v'),
      p(0, 2, 'rb', 'a'),
    ],
  };

  // Amber Yard: blue top + left (6) or amber right + bottom (7)
  const amberYard = {
    name: 'Amber Yard',
    size: 5,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'swap', bottom: 'swap' },
    blocked: [[0, 0], [0, 4], [1, 0], [1, 1], [1, 3], [1, 4], [3, 0], [3, 1], [3, 3], [3, 4], [4, 0], [4, 4], [0, 3]],
    cells: [
      t(0, 1, 'amber-bend', amberBend),
      t(4, 1, 'amber-drop', amberDrop),
      t(3, 2, 'two-roads', twoRoads),
      t(2, 1, 'mirror', mirror),
      t(2, 4, 'downpipe', downpipe),
      t(2, 2, 'ledge', ledge),
      t(2, 0, 'gatepost', gatepost),
    ],
  };

  // Trade Places: amber top + bottom (4) or amber bottom + left (3)
  const tradePlaces = {
    name: 'Trade Places',
    size: 3,
    points: ['top', 'bottom', 'left'],
    types: { top: 'swap', bottom: 'swap', left: 'swap' },
    cells: [
      p(0, 1, 'tr', 'a'),
      p(0, 0, 'lt', 'a'),
      p(1, 0, 'v', 'a'),
      p(2, 1, 'v', 'a'),
      p(0, 2, 'bl', 'a'),
      p(1, 1, 'rb', 'a'),
    ],
  };
  // Switchyard: amber top + bottom (2) or amber right + left (3)
  const switchyard = {
    name: 'Switchyard',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'swap', right: 'swap', bottom: 'swap', left: 'swap' },
    cells: [
      p(1, 0, 'v', 'a'),
      p(1, 2, 'v', 'a'),
      p(2, 1, 'h', 'a'),
      p(0, 1, 'h', 'a'),
      p(0, 2, 'h', 'a'),
      p(1, 1, 'v', 'a'),
    ],
  };
  // Cross Trade: amber right + left (2) or amber top + bottom (3)
  const crossTrade = {
    name: 'Cross Trade',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'swap', right: 'swap', bottom: 'swap', left: 'swap' },
    blocked: [[0, 0]],
    cells: [
      p(0, 1, 'h', 'a'),
      p(2, 1, 'h', 'a'),
      p(1, 1, 'h', 'a'),
      p(1, 0, 'v', 'a'),
      p(1, 2, 'v', 'a'),
      p(2, 0, 'v', 'a'),
    ],
  };
  // Low Trade: amber bottom + left (3) or amber right + bottom (2)
  const lowTrade = {
    name: 'Low Trade',
    size: 3,
    points: ['right', 'bottom', 'left'],
    types: { right: 'swap', bottom: 'swap', left: 'swap' },
    cells: [
      p(1, 1, 'h', 'a'),
      p(1, 2, 'lt', 'a'),
      p(2, 2, 'v', 'a'),
      p(2, 1, 'rb', 'a'),
      p(1, 0, 'rb', 'a'),
      p(0, 2, 'bl', 'a'),
    ],
  };
  // Spare Part: amber right + bottom (3) or amber top + bottom (4)
  const sparePart = {
    name: 'Spare Part',
    size: 3,
    points: ['top', 'right', 'bottom'],
    types: { top: 'swap', right: 'swap', bottom: 'swap' },
    cells: [
      p(0, 1, 'v', 'a'),
      p(1, 1, 'lt', 'a'),
      p(2, 0, 'v', 'a'),
      p(0, 2, 'tr', 'a'),
      p(1, 2, 'bl', 'a'),
      p(2, 1, 'rb', 'a'),
    ],
  };
  // Kink: amber top + bottom (4) or amber top + left (3)
  const kink = {
    name: 'Kink',
    size: 3,
    points: ['top', 'bottom', 'left'],
    types: { top: 'swap', bottom: 'swap', left: 'swap' },
    blocked: [[2, 0]],
    cells: [
      p(1, 1, 'lt', 'a'),
      p(2, 1, 'lt', 'a'),
      p(0, 2, 'tr', 'a'),
      p(0, 0, 'bl', 'a'),
      p(1, 0, 'rb', 'a'),
      p(0, 1, 'v', 'a'),
    ],
  };
  // Side Door: amber right + left (4) or amber top + right (4)
  const sideDoor = {
    name: 'Side Door',
    size: 3,
    points: ['top', 'right', 'left'],
    types: { top: 'swap', right: 'swap', left: 'swap' },
    blocked: [[0, 2]],
    cells: [
      p(1, 0, 'bl', 'a'),
      p(1, 2, 'lt', 'a'),
      p(1, 1, 'h', 'a'),
      p(2, 0, 'h', 'a'),
      p(0, 0, 'tr', 'a'),
      p(0, 1, 'rb', 'a'),
    ],
  };

  // Trade Winds: amber top + bottom (2) or amber bottom + left (3)
  const tradeWinds = {
    name: 'Trade Winds',
    size: 5,
    points: ['top', 'bottom', 'left'],
    types: { top: 'swap', bottom: 'swap', left: 'swap' },
    blocked: [[2, 4], [4, 4], [1, 4], [1, 1], [3, 1], [1, 3], [1, 0], [4, 0], [4, 1], [0, 1], [0, 3], [3, 0]],
    cells: [
      t(2, 1, 'trade-places', tradePlaces),
      t(0, 2, 'switchyard', switchyard),
      t(3, 2, 'cross-trade', crossTrade),
      t(1, 2, 'low-trade', lowTrade),
      t(2, 0, 'spare-part', sparePart),
      t(2, 2, 'kink', kink),
      t(4, 2, 'side-door', sideDoor),
    ],
  };

  // Spin Bend: green right + left (5) or green top + left (5)
  const spinBend = {
    name: 'Spin Bend',
    size: 3,
    points: ['top', 'right', 'left'],
    types: { top: 'rotate', right: 'rotate', left: 'rotate' },
    cells: [
      p(1, 2, 'lt'),
      p(2, 0, 'v'),
      p(1, 0, 'v', 'g'),
      p(2, 2, 'h'),
      p(0, 0, 'h'),
    ],
  };
  // Weathervane: blue top + bottom (6) or green right + left (5)
  const weathervane = {
    name: 'Weathervane',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'rotate', left: 'rotate' },
    cells: [
      p(1, 1, 'h', 'g'),
      p(2, 2, 'v'),
      p(2, 1, 'h'),
      p(1, 0, 'v'),
      p(0, 1, 'h'),
    ],
  };
  // Quick Spin (copied from Play): green top + bottom (1) or green top + right (5)
  const quickSpin = {
    name: 'Quick Spin',
    size: 3,
    points: ['top', 'right', 'bottom'],
    types: { top: 'rotate', right: 'rotate', bottom: 'rotate' },
    blocked: [[1, 1]],
    cells: [
      p(0, 1, 'lt', 'g'),
      p(0, 0, 'rb', 'g'),
      p(1, 0, 'h', 'g'),
      p(2, 0, 'tr', 'g'),
      p(2, 1, 'bl', 'g'),
      p(0, 2, 'tr', 'g'),
      p(1, 2, 'bl', 'g'),
    ],
  };
  // Turn or Slide (copied from Play): green top + right (2) or blue bottom + left (3)
  const turnOrSlide = {
    name: 'Turn or Slide',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'rotate', right: 'rotate' },
    cells: [
      p(0, 2, 'v'),
      p(2, 1, 'v'),
      p(2, 0, 'h'),
      p(1, 1, 'tr', 'g'),
      p(1, 2, 'v', 'g'),
    ],
  };
  // Flip Side: amber right + left (5) or amber top + left (3)
  const flipSide = {
    name: 'Flip Side',
    size: 3,
    points: ['top', 'right', 'left'],
    types: { top: 'swap', right: 'swap', left: 'swap' },
    cells: [
      p(0, 0, 'v'),
      p(2, 2, 'h', 'a'),
      p(0, 2, 'h', 'a'),
      p(2, 1, 'h', 'a'),
      p(1, 1, 'lt'),
    ],
  };
  // Carousel: green right + bottom (4) or blue top + left (6)
  const carousel = {
    name: 'Carousel',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'rotate', bottom: 'rotate' },
    cells: [
      p(2, 1, 'h', 'g'),
      p(0, 2, 'rb'),
      p(2, 2, 'h'),
      p(0, 1, 'lt', 'g'),
      p(1, 0, 'lt'),
    ],
  };
  // Cog: blue top + left (4) or blue top + bottom (4)
  const cog = {
    name: 'Cog',
    size: 3,
    points: ['top', 'bottom', 'left'],
    blocked: [[2, 2], [0, 2]],
    cells: [
      p(0, 1, 'v'),
      p(1, 2, 'lt'),
      p(0, 0, 'v'),
      p(1, 1, 'v'),
      p(2, 1, 'h'),
    ],
  };
  // Weighbridge: green right + left (6) or blue top + bottom (4)
  const weighbridge = {
    name: 'Weighbridge',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'rotate', left: 'rotate' },
    cells: [
      p(1, 2, 'v'),
      p(0, 0, 'h'),
      p(0, 2, 'v'),
      p(2, 1, 'h'),
      p(1, 1, 'v', 'g'),
    ],
  };

  // Turntable: green right + left (7) or blue top + bottom (10)
  const turntable = {
    name: 'Turntable',
    size: 5,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'rotate', left: 'rotate' },
    blocked: [[0, 4], [0, 3], [0, 1], [0, 0], [1, 4], [1, 0], [3, 4], [3, 0], [4, 4], [4, 3], [4, 1], [4, 0], [1, 1]],
    cells: [
      t(2, 3, 'spin-bend', spinBend),
      t(2, 0, 'weathervane', weathervane),
      t(0, 2, 'quick-spin', quickSpin),
      t(2, 4, 'turn-or-slide', turnOrSlide),
      t(1, 3, 'flip-side', flipSide),
      t(1, 2, 'carousel', carousel),
      t(2, 2, 'cog', cog),
      t(4, 2, 'weighbridge', weighbridge),
    ],
  };

  // Spin Drop: green top + bottom (7) or green bottom + left (6)
  const spinDrop = {
    name: 'Spin Drop',
    size: 3,
    points: ['top', 'bottom', 'left'],
    types: { top: 'rotate', bottom: 'rotate', left: 'rotate' },
    cells: [
      p(2, 1, 'tr', 'g'),
      p(2, 0, 'rb', 'g'),
      p(0, 1, 'h', 'g'),
      p(1, 0, 'rb', 'g'),
      p(1, 1, 'bl', 'g'),
    ],
  };
  // Spin Corner: green top + right (6) or green right + bottom (5)
  const spinCorner = {
    name: 'Spin Corner',
    size: 3,
    points: ['top', 'right', 'bottom'],
    types: { top: 'rotate', right: 'rotate', bottom: 'rotate' },
    blocked: [[1, 1], [2, 0]],
    cells: [
      p(0, 1, 'rb', 'g'),
      p(2, 2, 'tr', 'g'),
      p(1, 2, 'rb', 'g'),
      p(2, 1, 'lt', 'g'),
      p(0, 2, 'bl', 'g'),
    ],
  };
  // Spin Cross: green right + left (2) or green top + bottom (3)
  const spinCross = {
    name: 'Spin Cross',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'rotate', right: 'rotate', bottom: 'rotate', left: 'rotate' },
    cells: [
      p(1, 1, 'h', 'g'),
      p(2, 1, 'h', 'g'),
      p(0, 0, 'h', 'g'),
      p(1, 0, 'v', 'g'),
      p(0, 1, 'h', 'g'),
      p(1, 2, 'v', 'g'),
    ],
  };
  // Long Spin (copied from Play): green top + left (3) or green top + bottom (9)
  const longSpin = {
    name: 'Long Spin',
    size: 3,
    points: ['top', 'bottom', 'left'],
    types: { top: 'rotate', bottom: 'rotate', left: 'rotate' },
    blocked: [[1, 1]],
    cells: [
      p(0, 1, 'lt', 'g'),
      p(0, 0, 'rb', 'g'),
      p(1, 0, 'tr', 'g'),
      p(0, 2, 'tr', 'g'),
      p(1, 2, 'h', 'g'),
      p(2, 2, 'rb', 'g'),
      p(2, 1, 'bl', 'g'),
    ],
  };
  // Lever: green right + left (5) or green top + left (6)
  const lever = {
    name: 'Lever',
    size: 3,
    points: ['top', 'right', 'left'],
    types: { top: 'rotate', right: 'rotate', left: 'rotate' },
    cells: [
      p(0, 0, 'lt', 'g'),
      p(1, 2, 'h', 'g'),
      p(0, 1, 'rb', 'g'),
      p(1, 0, 'rb', 'g'),
      p(1, 1, 'tr', 'g'),
    ],
  };
  // Spindle: green top + bottom (3) or green right + left (2)
  const spindle = {
    name: 'Spindle',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'rotate', right: 'rotate', bottom: 'rotate', left: 'rotate' },
    cells: [
      p(1, 0, 'v', 'g'),
      p(1, 1, 'h', 'g'),
      p(1, 2, 'v', 'g'),
      p(0, 2, 'h', 'g'),
      p(2, 1, 'h', 'g'),
      p(0, 1, 'h', 'g'),
    ],
  };
  // Windlass: green right + left (6) or green top + left (4)
  const windlass = {
    name: 'Windlass',
    size: 3,
    points: ['top', 'right', 'left'],
    types: { top: 'rotate', right: 'rotate', left: 'rotate' },
    cells: [
      p(0, 0, 'tr', 'g'),
      p(0, 1, 'rb', 'g'),
      p(1, 2, 'v', 'g'),
      p(1, 0, 'bl', 'g'),
      p(1, 1, 'bl', 'g'),
    ],
  };

  // Whirl: green bottom + left (3) or green top + left (6)
  const whirl = {
    name: 'Whirl',
    size: 5,
    points: ['top', 'bottom', 'left'],
    types: { bottom: 'rotate', left: 'rotate', top: 'rotate' },
    blocked: [[0, 4], [1, 4], [3, 4], [4, 4], [0, 3], [4, 3], [0, 1], [4, 1], [0, 0], [1, 0], [3, 0], [4, 0]],
    cells: [
      t(4, 2, 'spin-drop', spinDrop),
      t(2, 2, 'spin-corner', spinCorner),
      t(3, 2, 'spin-cross', spinCross),
      t(2, 1, 'long-spin', longSpin),
      t(0, 2, 'lever', lever),
      t(2, 0, 'spindle', spindle),
      t(1, 2, 'windlass', windlass),
    ],
  };

  // Gearbox: amber right + left (3) or green top + bottom (2)
  const gearbox = {
    name: 'Gearbox',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'rotate', right: 'swap', bottom: 'rotate', left: 'swap' },
    cells: [
      p(1, 0, 'v', 'a'),
      p(1, 2, 'v', 'a'),
      p(1, 1, 'h', 'a'),
      p(0, 1, 'h', 'a'),
      p(2, 1, 'v', 'g'),
    ],
  };
  // Pivot: amber top + left (5) or green right + bottom (5)
  const pivot = {
    name: 'Pivot',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'swap', right: 'rotate', bottom: 'rotate', left: 'swap' },
    blocked: [[0, 0], [0, 2]],
    cells: [
      p(1, 0, 'tr', 'g'),
      p(1, 1, 'h', 'g'),
      p(0, 1, 'tr', 'g'),
      p(1, 2, 'lt', 'g'),
      p(2, 1, 'h', 'a'),
    ],
  };
  // Crossroad (copied from Play): blue top + bottom (3) or amber right + left (4)
  const crossroad = {
    name: 'Crossroad',
    size: 3,
    points: ['left', 'top', 'right', 'bottom'],
    types: { left: 'swap', right: 'swap' },
    cells: [
      p(2, 0, 'h', 'a'),
      p(2, 1, 'h'),
      p(0, 0, 'h'),
      p(2, 2, 'v', 'a'),
      p(1, 0, 'v'),
      p(0, 2, 'v'),
    ],
  };
  // Bar (copied from Play): green top + bottom (2) or blue right + left (3)
  const bar = {
    name: 'Bar',
    size: 3,
    points: ['left', 'top', 'right', 'bottom'],
    types: { top: 'rotate', bottom: 'rotate' },
    cells: [
      p(1, 1, 'v', 'g'),
      p(0, 1, 'h', 'g'),
      p(2, 1, 'h', 'g'),
      p(0, 0, 'h'),
      p(2, 2, 'h'),
    ],
  };
  // Crank: blue top + bottom (3) or amber right + left (4)
  const crank = {
    name: 'Crank',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'swap', left: 'swap' },
    cells: [
      p(0, 1, 'h'),
      p(0, 2, 'v'),
      p(1, 1, 'h', 'a'),
      p(2, 1, 'h', 'a'),
      p(2, 2, 'v'),
      p(2, 0, 'v', 'a'),
    ],
  };
  // Loose End: green top + bottom (4) or green right + bottom (6)
  const looseEnd = {
    name: 'Loose End',
    size: 3,
    points: ['top', 'right', 'bottom'],
    types: { top: 'rotate', right: 'rotate', bottom: 'rotate' },
    cells: [
      p(2, 2, 'rb', 'g'),
      p(1, 0, 'tr'),
      p(2, 1, 'tr', 'g'),
      p(0, 1, 'v', 'g'),
      p(1, 2, 'bl', 'g'),
    ],
  };
  // Half Turn: green top + bottom (4) or blue right + left (6)
  const halfTurn = {
    name: 'Half Turn',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'rotate', bottom: 'rotate' },
    cells: [
      p(2, 0, 'h'),
      p(0, 0, 'h'),
      p(1, 1, 'v', 'g'),
      p(1, 0, 'v'),
      p(0, 1, 'v', 'g'),
    ],
  };

  // Gearworks: amber right + left (8) or green top + bottom (7)
  const gearworks = {
    name: 'Gearworks',
    size: 5,
    points: ['top', 'right', 'bottom', 'left'],
    types: { right: 'swap', left: 'swap', top: 'rotate', bottom: 'rotate' },
    blocked: [[0, 0], [0, 4], [1, 0], [1, 1], [1, 3], [1, 4], [3, 0], [3, 1], [3, 3], [3, 4], [4, 0], [4, 4]],
    cells: [
      t(0, 2, 'gearbox', gearbox),
      t(2, 0, 'pivot', pivot),
      t(1, 2, 'crossroad', crossroad),
      t(2, 3, 'bar', bar),
      t(0, 1, 'crank', crank),
      t(4, 3, 'loose-end', looseEnd),
      t(2, 4, 'half-turn', halfTurn),
    ],
  };

  // Still Water: blue right + left (5) or amber top + bottom (4)
  const stillWater = {
    name: 'Still Water',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'swap', bottom: 'swap' },
    cells: [
      p(0, 0, 'v'),
      p(0, 2, 'h', 'a'),
      p(0, 1, 'h', 'a'),
      p(1, 2, 'v', 'a'),
      p(2, 0, 'v'),
      p(2, 1, 'h', 'a'),
    ],
  };
  // Bend Both (copied from Play): blue top + right (2) or green bottom + left (3)
  const bendBoth = {
    name: 'Bend Both',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { bottom: 'rotate', left: 'rotate' },
    cells: [
      p(1, 0, 'h', 'g'),
      p(0, 2, 'h'),
      p(2, 1, 'h', 'g'),
      p(1, 1, 'tr', 'g'),
      p(0, 1, 'h', 'g'),
    ],
  };
  // Far Corner (copied from Play): blue top + left (3) or green right + bottom (4)
  const farCorner = {
    name: 'Far Corner',
    size: 3,
    points: ['left', 'top', 'right', 'bottom'],
    types: { right: 'rotate', bottom: 'rotate' },
    cells: [
      p(1, 0, 'bl', 'g'),
      p(2, 2, 'v'),
      p(2, 1, 'h'),
      p(0, 2, 'lt'),
      p(0, 1, 'rb'),
    ],
  };
  // Corner Pair (copied from Play): green right + bottom (2) or blue top + left (4)
  const cornerPair = {
    name: 'Corner Pair',
    size: 3,
    points: ['left', 'top', 'right', 'bottom'],
    types: { right: 'rotate', bottom: 'rotate' },
    cells: [
      p(1, 1, 'rb', 'g'),
      p(1, 2, 'v', 'g'),
      p(2, 1, 'h', 'g'),
      p(2, 0, 'h'),
      p(0, 2, 'v'),
    ],
  };
  // Keystone: blue top + bottom (6) or blue top + left (6)
  const keystone = {
    name: 'Keystone',
    size: 3,
    points: ['top', 'bottom', 'left'],
    cells: [
      p(2, 0, 'rb'),
      p(0, 0, 'lt'),
      p(2, 1, 'lt'),
      p(1, 2, 'bl'),
      p(1, 0, 'tr'),
      p(2, 2, 'v'),
    ],
  };
  // Lantern: blue right + left (4) or amber top + bottom (5)
  const lantern = {
    name: 'Lantern',
    size: 3,
    points: ['top', 'right', 'bottom', 'left'],
    types: { top: 'swap', bottom: 'swap' },
    cells: [
      p(2, 0, 'v', 'a'),
      p(0, 0, 'v', 'a'),
      p(1, 2, 'h'),
      p(1, 0, 'v'),
      p(0, 2, 'h', 'a'),
      p(2, 2, 'h', 'a'),
    ],
  };
  // Tailpiece: amber right + left (3) or amber top + left (5)
  const tailpiece = {
    name: 'Tailpiece',
    size: 3,
    points: ['top', 'right', 'left'],
    types: { top: 'swap', right: 'swap', left: 'swap' },
    blocked: [[2, 2]],
    cells: [
      p(0, 1, 'h', 'a'),
      p(2, 1, 'v', 'a'),
      p(0, 0, 'h'),
      p(1, 2, 'h', 'a'),
      p(0, 2, 'lt', 'a'),
    ],
  };

  // Spectrum: blue top + right (10) or amber bottom + left (9)
  const spectrum = {
    name: 'Spectrum',
    size: 5,
    points: ['top', 'right', 'bottom', 'left'],
    types: { bottom: 'swap', left: 'swap' },
    blocked: [[0, 0], [1, 0], [3, 0], [4, 0], [0, 1], [4, 1], [0, 3], [4, 3], [0, 4], [1, 4], [3, 4], [4, 4]],
    cells: [
      t(0, 2, 'still-water', stillWater),
      t(1, 2, 'bend-both', bendBoth),
      t(4, 2, 'far-corner', farCorner),
      t(2, 2, 'corner-pair', cornerPair),
      t(2, 1, 'keystone', keystone),
      t(3, 3, 'lantern', lantern),
      t(3, 1, 'tailpiece', tailpiece),
    ],
  };

  C.LEVELS.push({
    id: 'six-ways',
    set: 'six',
    look: 'flow-juice',
    firstPuzzle: 'up-or-over',
    puzzle: {
      name: 'Six Ways',
      size: 5,
      points: ['top', 'right', 'bottom', 'left'],
      blocked: [[0, 0], [0, 1], [0, 4], [1, 0], [2, 2], [3, 4], [4, 0], [4, 3], [4, 4]],
      cells: [
        t(3, 3, 'junction', junction),
        t(3, 2, 'lower-road', lowerRoad),
        needs(['slide', 'swap'], t(2, 3, 'amber-yard', amberYard)),
        t(1, 1, 'trade-winds', tradeWinds),
        needs(['slide', 'rotate'], t(2, 0, 'turntable', turntable)),
        t(1, 3, 'whirl', whirl),
        needs(['rotate', 'swap'], t(3, 1, 'gearworks', gearworks)),
        needs(['slide', 'swap', 'rotate'], t(1, 2, 'spectrum', spectrum)),
      ],
    },
  });
})(window.Circuit);
