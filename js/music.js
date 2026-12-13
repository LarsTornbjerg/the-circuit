// The background music: one calm loop, made in the browser with Web Audio (no
// audio files). Soft plucked notes over a quiet bass.
//
// The rhythm is the same on every layer and never restarts. Only the notes
// change: each layer has its own, lower in the bass and wider the further out
// the player is. A new layer's notes start on the next beat.
//
// menu.js starts and stops it (it only plays inside a puzzle), main.js tells it
// which layer is on screen.
window.Circuit = window.Circuit || {};

(function (C) {
  // ---- The song ----
  const BPM = 76; // beats per minute
  const STEP = 60 / BPM / 2; // one step is half a beat (in seconds)
  const STEPS_PER_BAR = 8;

  // The rhythm: on which steps of a bar the notes are played. The melody
  // takes turns between two bar shapes.
  const MELODY_STEPS = [[0, 3, 6], [0, 2, 5]];
  const BASS_STEPS = [0, 4];

  // The notes, one list per layer (layer 1 first), one line per bar:
  // the bass note, then the bar's three melody notes.
  // No sharps or flats anywhere, so two layers never clash while they overlap.
  const LAYERS = [
    [ // layer 1: close in, small and bright
      'A2 E5 C5 A4', 'A2 B4 C5 E5', 'F2 C5 A4 E5', 'F2 A4 C5 D5',
      'C3 E5 G5 D5', 'C3 C5 D5 E5', 'G2 D5 B4 G4', 'G2 A4 B4 D5',
    ],
    [ // layer 2: a bit lower, warmer
      'C3 G4 E4 C5', 'C3 D4 E4 G4', 'A2 E4 C4 A4', 'A2 G4 E4 D4',
      'F2 A4 F4 C5', 'F2 E4 F4 A4', 'G2 B4 G4 D4', 'G2 C4 D4 G4',
    ],
    [ // layer 3: lower again
      'D3 A4 F4 D4', 'D3 E4 F4 A4', 'G2 B3 D4 G4', 'G2 A4 G4 D4',
      'F2 C4 A3 F4', 'F2 G4 E4 C4', 'E2 B3 E4 G4', 'E2 D4 B3 A3',
    ],
    [ // layer 4: wider leaps
      'F2 A3 E4 C5', 'F2 G4 C4 A4', 'E2 G3 D4 B4', 'E2 G4 B3 E4',
      'D3 F3 C4 A4', 'D3 E4 A3 F4', 'C3 E3 B3 G4', 'G2 D4 B3 A3',
    ],
    [ // layer 5 and further: the widest, the whole world
      'F2 C4 A4 E5', 'G2 D4 B4 G5', 'A2 E4 C5 G5', 'E2 B3 G4 D5',
      'F2 A3 F4 C5', 'C3 G3 E4 G5', 'D3 F4 A4 E5', 'G2 B3 D4 B4',
    ],
  ].map((bars) => bars.map((bar) => bar.split(' ')));

  const LOOP_STEPS = LAYERS[0].length * STEPS_PER_BAR;

  C.MUSIC_LAYERS = LAYERS.length;
  C.MUSIC_LOOP_STEPS = LOOP_STEPS;

  // The notes that start on one step of the loop, on one layer:
  // [{ voice: 'pluck' or 'bass', note: 'A4', gain }]
  C.musicStep = function (layer, step) {
    const bars = LAYERS[Math.min(Math.max(layer, 1), LAYERS.length) - 1];
    const barIndex = Math.floor(step / STEPS_PER_BAR) % bars.length;
    const inBar = step % STEPS_PER_BAR;
    const [bass, ...melody] = bars[barIndex];
    const notes = [];
    // The second bass note of a bar is softer: a quiet pulse.
    if (BASS_STEPS.includes(inBar)) notes.push({ voice: 'bass', note: bass, gain: inBar === 0 ? 0.22 : 0.12 });
    const hit = MELODY_STEPS[barIndex % 2].indexOf(inBar);
    if (hit >= 0) notes.push({ voice: 'pluck', note: melody[hit], gain: hit === 0 ? 0.16 : 0.12 });
    return notes;
  };

  // A note name's pitch in hertz: 'A4' is 440.
  C.noteFrequency = function (name) {
    const semitones = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
    const fromA4 = semitones[name[0]] + 12 * (Number(name.slice(1)) - 4);
    return 440 * Math.pow(2, fromA4 / 12);
  };

  // ---- The sound ----

  // Builds the path to the speakers: notes go into `bus`, which is heard both
  // directly and through a soft echo. `master` fades the whole music in and out.
  C.musicOutput = function (ctx) {
    const master = ctx.createGain();
    master.connect(ctx.destination);
    const bus = ctx.createGain();
    bus.connect(master);

    const echo = ctx.createDelay(2);
    echo.delayTime.value = STEP * 3;
    const soften = ctx.createBiquadFilter(); // each echo is a little duller
    soften.type = 'lowpass';
    soften.frequency.value = 1400;
    const again = ctx.createGain(); // how much of the echo echoes once more
    again.gain.value = 0.35;
    const wet = ctx.createGain(); // how loud the echo is
    wet.gain.value = 0.35;
    bus.connect(echo);
    echo.connect(soften);
    soften.connect(again);
    again.connect(echo);
    soften.connect(wet);
    wet.connect(master);

    return { master, bus };
  };

  // Plays one note from C.musicStep at `time` (in the audio context's seconds).
  C.musicNote = function (ctx, out, { voice, note, gain }, time) {
    const pluck = voice === 'pluck';
    const attack = pluck ? 0.012 : 0.09; // how fast it comes
    const length = pluck ? 1.6 : 1.5; // how long it rings

    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0.0001, time);
    volume.gain.exponentialRampToValueAtTime(gain, time + attack);
    volume.gain.exponentialRampToValueAtTime(0.0001, time + length);
    volume.connect(out);

    const tone = ctx.createOscillator();
    tone.type = pluck ? 'triangle' : 'sine';
    tone.frequency.value = C.noteFrequency(note);
    tone.connect(volume);
    tone.start(time);
    tone.stop(time + length);

    if (!pluck) { // a faint octave above, so small speakers still carry the bass
      const above = ctx.createOscillator();
      const faint = ctx.createGain();
      above.type = 'triangle';
      above.frequency.value = tone.frequency.value * 2;
      faint.gain.value = 0.25;
      above.connect(faint);
      faint.connect(volume);
      above.start(time);
      above.stop(time + length);
    }
  };

  // ---- The player ----
  const MUTE_KEY = 'thread.muted'; // remembered after a reload
  const FADE = 0.6; // seconds to fade in or out
  const AHEAD = 0.2; // notes are booked this many seconds before they sound
  let ctx = null; // made on the first start: browsers need a click before that
  let out = null;
  let timer = null; // running while the music plays
  let rest = null; // suspends the audio once it has faded out
  let step = 0; // where in the loop we are
  let nextTime = 0; // when that step sounds
  let layer = 1; // the layer whose notes are playing
  let wanted = 1; // the layer on screen
  let inPuzzle = false;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* no storage: not remembered */ }

  // Books the notes that are due soon. Runs many times a second.
  function book() {
    // After a hiccup, carry on from now instead of playing the missed notes at once.
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + AHEAD) {
      if (step % 2 === 0) layer = wanted; // new notes start on a beat
      C.musicStep(layer, step).forEach((n) => C.musicNote(ctx, out.bus, n, nextTime));
      nextTime += STEP;
      step = (step + 1) % LOOP_STEPS;
    }
  }

  function fade(to) {
    const level = out.master.gain;
    level.cancelScheduledValues(ctx.currentTime);
    level.setValueAtTime(level.value, ctx.currentTime);
    level.linearRampToValueAtTime(to, ctx.currentTime + FADE);
  }

  // Starts or stops the music to match: in a puzzle, not muted, tab in view.
  function update() {
    const play = inPuzzle && !muted && !document.hidden;
    if (play) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return; // no sound in this browser: the game works without
      if (!ctx) {
        ctx = new Audio();
        out = C.musicOutput(ctx);
        out.master.gain.value = 0;
      }
      clearTimeout(rest);
      ctx.resume();
      if (!timer) {
        layer = wanted;
        step -= step % STEPS_PER_BAR; // pick up at the start of a bar
        nextTime = ctx.currentTime + 0.05;
        timer = setInterval(book, 40);
        book();
        fade(1);
      }
    } else if (timer) {
      clearInterval(timer);
      timer = null;
      fade(0);
      rest = setTimeout(() => ctx.suspend(), FADE * 1000 + 100);
    }
  }

  C.music = {
    // A puzzle is on screen (true) or the menu is (false).
    inPuzzle(on) {
      inPuzzle = on;
      update();
    },

    // The layer on screen: 1 is the deepest.
    setLayer(n) {
      wanted = n;
    },

    muted: () => muted,

    setMuted(on) {
      muted = on;
      try { localStorage.setItem(MUTE_KEY, on ? '1' : '0'); } catch (e) { /* not remembered */ }
      update();
    },
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', update);
    // Some phones pause audio by themselves (a call, a locked screen): the
    // next touch starts it again.
    document.addEventListener('pointerdown', () => { if (timer) ctx.resume(); });
  }
})(window.Circuit);
