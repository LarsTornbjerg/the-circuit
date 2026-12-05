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
  // introduces the swap piece (amber).
  //
  //   layer 4  Mini World    5x5  slide tile `layer-3` + one swap piece
  //   layer 3  Mini Level 1  3x3  the overviews `mini-1`, `mini-2`, `mini-3`
  //   layer 2  overviews     3x3  `mini-1` (a-c), `mini-2` (d-f), `mini-3` (g, h)
  //   layer 1  sub-puzzles   3x3  a to h, straights and corners only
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
      // Layer 4, the top: the first 5x5 grid and the first swap piece.
      // Points left and top. The tile `layer-3` is a left + top corner once
      // solved. The path: row 2 left to the tile, then up the column:
      //
      //        0  1  2  3  4
      //   0    .  #  V  #  .        V = a vertical (slides)
      //   1    .  #  D  #  .        D = a decoy corner, boxed in by walls
      //   2    S  .  T  .  .        S, A = horizontals, T = layer-3
      //   3    .  A  .  c  .        W = the swap vertical (amber), c = a spare corner
      //   4    .  .  W  .  .
      //
      // The column above the tile is a corridor: D sits in it and the tile
      // below keeps it shut, so D can't just slide out of the way. W never
      // slides, but a swap reaches anywhere: swap W with D. The solution
      // (2 moves after layer 3 is solved): A up, then W swaps with D.
      // Layer 4 only joins two slide points, so connecting it does nothing yet.
      points: ['left', 'top'],
      blocked: [[0, 1], [0, 3], [1, 1], [1, 3]],
      cells: [
        { at: [2, 0], piece: 'straight-h' },
        { at: [3, 1], piece: 'straight-h' },
        { at: [0, 2], piece: 'straight-v' },
        { at: [1, 2], piece: 'corner-right-bottom' },
        { at: [4, 2], piece: 'straight-v', type: 'swap' },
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
                  name: 'Two Ways',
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
    // A small level to try rotation (the menu's Rotation button, milestone 17).
    // Two layers, every grid 3x3. Every sub-puzzle has rotate (green) points,
    // so every tile here is a rotation tile once solved: tap it to turn it,
    // scroll up over it or long-press it to go inside.
    id: 'rotation-1',
    set: 'rotation',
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
