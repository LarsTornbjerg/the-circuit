// Checks the background music: the same rhythm on every layer, different notes.
// Run from the project folder: node tests/music.test.js
global.window = {};
require('../js/music.js');
const C = window.Circuit;

const { check, finish } = require('./check');

// Every note of the loop on one layer.
const loop = (layer) => Array.from({ length: C.MUSIC_LOOP_STEPS }, (_, step) => C.musicStep(layer, step));
const layers = Array.from({ length: C.MUSIC_LAYERS }, (_, i) => loop(i + 1));
const rhythm = (notes) => JSON.stringify(notes.map((step) => step.map((n) => [n.voice, n.gain])));
const pitches = (notes) => JSON.stringify(notes.map((step) => step.map((n) => n.note || n.voice)));

check('A4 is 440 Hz', C.noteFrequency('A4'), 440);
check('an octave down halves it', C.noteFrequency('A3'), 220);
check('middle C', Math.round(C.noteFrequency('C4') * 100) / 100, 261.63);

check('a sharp is one semitone up, a flat one down',
  [C.noteFrequency('A#3'), C.noteFrequency('Bb3')].map(Math.round), [233, 233]);

// The average height of a layer's melody, in semitones.
const height = (notes) => {
  const melody = notes.flat().filter((n) => n.voice === 'lead');
  return melody.reduce((sum, n) => sum + 12 * Math.log2(C.noteFrequency(n.note)), 0) / melody.length;
};
check('each layer sits clearly higher or lower than the one before',
  layers.slice(1).every((l, i) => Math.abs(height(l) - height(layers[i])) >= 5), true);

check('three layers have their own notes', C.MUSIC_LAYERS, 3);
check('the loop is 8 bars of 8 steps', C.MUSIC_LOOP_STEPS, 64);
check('every layer has the same rhythm', layers.every((l) => rhythm(l) === rhythm(layers[0])), true);
check('no two layers have the same notes', new Set(layers.map(pitches)).size, C.MUSIC_LAYERS);
check('every note has a pitch',
  layers.every((l) => l.flat().filter((n) => n.note).every((n) => Number.isFinite(C.noteFrequency(n.note)))), true);
const count = (notes, voice) => notes.flat().filter((n) => n.voice === voice).length;
check('every bar walks 4 bass notes, plays 2 chords and 3 melody notes',
  layers.every((l) => count(l, 'bass') === 32 && count(l, 'chord') === 64 && count(l, 'lead') === 24), true);
check('the beat is swung: the off-beat comes two thirds into the beat',
  Math.round((C.musicTime(1) / C.musicTime(2)) * 100) / 100, 0.67);
check('a deeper stack than the songs keeps the last notes',
  pitches(loop(C.MUSIC_LAYERS + 3)), pitches(layers[C.MUSIC_LAYERS - 1]));

const pitch = (note) => C.noteFrequency(note);
const slide = (toLayer, direction) => C.zoomGlide(toLayer, direction, 0);
[[1, 'in'], [2, 'in'], [2, 'out'], [3, 'out']].forEach(([toLayer, direction]) => {
  check('zooming ' + direction + ' to layer ' + toLayer + (direction === 'in' ? ' slides up' : ' slides down'),
    slide(toLayer, direction).every((v) => (direction === 'in' ? pitch(v.to) > pitch(v.from) : pitch(v.to) < pitch(v.from))), true);
});
check('the chord goes from the old layer to the new one',
  slide(1, 'in').map((v) => [v.from, v.to]), [['F3', 'F4'], ['C4', 'A4'], ['E4', 'C5'], ['A4', 'E5']]);
check('between layers that sound alike it still moves',
  [slide(3, 'in')[0].semitones, slide(4, 'out')[0].semitones], [-2, 2]);
const instruments = (layer) => [...new Set(loop(layer).flat()
  .filter((n) => n.voice === 'lead').map((n) => n.instrument))];
check('each layer has its own melody instrument',
  [1, 2, 3, 4].map(instruments), [['vibes'], ['piano'], ['marimba'], ['marimba']]);

[1, 2, 3].forEach((layer) => {
  const chime = C.chimeNotes(layer, 0).map(pitch);
  check('layer ' + layer + ': the connection chime climbs',
    chime.every((f, i) => i === 0 || f > chime[i - 1]), true);
});
check('there is a sound for each kind of move', Object.keys(C.EFFECTS), ['slide', 'swap', 'turn', 'bump']);

finish();
