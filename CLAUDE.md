# The Circuit

A minimalist, circuit-themed sliding-tile puzzle for desktop and touch browsers. Solved puzzles become tiles in a bigger puzzle that follows the exact same rules.

- Game Design Document (source of truth for rules and scope): https://claude.ai/artifact/Ufj5AkxnVtvih4r4LBLUiS
- Milestone Plan (milestone checklist, progress line, notes): https://claude.ai/artifact/DfeuMGhJy9LseWTKb119nY. When a milestone is done, tick it and update the one-sentence Progress line at the top (the visual progress bar was removed 2026-12-02).

## Tech rules

- Plain HTML, CSS and JavaScript drawn with SVG. No framework, no build step.
- Classic `<script>` tags sharing the `window.Circuit` namespace (not ES modules), so the game runs by opening `index.html` directly from disk.
- Level data lives in `js/levels.js` as JS objects in the design doc's level format (not fetched JSON, which is blocked on `file://`).
- Pointer events only, so mouse and touch share one code path.
- Keep game logic (`js/puzzle.js`) free of drawing code. The same logic must run every layer.
- The owner is learning: keep code simple and commented.
- Version 1 levels use only straight and corner pieces. Don't use T-junctions (`t-no-*`) or crosses (`cross`) in any level; they stay in `js/pieces.js` and the tests for later, and are listed under "After version 1" in the Milestone Plan.

## Files

