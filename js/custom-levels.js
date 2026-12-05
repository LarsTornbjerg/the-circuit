// Custom levels: written by the level editor (editor.html). Edit them there, not by hand.
// Each level is added to C.LEVELS; one with the id of a built-in level replaces it.
window.Circuit = window.Circuit || {};

(function (C) {
  C.CUSTOM_LEVELS = [];
  C.BUILTIN_LEVELS = {}; // the original of every level a custom one replaced (the editor can revert to it)
  C.CUSTOM_LEVELS.forEach((level) => {
    const at = C.LEVELS.findIndex((l) => l.id === level.id);
    if (at >= 0) {
      C.BUILTIN_LEVELS[level.id] = C.LEVELS[at];
      C.LEVELS[at] = level;
    } else {
      C.LEVELS.push(level);
    }
  });
})(window.Circuit);
