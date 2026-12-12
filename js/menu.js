// The main menu: the game opens here. It has two buttons (C.mainMenuItems in
// js/flow.js): Play, which starts the game, and Prototypes, which opens a second
// screen with one button per other level set (C.menuItems): Mini, Rotation, ...
// The Back button on that screen returns to the main menu (so does Esc).
// Once started, a level button reads Continue. The game itself (js/main.js) is only
// hidden while the menu is open, and it remembers each set's level, so going
// back to the menu and pressing Continue carries on exactly where the player
// left that set (until the page is reloaded).
// The small icon in the top-left corner of the game goes back to the menu.
window.Circuit = window.Circuit || {};

(function (C) {
  const game = C.game; // set up by js/main.js
  const menu = document.getElementById('menu');
  const buttons = document.getElementById('menu-buttons');
  const gameScreen = document.getElementById('game');
  const menuIcon = document.getElementById('to-menu');
  const backButton = document.getElementById('menu-back');
  const started = new Set(); // the level sets the player has opened
  let page = 'main'; // which menu screen shows: 'main' or 'prototypes'

  // (Re)draws the menu's buttons, so "Play" becomes "Continue" once started.
  function drawButtons() {
    buttons.innerHTML = '';
    const items = page === 'prototypes' ? C.menuItems(started) : C.mainMenuItems(started);
    backButton.hidden = page === 'main';
    items.forEach((item) => {
      const button = document.createElement('button');
      button.className = 'menu-button';
      const label = document.createElement('span');
      label.className = 'menu-label';
      label.textContent = item.label;
      button.append(label);
      if (item.note) { // the main menu's buttons have no sub text
        const note = document.createElement('span');
        note.className = 'menu-note';
        note.textContent = item.note;
        button.append(note);
      }
      // 'click' fires for mouse, touch and the keyboard (Enter or Space).
      button.addEventListener('click', () => (item.page ? showPage(item.page) : openSet(item.set)));
      buttons.appendChild(button);
    });
  }

  // Switches between the main menu and the Prototypes screen.
  function showPage(name) {
    page = name;
    drawButtons();
    C.replay(menu, 'fade-in');
    buttons.querySelector('button').focus({ preventScroll: true });
  }

  // ---- The zoom between the menu and the game (Play only) ----
  // The menu is the outermost layer: Play zooms into the last letter tile of the
  // logo, which opens into the game's board, like entering a tile one layer
  // down. The menu icon zooms back out. Both screens share one camera: while
  // the menu is scaled by s, the game is scaled by s / ZOOM_K, around the tile.
  const PLAY_SET = 'flow-juice'; // the level Play opens (see C.mainMenuItems)
  const ZOOM_MS = 900;
  const ZOOM_K = 14; // how much bigger the tile becomes: about the size of the board
  let zooming = false;
  let lastSet = null; // the set the game was last opened with

  // 0 to 1 smoothly between two edges
  const ramp = (x, from, to) => Math.min(1, Math.max(0, (x - from) / (to - from)));

  // forward: menu -> game, otherwise game -> menu. Calls done() at the end.
  function zoomScreens(forward, done) {
    const tile = menu.querySelector('.logo-tile:last-of-type');
    const r = tile.getBoundingClientRect();
    // Both screens are laid over each other, 16px in from the window like the body's padding.
    const origin = (r.left + r.width / 2 - 16) + 'px ' + (r.top + r.height / 2 - 16) + 'px';
    [menu, gameScreen].forEach((el) => {
      el.classList.add('screen-zoom');
      el.style.transformOrigin = origin;
    });
    zooming = true;
    const start = performance.now();
    function frame(now) {
      const p = Math.min(1, (now - start) / ZOOM_MS);
      const u = forward ? C.ease(p) : 1 - C.ease(p); // 0: at the menu, 1: inside the tile
      menu.style.transform = 'scale(' + Math.pow(ZOOM_K, u) + ')';
      gameScreen.style.transform = 'scale(' + Math.pow(ZOOM_K, u - 1) + ')';
      menu.style.opacity = 1 - ramp(u, 0.3, 0.8);
      gameScreen.style.opacity = ramp(u, 0.4, 0.9);
      if (p < 1) { requestAnimationFrame(frame); return; }
      [menu, gameScreen].forEach((el) => {
        el.classList.remove('screen-zoom');
        el.style.transform = el.style.transformOrigin = el.style.opacity = '';
      });
      zooming = false;
      done();
    }
    requestAnimationFrame(frame);
  }

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Shows the menu over the game. Ignored while a zoom or an auto-return is
  // on its way (C.canOpenMenu), so the player never misses a reveal.
  function showMenu() {
    if (!C.canOpenMenu(game.busy) || zooming) return;
    game.inMenu = true;
    drawButtons();
    menu.hidden = false;
    buttons.querySelector('button').focus({ preventScroll: true });
    const finish = () => {
      gameScreen.hidden = true;
      document.body.removeAttribute('data-look'); // the menu always keeps today's look
    };
    if (page === 'main' && lastSet === PLAY_SET && !reducedMotion()) {
      zoomScreens(false, finish); // Play's level zooms back out to the menu
    } else {
      finish();
      C.replay(menu, 'fade-in');
    }
  }

  // Opens a level set ('5x5', '3x3' or 'rotation'): a new one starts at its first
  // puzzle, one already started carries on where the player left it.
  function openSet(set) {
    if (zooming) return;
    started.add(set);
    lastSet = set;
    game.inMenu = false;
    gameScreen.hidden = false; // shown first, so the board has its size when drawn
    game.play(set);
    menuIcon.blur(); // so a later Enter or Space doesn't press it by accident
    if (set === PLAY_SET && page === 'main' && !reducedMotion()) {
      zoomScreens(true, () => { menu.hidden = true; });
    } else {
      menu.hidden = true;
      C.replay(gameScreen, 'fade-in');
    }
  }

  backButton.addEventListener('click', () => showPage('main'));
  // Esc on the Prototypes screen goes back too.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && game.inMenu && page === 'prototypes') showPage('main');
  });
  menuIcon.addEventListener('click', showMenu);
  drawButtons();
})(window.Circuit);
