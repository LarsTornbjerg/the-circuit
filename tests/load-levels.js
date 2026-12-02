// Loads js/levels.js in Node (it normally runs in the browser) and returns the levels.
global.window = global.window || {};
require('../js/levels.js');
module.exports = window.Circuit.LEVELS;