- `js/pieces.js` - piece shapes and their openings
- `js/puzzle.js` - puzzle model and move rules (sliding and swapping)
- `js/levels.js` - level data (`C.LEVELS`, an array of levels in the design doc's nested format; each level names its menu `set`, `'5x5'` or `'3x3'`)
- `js/loader.js` - level loader: `C.loadLevel(level)` returns `{ id, root, puzzles, tileOf, parentOf, layers, layerOf, first }` and throws a clear error on bad data
- `js/camera.js` - zoom camera math (no drawing): `C.cameraAt`, `C.ease`, `C.fitInto`
- `js/flow.js` - game flow rules (no drawing): `C.shouldAutoReturn`, `C.canExit`, `C.shownLayers`, `C.showIndicator`, `C.wheelZoom`, and the menu's `C.menuItems`, `C.canOpenMenu`
- `js/render.js` - SVG drawing; each puzzle draws into its own layer group, and the camera is the viewBox. Also the layer indicator (`C.drawLayers`)
- `js/input.js` - mouse and touch input (drag to move; tap or wheel up to enter a tile; Esc, wheel down or pinch to zoom out)
- `js/main.js` - level sets (`game.play(set)`, each set resumes where it was left), layer switching (`game.enter` / `game.exit`, the `zoom()` animation, auto-return), the puzzle name (`#title`) and the layer indicator (`#layers`)
- `js/menu.js` - the main menu (`#menu`) and the top-left menu icon (`#to-menu`) that goes back to it; shows or hides `#game`
- `js/debug.js` - DEBUG ONLY: press C to complete the puzzle on screen (and every tile inside it) from stored solutions in `C.DEBUG_SOLUTIONS`. Update a puzzle's solution there whenever its level data changes. `DEBUG_KEYS` is only true on localhost or `file://`, so the key is off by itself on the online version (GitHub Pages)
- `tests/debug.test.js` - checks every stored debug solution still completes its puzzle (`node tests/debug.test.js`); run after changing `js/levels.js`, `js/debug.js` or `js/puzzle.js`
- `dev-server.js` - tiny Node server for previews (`node dev-server.js`, port 5173)
- `tests/connections.test.js` - solver tests (`node tests/connections.test.js`); run after changing `js/puzzle.js`
- `tests/loader.test.js` - loader tests (`node tests/loader.test.js`); run after changing `js/levels.js`, `js/loader.js` or `js/puzzle.js`
- `tests/flow.test.js` - auto-return, exit, layer indicator and scroll-wheel rules (`node tests/flow.test.js`); run after changing `js/flow.js` or `js/puzzle.js`
- `tests/camera.test.js` - zoom math (`node tests/camera.test.js`); run after changing `js/camera.js`
- `tests/overview.test.js` - tile wiring, tile states and connections through tiles (`node tests/overview.test.js`); run after changing `js/puzzle.js`, `js/loader.js` or `js/levels.js`
- `tests/swap.test.js` - swap rules and the swap overview placeholders (`node tests/swap.test.js`); run after changing `js/puzzle.js` or `js/levels.js`
- `tests/types.test.js` - typed connectors: point and piece types in the level data, same-type connections, a tile's live type (`node tests/types.test.js`); run after changing `js/puzzle.js`
- `tests/rotate.test.js` - rotation rules: turned shapes, rotation pieces and tiles, turning a whole puzzle (nested ones too, 3x3 too), and turns in the search (`node tests/rotate.test.js`); run after changing `js/puzzle.js` or `tests/search.js`
- `tests/level-rotation.test.js` - the Rotation level `rotation-1` (menu button Rotation): every grid 3x3, fewest moves and turns per puzzle, and that the overview needs its tiles turned (`node tests/level-rotation.test.js`); run after changing `js/levels.js` or `js/puzzle.js`
- `tests/check.js` - the shared `check()` / `finish()` helper every test file uses
- `tests/level.test.js` - level 1's design: fewest moves per puzzle, the twist tiles (`h`, `m`, `q`) and that layer 3 needs a swap with `overview-1` (`node tests/level.test.js`, about 50 s); run after changing `js/levels.js` or `js/puzzle.js`
- `tests/search.js` - shared search used by the helper and `level.test.js`: `search()` finds the fewest slides and swaps to each shape; `couldEverConnect()` checks whether some pieces could ever connect a puzzle, ignoring how they move
- `tests/solve-level.js` - level design helper, not a test: `node tests/solve-level.js a 6` prints the fewest moves (slides and swaps) to each tile shape of puzzle `a` (up to 6 moves) and one way to get there, written like a debug solution. Works on overviews and `top` too (their tiles are first completed with their debug solutions). For another level, prefix its id: `node tests/solve-level.js mini-1:e 6`
- `tests/level-mini.test.js` - the 3x3 level `mini-1`'s design: every grid 3x3, fewest moves per puzzle, the twist tiles (`a`, `f`, `i`, `l`) and that layer 3 needs a swap with `mini-1` (`node tests/level-mini.test.js`, about a second); run after changing `js/levels.js` or `js/puzzle.js`

## Progress

- Milestone 1 (one puzzle: grid, pieces, blocked cells, one-step moves) is done.
- Milestone 2 (live connection solver; valid networks and their points light up) is done. `C.getConnections(puzzle)` returns `valid` networks, `joinedPoints` (decides the tile shape one layer up) and `solved`.
- Milestone 3 (level file) is done. Levels use the nested format: a cell holds a `piece` or a `puzzle` (a tile with an `id`). The game opens on the level's `firstPuzzle`.
- Milestone 4 (overview layer) is done. `C.wiringOf(piece)` gives a piece's wire groups (a tile has one group per valid inner network, so two separate paths stay two corners). `C.tileState(tile)` is `unvisited` / `unpowered` / `powered`; only powered tiles move. `loadLevel` also returns `tileOf` and `parentOf`. Layer switching is instant for now (tap a tile to enter, Esc or wheel down to go up). Tiles `b` and `c` in `levels.js` are placeholders.
- Milestone 5 (zoom and flow) is done. Each puzzle draws into its own layer group, and the `zoom()` function in `js/main.js` animates the viewBox between a whole puzzle and a tile's cell, cross-fading the two layers (0.65 s). Auto-return (`C.shouldAutoReturn`) pauses 0.5 s, then zooms out. Before the first solve the player can't zoom out (`game.revealed`); the reveal is a 0.9 s pause, then a 1.6 s zoom. Zoom out with Esc, wheel down, a two-finger pinch or a trackpad pinch. Input is ignored while `game.busy`. Progress isn't saved yet, so a reload replays the reveal.
- Milestone 6 (miniature tiles) is done. It replaced broken links, which moved to "After version 1" in the Milestone Plan. In `js/render.js`, `drawMini` and `drawMiniWires` draw a visited tile's simplified live miniature: faint wires and blocked cells, with the lit connection in cyan. `drawStubs` draws each active point as a short stub outside the miniature, cyan when the tile opens there. The full tile wire shape (`drawWire`) was removed. Unvisited tiles keep the "?".
- Tweaks after milestone 6: zooming in takes 0.5 s (`ZOOM_IN_MS`), zooming out 0.65 s. Wheel up over a tile enters it; after a zoom only same-direction scrolling is ignored for 0.6 s (`C.wheelZoom`; replaced in milestone 8, see below). Tap-to-select moving was removed: dragging is the only way to move. Puzzle `a` was redesigned (points left, right, bottom; left + right in 3 moves, left + bottom in 5; no T possible).
- Milestone 7 (design the level) is done. The overview has 7 tiles (`a`-`g` in path order, tiles only) and a blocked cell right of `a`, so `a` must be re-solved as a left + bottom corner; sub-puzzles get harder slowly (3, 3, 4, 4, 5, 5, 6 moves). The layout is explained in a comment at the top of `js/levels.js`. While the overview is connected (`C.isWin`), a temporary "YOU WIN" text (`#win` in `index.html`) shows above it; clicks pass through and the game keeps running. Play-testing with friends is dropped for now. A designed win screen and more levels come later.
- The plan grew to 13 milestones (decided 2026-11-27), then 12 when designing the swap overview and layer 3 became one milestone (11): a third layer with swap tiles comes before sharing. Layer 3 is a 5x5 grid whose tiles are whole overviews: the first overview (regular) and one swap overview. Everything to do with swapping is amber (swap tile outline, swap piece mark, swap line). Swapping never changes how a tile moves. Swap tiles never slide, and swap places with any other tile (not blocked or empty cells) by dragging a line to it; both tiles must be powered. Inside the swap overview every tile is a swap tile, and pieces in its sub-puzzles swap freely. Connecting the first overview replaces "YOU WIN" with a reveal zoom-out to layer 3; a connected overview auto-returns to layer 3; entering a tile always goes one layer down (changed in milestone 10: before, an unvisited overview landed on its first sub-puzzle); connecting layer 3 does nothing yet. Code must handle any number of layers.
- Milestone 8 (three layers) is done. The level's top `puzzle` is now layer 3 (a placeholder: two plain straights, `overview-1`, a straight to slide down, `overview-2`). `overview-1` is the old overview (`a`-`g`); `overview-2` is a placeholder swap overview with easy sub-puzzles `h` (1 move) and `i` (2 moves) that plays like a normal overview until milestone 9. Layers are numbered from the bottom (sub-puzzles 1, overviews 2, top 3: `layerOf`). Nothing in the code assumes three layers (a four-layer level is tested).
  - Level format: every puzzle has a `name` (placeholders for now); puzzles no longer have `first` (removed in milestone 10). The starting puzzle and every tile above it start visited.
  - Reveals: `main.js` keeps a `seen` set instead of `game.revealed`; the player can only zoom out to a puzzle already seen (`C.canExit`), and the first zoom out to a puzzle uses the reveal timing. "YOU WIN", `#win` and `C.isWin` are gone; connecting layer 3 does nothing yet.
  - Auto-return is checked after every move and whenever a puzzle comes back on screen (`checkReturn` with `joinedOf`), so a sub-puzzle solve that also connects its overview chains on out to layer 3.
  - (Changed in milestone 10) Entering any tile goes exactly one layer down, so entering the unvisited swap overview from layer 3 shows the swap overview itself (its tiles still "?"), with no separate reveal.
  - Overview tiles in layer 3 draw a miniature inside a miniature (`drawMiniContent`, `MINI_DEPTH = 2` in `js/render.js`).
  - The puzzle name sits above the board and the layer indicator (nested squares, `C.drawLayers`) below it. Both switch as soon as a zoom starts, with a quick slide (`.slide-in`). The indicator is hidden until the first reveal (`C.showIndicator`) and only shows layers seen so far (`C.shownLayers`), growing one square per reveal.
  - Scroll wheel: one zoom per scroll gesture. After a scroll zooms, same-direction scrolling is ignored until the scroll events pause for 0.15 s (`WHEEL_PAUSE_MS` in `js/input.js`); there is no fixed wait after a zoom any more.
- Milestone 9 (swap rules) is done. A cell can have `swap: true`; everything inside a swap tile swaps too (`createPuzzle`'s `insideSwap`), so it's written once, on `overview-2`. Each piece has `piece.swap`. In `js/puzzle.js`: swap pieces never slide (`C.canMove`), `C.canSwap(puzzle, swapper, other)`, `C.swapPieces` and `C.swapTargets` (legal targets, for milestone 10). A swap needs no path or neighbour, never targets an empty or blocked cell, and tiles on either side must be powered (plain pieces always can). Decided: a sliding tile can't start a swap but can be swapped; plain pieces in the swap overview swap too; a swap tile can swap with plain pieces. Placeholders: `h` takes 1 swap, `i` 2, and `i` (at [0, 3]) swaps into the gap in row 2 of `overview-2`. Tests: `node tests/swap.test.js`.
- Milestone 10 (swap controls and look) is done. Amber is `--swap` in `style.css`; anything that swaps gets the class `swap` (the name and layer label's quick slide-in is `.slide-in`, so the two never clash).
  - Look: swap tiles have an amber outline (dimmed while unvisited or unpowered), swap pieces four amber corner brackets (`drawSwapMark`), and swap tiles in miniatures an amber outline.
  - Input (`js/input.js`): dragging from a powered swap piece or tile draws a thin dashed amber line (`view.showSwapLine`). Over a legal target (`C.swapTargetAt`) it snaps to the target's centre, goes solid, and the target glows. Letting go there swaps (`view.swapAnimation`, a 0.3 s glide, `SWAP_MS`); anywhere else does nothing. An unpowered swap tile bumps, a tap still enters, a pinch cancels. `Circuit.swap` is gone.
  - Changed in review: entering any tile goes exactly one layer down (`game.enter`), so the unvisited swap overview shows itself first; `first` and the loader's `landing` were removed. Pieces are placed as soon as a view is drawn, so a new layer never shows them sliding in.
  - Debug key: C completes the puzzle on screen (`js/debug.js`, see Files).
- Milestone 11 (design the swap overview and layer 3) is done (approved 2026-12-01).
  - Decided by the owner: layer 3 holds four overviews, two regular (`overview-1`, `overview-3`) and two swap (`overview-2`, `overview-4`), plus plain sliding pieces (this answers the old "filling layer 3" question). `overview-2` has 5 sub-puzzles (`h`-`l`), the two new overviews 4 each (`m`-`p`, `q`-`t`). One twist tile per new overview (`h`, `m`, `q`): the easiest shape is a straight, the overview needs the corner. All built in one milestone.
  - Layer 3: `overview-1` starts at [0, 0] in a pocket of blocked cells (13 blocked cells in all), so a swap overview must swap it out; 5 moves. The layout and solution are explained at the top of `js/levels.js`.
  - In a swap overview the occupied cells are the route, because swaps never fill an empty cell.
  - Known and accepted: layer 3 has 13 blocked cells; overview-4 (3 swaps) is easier than overview-2 (4); overviews can be entered in any order; the new puzzle names are placeholders; `p` and `t` take minutes to search, so `level.test.js` checks only their debug solutions.
- The plan grew to 14 milestones (decided 2026-12-01).
- Milestone 12 (main menu) is done (approved 2026-12-01). The game opens on `#menu` (`js/menu.js`): the title and one button per level set from `C.menuItems`. Play (5x5 levels) shows `#game`; it reads Continue once started, and going back keeps the level as it was (the game is set up at start-up and only hidden; a reload still starts over). New levels is a disabled grey dashed placeholder ("Coming soon") for milestone 13.
  - Decided by the owner: the way back is a small menu icon in the game's top-left corner (`#to-menu`), the one exception to "no on-screen buttons" (the design doc says so). It is ignored while `game.busy` (`C.canOpenMenu`), so a reveal is never missed. Its hover glow is mouse-only (`@media (hover: hover)`) so it doesn't stick on touch.
  - `game.inMenu` is true while the menu shows; Esc and the C debug key do nothing then. Screens switch with a 0.3 s fade (`.fade-in`).
- Milestone 13 (second level set) is done (approved 2026-12-01). Decided by the owner: it plays like the 5x5 levels, but every grid is 3x3 (sub-puzzles, overviews and layer 3).
  - Each level has a `set` (`'5x5'` or `'3x3'`); level 1 is `'5x5'`, the new level `mini-1` is `'3x3'`, and every puzzle in it has `size: 3`. The menu's second button reads Mini (3×3 levels) and both read Continue once started.
  - `game.play(set)` in `js/main.js` loads a set's level the first time and afterwards resumes it: one record per set (`level`, `seen`, `joinedOf`, the puzzle on screen), so each set carries on where the player left it. Nothing is loaded at start-up any more. The C key records start positions per level.
  - `mini-1`: layer 3 "Mini Level 1" (points left + right, blocked [1,1] and [2,2]; `mini-1` starts walled in at [0,2] and must be swapped out; 5 moves: 3 slides, 2 swaps). Overviews `mini-1` (regular, `a`-`e`), `mini-2` (swap, `f`-`h`), `mini-3` (regular, `i`-`k`), `mini-4` (swap, `l`-`n`); twist tiles `a`, `f`, `i`, `l`. Fewest moves are in the comments in `js/levels.js`.
  - Known and accepted: 14 sub-puzzles (level 1 has 20); placeholder names; the overviews connect the same sides as level 1's; the swap twists differ by only one swap.
- The plan grew to 19 milestones (decided 2026-12-02): typed connectors and rotation tiles come before sharing, and Share is always the last milestone (now 19). The rules are in the Game Design Document (Connector types, Rotating, Rotation tiles). Decided by the owner:
  - Every active connection point has a type: blue = slide, amber = swap, green = rotate. A valid connection only joins points of the same type, and the outer tile takes that type, live (re-solving can change how a tile moves). This replaces `swap: true`.
  - Two valid connections of different types in one puzzle: the tile stays sliding (levels should avoid it). Unvisited and unpowered tiles have no type and show no type colour. Pieces have no connectors, so the level sets each piece's type, each with its own mark.
  - Lit networks and pads use their type's colour; cyan is retired as the lit colour.
  - A rotation tile turns 90° clockwise when clicked or tapped, only when powered, and never slides or swaps (a swap tile can still swap with it). Turning it turns its whole inner puzzle and every puzzle nested deeper, connectors included. It is entered by scrolling up or a long press. Rotation pieces exist too and turn freely.
  - Milestones: 14 typed connectors (logic, convert existing levels), 15 connector colours, 16 rotation rules, 17 rotation controls and look (green), 18 design rotation levels, 19 share (turn off the C debug key first).
  - The note "Version 1 levels use only straight and corner pieces" still holds.
- Milestone 14 (typed connectors) is done (approved 2026-12-02). Game logic only; both level sets play exactly as before.
  - Level format: a puzzle lists its non-slide points in `types` (e.g. `types: { left: 'swap', bottom: 'swap' }`; a point left out slides). A piece cell can have `type: 'swap'` or `'rotate'` (default `'slide'`). A tile never has a type written on it; `swap: true` and a typed tile are loading errors. The swap overviews (`overview-2`, `overview-4`, `mini-2`, `mini-4`) have swap points, and so do their sub-puzzles; every piece inside them has `type: 'swap'`.
  - In `js/puzzle.js`: `C.TYPES`, `puzzle.pointTypes`, `piece.type`; a valid network reaches 2+ points all of one type and gets `n.type`; `C.tileType(tile)` (null while unvisited or unpowered, `'slide'` when two types are joined at once) and `C.moveTypeOf(piece)` drive `C.canMove` and `C.canSwap`. `piece.swap` and `createPuzzle`'s `insideSwap` are gone. `tests/search.js` caches `C.tileType` too.
  - The `swap` class on a tile is set again on every update, since its type is live. Known and accepted: an unsolved swap overview no longer shows a dim amber outline; connector colours come in milestone 15; rotate types don't move until milestone 16.
- Milestone 15 (connector colours) is done (approved 2026-12-02).
  - Colours live once in `style.css`: `--slide` blue `#4d8dff`, `--swap` amber `#ffb03a`, `--rotate` green `#3ee08a`, each with an `-rgb` version for glows. `--accent` (menu, menu icon, layer indicator) is the slide blue; cyan is gone everywhere (decided by the owner).
  - `js/render.js` sets classes: `net-<type>` (a connection point's own type, or what a piece, tile or wire is lit by) and `move-<type>` (how a tile moves, for its outline), via `setType`. CSS turns them into `--net`, `--net-rgb` and `--move-rgb`.
  - `C.getConnections` also returns `liveWires`: "pieceId:group" -> the type of the connection that wire group is part of. A tile carrying two connections lights each wire group in its own colour; its glow takes the first.
  - Pads always show their type; unjoined tile stubs are neutral grey (`#8d969c`). Powered tiles: faint blue outline (slide), full amber (swap), faint green (rotate, until milestone 17).
  - Browser checks: the pane is often hidden, which freezes CSS transitions too (colours read as their old value); inject `*{transition:none!important}` for scripted checks.
- Milestone 16 (rotation rules) is done (approved 2026-12-02). Game logic only, nothing on screen yet.
  - In `js/puzzle.js`: `C.CLOCKWISE`, `C.turnedShape(shape)`, `C.turnPuzzle(puzzle)` (turns a puzzle in place, same object, so `tileOf` etc. still work: cell (row, col) -> (col, size - 1 - row); points, `pointTypes`, blocked cells, pieces and every nested puzzle turn too), `C.turnPiece(piece)` (no rule checks), `C.canRotate`, `C.rotatePiece` (the move). Every piece has `turns` (0-3, counts every quarter turn, including ones from a parent tile turning).
  - Rules: rotation pieces always turn; rotation tiles only while powered; neither slides nor starts a swap; a swap tile can swap with either.
  - Debug moves: `[row, col, 'turn']`. `reset` turns pieces back to `turns: 0` before placing them, and `debugSolve` turns the puzzle's own tile back first (so pressing C inside a turned puzzle turns its tile back one layer up).
  - `tests/search.js` tries turns; a position includes each piece's `turns`, and tile wiring is cached per orientation. Results have `turns`.
- Milestone 17 (rotation controls and look) is done (approved 2026-12-02).
  - Input: `C.tapAction(puzzle, piece)` in `js/flow.js` ('rotate' for a rotation piece or powered rotation tile, 'enter' for other tiles, else null). Entering also works by wheel up, a long press (`LONG_PRESS_MS` 500, any tile, mouse too) or a pinch out over the tile (`C.pinchZoom`: 'out' below 75%, 'in' above 1/0.75 of the start distance; the tile is the one under the fingers' midpoint at the start).
  - Look: every piece shows its type (slide: four blue corner dots, swap: amber brackets, rotate: four green corner arcs) and every powered tile has a full outline in its type's colour (classes `slide`, `swap`, `rotate`). A powered tile's openings show its own colour (`--move-rgb`) until they join a connection on its layer (`.wire.powered`, `--net`).
  - Render: pieces draw into `piece-body` (bump) > `piece-turn` (turn animation, an SVG rotate around the cell centre, `TURN_MS` 250, `view.turnAnimation`). Plain pieces redraw their traces when their shape changes; tiles redraw their point stubs every update.
  - Added by the owner in review: a third menu button, Rotation ("Try rotating"), set `'rotation'`, level `rotation-1` (two layers, all 3x3: `r1` First Turn 2 turns, `r2` Turned Inside 1 slide, `r3` Corner Turns 2 turns; the overview needs 2 turns). Its design is checked by `tests/level-rotation.test.js`.
- Next is milestone 18: design rotation levels.

## Working with the owner

Every milestone or feature follows these steps:

1. **Plan:** before building, list every step planned for the milestone.
2. **Same session, same preview:** build in the current session (don't start new sessions) and use the existing preview at http://localhost:5173. Start `node dev-server.js` only if nothing is running on that port, and never on a different port.
3. **Test:** run all tests in `tests/` and add tests for new logic.
4. **Summary:** after implementing, give a short summary of what was done, and clearly highlight anything not described in the Game Design Document or that needs more detail.
5. **Review:** always ask the owner to review the game in the browser and whether anything needs adjusting. Make the adjustments before calling the milestone done.
6. **Records:** once the owner is happy, tick the milestone in the Milestone Plan, update its progress bar and notes, and update the Progress section here.
