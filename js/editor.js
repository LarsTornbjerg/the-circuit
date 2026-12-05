// The level editor page (editor.html): draws the level and handles clicks.
// The logic that changes level data lives in js/editor-logic.js (C.editor).
//
// How it works:
//   - Every level from js/levels.js (and js/custom-levels.js) is copied here.
//   - You edit a copy: pick a puzzle in the list, then click cells in the grid.
//   - Save writes the levels you changed to js/custom-levels.js (needs the dev
//     server: node dev-server.js). The game loads that file after levels.js, so a
//     level with an existing id replaces it, and a new level gets its own menu button.
window.Circuit = window.Circuit || {};

(function (C) {
  const E = C.editor;
  const $ = (id) => document.getElementById(id);
  const COLORS = { slide: '#4d8dff', swap: '#ffb03a', rotate: '#3ee08a' };
  const SHAPES = ['straight-h', 'straight-v', 'corner-top-right', 'corner-right-bottom', 'corner-bottom-left', 'corner-left-top'];
  const EDGE = { top: [50, 0], right: [100, 50], bottom: [50, 100], left: [0, 50] };

  // ---- State ----
  // The working copies: the built-in levels, with My level (the last saved one) in place of its built-in version.
  let levels = C.LEVELS.filter((l) => l.set !== 'mine').map(E.clone);
  let mineId = C.MY_LEVEL ? C.MY_LEVEL.id : null; // the level the game's My level button plays
  if (C.MY_LEVEL) {
    const at = levels.findIndex((l) => l.id === mineId);
    if (at >= 0) levels[at] = E.clone(C.MY_LEVEL);
    else levels.push(E.clone(C.MY_LEVEL));
  }
  let levelIndex = Math.max(0, levels.findIndex((l) => l.id === 'mini-basics'));
  let selectedId = 'top'; // the puzzle being edited ('top' or a tile id)
  let tool = { kind: 'piece', shape: 'straight-h', type: 'slide' };
  let held = null; // [row, col] picked up with the Move tool
  let choices = {}; // analysis: which shape to assume for each tile
  let undoStack = [];
  let dirty = false;

  const level = () => levels[levelIndex];
  const entries = () => E.allPuzzles(level());
  const current = () => entries().find((e) => e.id === selectedId) || entries()[0];

  // Runs a change: remembers the level for Undo, marks it to be saved, redraws.
  function change(fn) {
    undoStack.push({ index: levelIndex, json: JSON.stringify(level()), selectedId });
    if (undoStack.length > 60) undoStack.shift();
    fn();
    dirty = true;
    held = null;
    if (!entries().some((e) => e.id === selectedId)) selectedId = 'top';
    render();
  }

  // ---- Drawing ----
  function pieceSvg(shape, type) {
    const color = COLORS[type];
    let svg = '<svg viewBox="0 0 100 100">';
    C.SHAPES[shape].forEach((side) => {
      svg += `<line x1="50" y1="50" x2="${EDGE[side][0]}" y2="${EDGE[side][1]}" stroke="${color}" stroke-width="14" stroke-linecap="round"/>`;
    });
    svg += `<circle cx="50" cy="50" r="12" fill="${color}"/>`;
    // The type's mark in the corners, like the game: dots, brackets or arcs.
    const corners = [[14, 14, 1, 1], [86, 14, -1, 1], [14, 86, 1, -1], [86, 86, -1, -1]];
    corners.forEach(([x, y, dx, dy]) => {
      if (type === 'slide') svg += `<circle cx="${x}" cy="${y}" r="4" fill="${color}" opacity=".8"/>`;
      else if (type === 'swap') svg += `<path d="M${x + dx * 14} ${y} H${x} V${y + dy * 14}" fill="none" stroke="${color}" stroke-width="4"/>`;
      else svg += `<path d="M${x + dx * 14} ${y} A14 14 0 0 ${dx * dy > 0 ? 1 : 0} ${x} ${y + dy * 14}" fill="none" stroke="${color}" stroke-width="4"/>`;
    });
    return svg + '</svg>';
  }

  function tileSvg(cell) {
    let svg = '<svg viewBox="0 0 100 100"><rect x="12" y="12" width="76" height="76" rx="10" fill="#18222e" stroke="#8d969c" stroke-width="3"/>';
    cell.puzzle.points.forEach((side) => {
      const [x, y] = EDGE[side];
      svg += `<circle cx="${x === 100 ? 94 : x === 0 ? 6 : x}" cy="${y === 100 ? 94 : y === 0 ? 6 : y}" r="6" fill="${COLORS[E.pointType(cell.puzzle, side)]}"/>`;
    });
    svg += `<text x="50" y="55" text-anchor="middle" font-size="${cell.id.length > 3 ? 17 : 30}" font-weight="700" fill="#d5dde6" font-family="system-ui">${esc(cell.id)}</text>`;
    svg += `<text x="50" y="75" text-anchor="middle" font-size="12" fill="#8693a1" font-family="system-ui">${cell.puzzle.size}x${cell.puzzle.size}${cell.puzzle.cells.length ? '' : ' empty'}</text>`;
    return svg + '</svg>';
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function renderHeader() {
    const select = $('level-select');
    select.innerHTML = levels.map((l, i) => `<option value="${i}">${esc(l.id)} (${esc(l.set)})${l.id === mineId ? ' (My level)' : ''}</option>`).join('');
    select.value = levelIndex;
    $('level-id').value = level().id;
    $('level-set').value = level().set;
    const ids = entries().filter((e) => e.id !== 'top').map((e) => e.id);
    $('level-first').innerHTML = ids.map((id) => `<option>${esc(id)}</option>`).join('');
    $('level-first').value = level().firstPuzzle;
    const builtin = C.BUILTIN_LEVELS && C.BUILTIN_LEVELS[level().id];
    $('del-level').textContent = builtin ? 'Revert to built-in' : 'Delete';
    $('saved-note').textContent = dirty ? 'Unsaved changes' : '';
  }

  function renderTree() {
    $('tree').innerHTML = entries().map((e) => {
      const label = e.id === 'top' ? 'top' : e.id;
      return `<div class="node ${e.id === selectedId ? 'sel' : ''}" data-id="${esc(e.id)}" style="padding-left:${6 + e.depth * 14}px">` +
        `${esc(label)} <small>${esc(e.puzzle.name)} · ${e.puzzle.size}x${e.puzzle.size} · layer ${e.layer}</small></div>`;
    }).join('');
  }

  function renderTools() {
    const kinds = [['select', 'Move'], ['erase', 'Erase'], ['block', 'Block'], ['tile', 'New tile']];
    let html = kinds.map(([k, name]) => `<button data-kind="${k}" class="${tool.kind === k ? 'on' : ''}">${name}</button>`).join('');
    html += '<span class="sep"></span>';
    html += SHAPES.map((s) => `<button data-shape="${s}" title="${s}" class="${tool.kind === 'piece' && tool.shape === s ? 'on' : ''}">${pieceSvg(s, tool.type)}</button>`).join('');
    html += '<span class="sep"></span>';
    html += ['slide', 'swap', 'rotate'].map((t) => `<button data-type="${t}" class="${tool.type === t ? 'on' : ''}" style="color:${COLORS[t]}">${t}</button>`).join('');
    $('tools').innerHTML = html;
  }

  function renderGrid() {
    const p = current().puzzle;
    const n = p.size;
    const px = n <= 3 ? 92 : n <= 5 ? 72 : 56;
    const grid = $('grid');
    grid.style.gridTemplateColumns = `repeat(${n}, ${px}px)`;
    grid.style.gridTemplateRows = `repeat(${n}, ${px}px)`;
    let html = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cell = E.cellAt(p, r, c);
        const classes = ['cell'];
        if (E.isBlocked(p, r, c)) classes.push('blocked');
        if (held && held[0] === r && held[1] === c) classes.push('held');
        const inner = cell ? (cell.puzzle ? tileSvg(cell) : pieceSvg(cell.shape || cell.piece, cell.type || 'slide')) : '';
        html += `<div class="${classes.join(' ')}" data-r="${r}" data-c="${c}">${inner}</div>`;
      }
    }
    grid.innerHTML = html;
    // The four connection points, as pads around the grid.
    document.querySelectorAll('.pad').forEach((el) => el.remove());
    C.SIDES.forEach((side) => {
      const pad = document.createElement('button');
      pad.className = 'pad ' + side + ' ' + (E.pointType(p, side) || '');
      pad.dataset.side = side;
      pad.title = side + ' point: ' + (E.pointType(p, side) || 'off') + ' (click to change)';
      $('board').appendChild(pad);
    });
  }

  function renderProps() {
    const { puzzle, id } = current();
    let html = `<label>Name (shown above the puzzle)</label><input type="text" id="p-name" value="${esc(puzzle.name)}" />`;
    if (id !== 'top') html += `<label>Tile id</label><input type="text" id="p-id" value="${esc(id)}" />`;
    html += `<label>Grid size</label><select id="p-size">${[3, 5, 7].map((s) => `<option ${s === puzzle.size ? 'selected' : ''}>${s}</option>`).join('')}</select>`;
    html += `<p class="hint">${puzzle.cells.filter((c) => !c.puzzle).length} pieces, ${puzzle.cells.filter((c) => c.puzzle).length} tiles, ${puzzle.blocked.length} blocked cells.</p>`;
    $('props').innerHTML = html;
  }

  // Checks the level the way the game loads it.
  function renderStatus() {
    const status = $('status');
    try {
      const loaded = C.loadLevel(E.clone(level()));
      status.className = '';
      status.textContent = `OK: ${loaded.layers} layers, ${Object.keys(loaded.puzzles).length} sub-puzzles.`;
    } catch (err) {
      status.className = 'bad';
      status.textContent = err.message;
    }
  }

  function render() {
    renderHeader();
    renderTree();
    renderTools();
    renderGrid();
    renderProps();
    renderStatus();
    $('analysis').innerHTML = '';
  }

  // ---- Clicking the grid ----
  function confirmLoss(cell) {
    if (!cell || !cell.puzzle || !cell.puzzle.cells.length) return true;
    return confirm('Tile "' + cell.id + '" has a puzzle inside it. Delete it with everything in it?');
  }

  function onCell(row, col) {
    const p = current().puzzle;
    const cell = E.cellAt(p, row, col);
    if (tool.kind === 'select') {
      if (!held) {
        if (cell) { held = [row, col]; renderGrid(); }
      } else if (held[0] === row && held[1] === col) {
        held = null; renderGrid();
      } else {
        const from = held;
        change(() => E.moveCell(p, from[0], from[1], row, col));
      }
      return;
    }
    if (tool.kind === 'block') {
      if (!confirmLoss(cell)) return;
      change(() => E.toggleBlocked(p, row, col));
    } else if (tool.kind === 'erase') {
      if (!confirmLoss(cell)) return;
      change(() => E.clearCell(p, row, col));
    } else if (tool.kind === 'piece') {
      if (!confirmLoss(cell)) return;
      change(() => {
        const entry = { piece: tool.shape };
        if (tool.type !== 'slide') entry.type = tool.type;
        E.setCell(p, row, col, entry);
      });
    } else if (tool.kind === 'tile') {
      if (cell && cell.puzzle) return; // already a tile: use Move or Erase
      if (!confirmLoss(cell)) return;
      change(() => {
        const id = E.nextTileId(level());
        E.setCell(p, row, col, { id, puzzle: E.newPuzzle('New puzzle', 3) });
        if (!level().firstPuzzle) level().firstPuzzle = id;
      });
    }
  }

  // ---- Analysis ----
  function runAnalysis() {
    const box = $('analysis');
    box.textContent = 'Searching...';
    // Let the page draw "Searching..." before the search blocks it.
    setTimeout(() => {
      try {
        const { tiles, shapes } = E.analyse(level(), selectedId, choices, Number($('depth').value));
        let html = '';
        tiles.forEach((t) => {
          html += `<label>Tile ${esc(t.id)} is assumed to be</label><select data-tile="${esc(t.id)}">` +
            (t.options.length ? t.options.map((o) => `<option value="${o.shape}" ${o.shape === t.shape ? 'selected' : ''}>${o.shape} (${o.moves} moves)</option>`).join('') : '<option>no shape found</option>') + '</select>';
        });
        html += '<table><tr><th>Shape</th><th>Moves</th><th>Way</th></tr>';
        if (!shapes.length) html += '<tr><td colspan="3">Nothing joined within the search depth.</td></tr>';
        shapes.forEach((s) => {
          const kinds = s.swaps || s.turns ? ` (${s.slides} slide, ${s.swaps} swap, ${s.turns} turn)` : '';
          html += `<tr><td>${s.shape}</td><td>${s.moves}${kinds}</td><td class="path">${s.path.map(E.describeMove).join(', ')}</td></tr>`;
        });
        box.innerHTML = html + '</table><p class="hint">Fewest moves to each shape this puzzle makes, found by trying every move.</p>';
      } catch (err) {
        box.innerHTML = `<div id="status" class="bad">${esc(err.message)}</div>`;
      }
    }, 20);
  }

  // ---- Saving ----
  // Save makes the level open in the editor the game's "My level".
  async function save() {
    const text = E.customFileText(level());
    try {
      const res = await fetch('/save-custom', { method: 'POST', body: text });
      if (!res.ok) throw new Error(await res.text());
      dirty = false;
      mineId = level().id;
      render();
      $('saved-note').textContent = 'Saved as My level. Reload the game to see it.';
    } catch (err) {
      // Not running the dev server (or opened from disk): offer the file instead.
      const url = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'custom-levels.js';
      a.click();
      alert('Could not save directly (' + err.message + ').\nRun "node dev-server.js" and open http://localhost:5173/editor.html to save in one click.\nThe file was downloaded instead: put it in the js folder, replacing custom-levels.js.');
    }
  }

  // ---- Events ----
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, .cell, .node');
    if (!t) return;
    if (t.classList.contains('cell')) onCell(Number(t.dataset.r), Number(t.dataset.c));
    else if (t.classList.contains('node')) { selectedId = t.dataset.id; held = null; choices = {}; render(); }
    else if (t.classList.contains('pad')) change(() => E.cyclePoint(current().puzzle, t.dataset.side));
    else if (t.dataset.kind) { tool = { kind: t.dataset.kind, type: tool.type, shape: tool.shape }; held = null; renderTools(); renderGrid(); }
    else if (t.dataset.shape) { tool = { kind: 'piece', shape: t.dataset.shape, type: tool.type }; renderTools(); }
    else if (t.dataset.type) { tool.type = t.dataset.type; if (tool.kind !== 'piece') tool.kind = 'piece'; renderTools(); }
  });

  // Double-click a tile to open the puzzle inside it.
  $('grid').addEventListener('dblclick', (e) => {
    const t = e.target.closest('.cell');
    if (!t) return;
    const cell = E.cellAt(current().puzzle, Number(t.dataset.r), Number(t.dataset.c));
    if (cell && cell.puzzle) { selectedId = cell.id; held = null; choices = {}; render(); }
  });

  $('level-select').addEventListener('change', (e) => { levelIndex = Number(e.target.value); selectedId = 'top'; undoStack = []; choices = {}; render(); });
  $('new-level').addEventListener('click', () => {
    let n = 1;
    while (levels.some((l) => l.id === 'my-level-' + n)) n++;
    levels.push(E.newLevel('my-level-' + n));
    levelIndex = levels.length - 1;
    selectedId = 'top';
    dirty = true;
    render();
  });
  $('dup-level').addEventListener('click', () => {
    let n = 2;
    while (levels.some((l) => l.id === level().id + '-' + n)) n++;
    const copy = E.clone(level());
    copy.id = level().id + '-' + n;
    copy.set = copy.id;
    delete copy.hidden;
    levels.push(copy);
    levelIndex = levels.length - 1;
    dirty = true;
    render();
  });
  $('del-level').addEventListener('click', () => {
    const l = level();
    const builtin = C.BUILTIN_LEVELS && C.BUILTIN_LEVELS[l.id];
    if (!confirm(builtin ? `Revert "${l.id}" to the built-in version? Your changes to it are lost.` : `Delete the level "${l.id}"?`)) return;
    if (builtin) levels[levelIndex] = E.clone(builtin);
    else levels.splice(levelIndex, 1);
    if (!levels.length) levels.push(E.newLevel('my-level-1'));
    levelIndex = Math.min(levelIndex, levels.length - 1);
    selectedId = 'top';
    dirty = true;
    render();
  });
  $('undo').addEventListener('click', undo);
  function undo() {
    const last = undoStack.pop();
    if (!last) return;
    levelIndex = last.index;
    levels[levelIndex] = JSON.parse(last.json);
    selectedId = last.selectedId;
    held = null;
    render();
  }
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !/input|select/i.test(e.target.tagName)) { e.preventDefault(); undo(); }
  });

  // Level fields.
  $('level-id').addEventListener('change', (e) => {
    const id = e.target.value.trim();
    if (!id || levels.some((l, i) => i !== levelIndex && l.id === id)) { alert('That id is empty or already used.'); renderHeader(); return; }
    const old = level().id;
    change(() => { level().id = id; });
  });
  $('level-set').addEventListener('change', (e) => change(() => { level().set = e.target.value.trim() || level().id; }));
  $('level-first').addEventListener('change', (e) => change(() => { level().firstPuzzle = e.target.value; }));

  // Puzzle fields.
  $('props').addEventListener('change', (e) => {
    const p = current().puzzle;
    if (e.target.id === 'p-name') change(() => { p.name = e.target.value; if (selectedId === 'top') level().title = e.target.value; });
    else if (e.target.id === 'p-size') {
      const size = Number(e.target.value);
      const lost = E.cutOff(p, size);
      if (lost && !confirm(lost + ' cells would be cut off. Resize anyway?')) { renderProps(); return; }
      change(() => E.resize(p, size));
    } else if (e.target.id === 'p-id') {
      const newId = e.target.value.trim();
      let error = null;
      change(() => { error = E.renameTile(level(), selectedId, newId); if (!error) selectedId = newId; });
      if (error) { undo(); alert(error); }
    }
  });

  $('analysis').addEventListener('change', (e) => {
    if (e.target.dataset.tile) { choices[e.target.dataset.tile] = e.target.value; runAnalysis(); }
  });
  $('analyse').addEventListener('click', runAnalysis);
  $('save').addEventListener('click', save);
  window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

  render();
})(window.Circuit);
