// The main menu: the game opens here. It shows the title and one button per
// level set (from C.menuItems in js/flow.js):
//   - (Play, the 5x5 levels, is off the menu for now.)
//   - Mini: the 3x3 levels (milestone 13).
//   - Rotation: a small level to try rotation tiles and pieces (milestone 17).
// Once started, a button reads Continue. The game itself (js/main.js) is only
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
  const started = new Set(); // the level sets the player has opened

  // (Re)draws the menu's buttons, so "Play" becomes "Continue" once started.
  function drawButtons() {
    buttons.innerHTML = '';
    C.menuItems(started).forEach((item) => {
      const button = document.createElement('button');
      button.className = 'menu-button' + (item.open ? '' : ' placeholder');
      button.disabled = !item.open;
      const label = document.createElement('span');
      label.className = 'menu-label';
      label.textContent = item.label;
      const note = document.createElement('span');
      note.className = 'menu-note';
      note.textContent = item.note;
      button.append(label, note);
      // 'click' fires for mouse, touch and the keyboard (Enter or Space).
      if (item.open) button.addEventListener('click', () => openSet(item.set));
      buttons.appendChild(button);
    });
  }

  // Shows the menu over the game. Ignored while a zoom or an auto-return is
  // on its way (C.canOpenMenu), so the player never misses a reveal.
  function showMenu() {
    if (!C.canOpenMenu(game.busy)) return;
    game.inMenu = true;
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
    C.replay(gameScreen, 'fade-in');
    menuIcon.blur(); // so a later Enter or Space doesn't press it by accident
  }

  menuIcon.addEventListener('click', showMenu);
  drawButtons();
})(window.Circuit);
