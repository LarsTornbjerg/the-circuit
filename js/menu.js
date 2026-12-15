// The main menu: the game opens here. It has two buttons (C.mainMenuItems in
// js/flow.js): Play, which starts the game, and Prototypes, which opens a second
// screen with one button per other level set (C.menuItems): Mini, Rotation, ...
// The Back button on that screen returns to the main menu (so does Esc).
// Once started, a level button reads Continue. The game itself (js/main.js) is only
// hidden while the menu is open, and it remembers each set's level, so going
// back to the menu and pressing Continue carries on exactly where the player
// left that set (until the page is reloaded).
// The small icon in the top-left corner of the game goes back to the menu, the
// speaker in the bottom-left corner turns the music off and on, and the icon in
// the bottom-right corner turns full screen on and off. The music (js/music.js)
// only plays inside a puzzle.
window.Circuit = window.Circuit || {};

(function (C) {
  const game = C.game; // set up by js/main.js
  const menu = document.getElementById('menu');
  const buttons = document.getElementById('menu-buttons');
  const gameScreen = document.getElementById('game');
  const menuIcon = document.getElementById('to-menu');
  const backButton = document.getElementById('menu-back');
  const soundIcon = document.getElementById('sound');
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

  // Shows the menu over the game. Ignored while a zoom or an auto-return is
  // on its way (C.canOpenMenu), so the player never misses a reveal.
  function showMenu() {
    if (!C.canOpenMenu(game.busy)) return;
    game.inMenu = true;
    C.music.inPuzzle(false);
    document.body.removeAttribute('data-look'); // the menu always keeps today's look
    drawButtons();
    gameScreen.hidden = true;
    menu.hidden = false;
    C.replay(menu, 'fade-in');
    buttons.querySelector('button').focus({ preventScroll: true });
  }

  // Opens a level set ('5x5', '3x3' or 'rotation'): a new one starts at its first
  // puzzle, one already started carries on where the player left it.
  function openSet(set) {
    started.add(set);
    game.inMenu = false;
    menu.hidden = true;
    gameScreen.hidden = false; // shown first, so the board has its size when drawn
    game.play(set);
    C.music.inPuzzle(true); // inside the click, so the browser allows sound
    C.replay(gameScreen, 'fade-in');
    menuIcon.blur(); // so a later Enter or Space doesn't press it by accident
  }

  // The speaker shows whether the music is on.
  function drawSound() {
    const muted = C.music.muted();
    const label = muted ? 'Turn music on' : 'Turn music off';
    soundIcon.classList.toggle('muted', muted);
    soundIcon.setAttribute('aria-label', label);
    soundIcon.title = label;
  }

  // Full screen. Some browsers still use the "webkit" names (older Safari on iPad);
  // iPhone Safari has neither, so the button stays hidden there.
  const root = document.documentElement;
  const canFullscreen = !!(root.requestFullscreen || root.webkitRequestFullscreen);
  const fullscreenIcon = document.getElementById('fullscreen');

  function fullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  // The icon shows corners pointing in while full screen is on.
  function drawFullscreen() {
    const on = !!fullscreenElement();
    const label = on ? 'Leave full screen' : 'Enter full screen';
    fullscreenIcon.classList.toggle('on', on);
    fullscreenIcon.setAttribute('aria-label', label);
    fullscreenIcon.title = label;
  }

  fullscreenIcon.hidden = !canFullscreen;
  if (canFullscreen) {
    fullscreenIcon.addEventListener('click', () => {
      if (fullscreenElement()) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        // The promise can be rejected (the browser said no); then nothing changes.
        const asked = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
        if (asked && asked.catch) asked.catch(() => {});
      }
      fullscreenIcon.blur(); // so a later Enter or Space doesn't press it by accident
    });
    // Also fires when the player leaves with Esc or F11, so the icon always matches.
    document.addEventListener('fullscreenchange', drawFullscreen);
    document.addEventListener('webkitfullscreenchange', drawFullscreen);
    drawFullscreen();
  }

  backButton.addEventListener('click', () => showPage('main'));
  // Esc on the Prototypes screen goes back too.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && game.inMenu && page === 'prototypes') showPage('main');
  });
  menuIcon.addEventListener('click', showMenu);
  soundIcon.addEventListener('click', () => {
    C.music.setMuted(!C.music.muted());
    drawSound();
    soundIcon.blur();
  });
  drawSound();
  drawButtons();
})(window.Circuit);
