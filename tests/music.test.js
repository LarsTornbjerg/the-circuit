// Checks the background music: the same rhythm on every layer, different notes.
// Run from the project folder: node tests/music.test.js
global.window = {};
require('../js/camera.js'); // the whistle follows the camera (C.zoomK)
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
[1, 2, 3].forEach((layer) => {
  const { tones, chord } = C.fillNotes(layer, 0);
  check('layer ' + layer + ': both tones of the outline sound rise into its chord',
    tones.every((v) => pitch(v.to) > pitch(v.from) && chord.includes(v.to)), true);
});
check('one tone for each line, left and right', C.fillNotes(1, 0).tones.map((v) => Math.sign(v.side)), [-1, 1]);
// The zoom whistle: it glides between the layers' own notes.
const hz = (curve) => [curve[0], curve[curve.length - 1]].map((v) => Math.round(v * 10) / 10);
const glide = (a, b, direction, reveal) => C.whistleCurve(a, b, direction, reveal, 48);
check('whistle: zooming in from layer 2 to 1 climbs from layer 2\'s note to layer 1\'s',
  hz(glide(2, 1, 'in', false)), [C.whistlePitch(2), C.whistlePitch(1)].map((v) => Math.round(v * 10) / 10));
check('whistle: zooming out from layer 1 to 3 falls from layer 1\'s note to layer 3\'s',
  hz(glide(1, 3, 'out', false)), [C.whistlePitch(1), C.whistlePitch(3)].map((v) => Math.round(v * 10) / 10));
check('whistle: layers are ordered high to low', C.whistlePitch(1) > C.whistlePitch(2) && C.whistlePitch(2) > C.whistlePitch(3), true);
check('whistle: layers further out keep layer 3\'s note', [C.whistlePitch(4), C.whistlePitch(9)], [C.whistlePitch(3), C.whistlePitch(3)]);
const rising = glide(3, 1, 'in', false);
check('whistle: a glide never turns back', rising.every((v, i) => i === 0 || v >= rising[i - 1]), true);
const falling = glide(1, 3, 'out', true);
check('whistle: a reveal glide falls all the way down', falling.every((v, i) => i === 0 || v <= falling[i - 1]), true);
const bloop = glide(3, 4, 'in', false);
check('whistle: between layers with the same note it bloops up and comes back',
  [Math.round(bloop[0]), Math.round(bloop[bloop.length - 1]), Math.max(...bloop) > bloop[0] * 1.2],
  [Math.round(C.whistlePitch(3)), Math.round(C.whistlePitch(3)), true]);
// The change of music during a zoom: out, change, in, in that order and inside the zoom.
[0.5, 0.65, 1.6].forEach((seconds) => {
  const mix = C.zoomMix(seconds);
  check('zoom of ' + seconds + ' s: the old notes fade out, change while silent, and fade in before it ends',
    mix.down > 0 && mix.down < mix.swap && mix.swap < mix.up && mix.up < seconds, true);
});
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
