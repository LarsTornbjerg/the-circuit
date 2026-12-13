// The background music: a late-night lounge tune, made in the browser with Web
// Audio (no audio files). Electric piano, a walking bass and brushed drums,
// swung.
//
// The beat never changes: drums, bass and the piano's rhythm are the same on
// every layer and never restart. The notes and the melody instrument change:
// layer 1 is high on a vibraphone, layer 2 an electric piano, layer 3 and
// further low on a jazz guitar. A new layer's notes
// start on the next beat, and zooming plays a soft chord that slides from
// the old notes to the new ones.
//
// menu.js starts and stops it (it only plays inside a puzzle), main.js tells it
// which layer is on screen.
window.Circuit = window.Circuit || {};

(function (C) {
  // ---- The song ----
  const BPM = 90; // beats per minute
  const BEAT = 60 / BPM; // seconds
  const STEPS_PER_BAR = 8; // two steps to a beat

  // Swing: the step on the beat lasts two thirds of it, the one after it a third.
  const stepLength = (step) => (step % 2 === 0 ? (BEAT * 2) / 3 : BEAT / 3);

  // The rhythm, the same on every layer: on which steps of a bar each part plays.
  const BASS_STEPS = [0, 2, 4, 6]; // walking: a note on every beat
  const CHORD_STEPS = [0, 3]; // the piano's chords: on 1, and just after 2
  const LEAD_STEPS = [[2, 5, 6], [4, 5, 7]]; // the melody takes turns between two shapes
  const TICK_STEPS = [0, 2, 3, 4, 6, 7]; // the ride: "ding, ding-a-ding"
  const BRUSH_STEPS = [2, 6]; // a brushed swish on 2 and 4

  // The notes, one list per layer (layer 1 first), one line per bar:
  // four bass notes | the chord | three melody notes.
  // Three versions, each with its own key and height, so that changing layers
  // is easy to hear. Layers further out than 3 keep layer 3's notes.
  const LAYERS = [
    [ // layer 1: C major, high and bright
      'D2 E2 F2 A2 | F4 A4 C5 E5 | A5 C6 A5',
      'G2 B2 D3 B2 | F4 A4 B4 E5 | D6 B5 G5',
      'C3 B2 A2 G2 | E4 G4 B4 D5 | G5 B5 C6',
      'A2 C#3 E3 C#3 | G4 Bb4 C#5 E5 | Bb5 A5 G5',
      'D2 F2 A2 C3 | F4 A4 C5 E5 | E5 G5 A5',
      'G2 F2 D2 B2 | F4 A4 B4 E5 | B5 A5 G5',
      'C2 E2 G2 B2 | E4 G4 B4 D5 | E5 G5 B5',
      'C3 A2 G2 E2 | E4 G4 A4 D5 | C6 A5 G5',
    ],
    [ // layer 2: D minor, in the middle, wistful
      'D2 E2 F2 A2 | F3 C4 E4 A4 | A4 C5 E5',
      'G2 A2 Bb2 D3 | F3 Bb3 D4 A4 | D5 Bb4 A4',
      'E2 G2 Bb2 D3 | G3 Bb3 D4 E4 | Bb4 D5 E5',
      'A2 G2 E2 C#2 | G3 Bb3 C#4 E4 | C#5 Bb4 A4',
      'D2 A2 F2 E2 | F3 C4 E4 A4 | F4 A4 C5',
      'Bb2 D3 F3 D3 | A3 D4 F4 A4 | D5 C5 A4',
      'E2 F2 G2 Bb2 | G3 Bb3 D4 E4 | G4 Bb4 D5',
      'A2 C#2 E2 G2 | G3 Bb3 C#4 F4 | E5 C#5 A4',
    ],
    [ // layer 3 and further: F sharp minor, low and dark
      'F#2 G#2 A2 C#3 | E3 G#3 A3 C#4 | C#4 E4 G#4',
      'B2 A2 F#2 D2 | D3 F#3 A3 C#4 | D4 C#4 A3',
      'G#2 B2 D3 F#3 | D3 F#3 G#3 B3 | B3 D4 F#4',
      'C#2 F2 G#2 B2 | F3 G#3 B3 D4 | F4 D4 C#4',
      'F#2 E2 D2 C#2 | E3 G#3 A3 C#4 | A3 C#4 E4',
      'D2 F#2 A2 C#3 | C#3 F#3 A3 E4 | F#4 E4 C#4',
      'G#2 A2 B2 D3 | D3 F#3 G#3 B3 | G#3 B3 D4',
      'C#3 B2 G#2 F2 | F3 G#3 B3 E4 | G#4 F4 C#4',
    ],
  ].map((bars) => bars.map((bar) => bar.split(' | ').map((part) => part.split(' '))));

  const LOOP_STEPS = LAYERS[0].length * STEPS_PER_BAR;
  const barsOf = (layer) => LAYERS[Math.min(Math.max(layer, 1), LAYERS.length) - 1];

  // Who plays the melody on each layer (the chords are always electric piano).
  const INSTRUMENTS = ['vibes', 'piano', 'guitar'];
  const instrumentOf = (layer) => INSTRUMENTS[Math.min(Math.max(layer, 1), INSTRUMENTS.length) - 1];

  C.MUSIC_LAYERS = LAYERS.length;
  C.MUSIC_LOOP_STEPS = LOOP_STEPS;

  // When a step of the loop sounds, in seconds from the loop's start.
  C.musicTime = function (step) {
    return Math.floor(step / 2) * BEAT + (step % 2 ? stepLength(0) : 0);
  };

  // The sounds that start on one step of the loop, on one layer:
  // [{ voice, note, gain }], a 'lead' with its instrument too. voice is 'bass', 'chord', 'lead', or one of the
  // drums, 'tick' and 'brush', which have no note.
  C.musicStep = function (layer, step) {
    const bars = barsOf(layer);
    const barIndex = Math.floor(step / STEPS_PER_BAR) % bars.length;
    const inBar = step % STEPS_PER_BAR;
    const [bass, chord, lead] = bars[barIndex];
    const sounds = [];
    const walk = BASS_STEPS.indexOf(inBar);
    if (walk >= 0) sounds.push({ voice: 'bass', note: bass[walk], gain: walk === 0 ? 0.24 : 0.19 });
    if (CHORD_STEPS.includes(inBar)) {
      chord.forEach((note) => sounds.push({ voice: 'chord', note, gain: inBar === 0 ? 0.04 : 0.03 }));
    }
    const hit = LEAD_STEPS[barIndex % 2].indexOf(inBar);
    if (hit >= 0) sounds.push({ voice: 'lead', instrument: instrumentOf(layer), note: lead[hit], gain: 0.11 });
    if (TICK_STEPS.includes(inBar)) sounds.push({ voice: 'tick', gain: inBar % 2 ? 0.025 : 0.04 });
    if (BRUSH_STEPS.includes(inBar)) sounds.push({ voice: 'brush', gain: 0.07 });
    return sounds;
  };

  // The sound of a zoom: a soft chord that starts on the notes of the layer
  // being left and slides into the notes of the one being arrived at (the
  // chords of one bar). The layers are lower the further out they are, so it
  // rises on the way 'in' and falls on the way 'out'.
  //   [{ voice: 'glide', from, to, semitones, gain }], lowest first
  C.zoomGlide = function (toLayer, direction, bar) {
    const chordOf = (layer) => {
      const bars = barsOf(layer);
      return [...bars[bar % bars.length][1]].sort((a, b) => C.noteFrequency(a) - C.noteFrequency(b));
    };
    const fromLayer = toLayer + (direction === 'in' ? 1 : -1); // a zoom is one layer
    const from = chordOf(fromLayer);
    const to = chordOf(toLayer);
    // Past layer 3 both ends are the same chord: start a tone away instead.
    const semitones = String(from) === String(to) ? (direction === 'in' ? -2 : 2) : 0;
    return to.map((note, i) => ({ voice: 'glide', from: from[i], to: note, semitones, gain: 0.03 }));
  };

  // A note name's pitch in hertz: 'A4' is 440. A '#' raises a note one
  // semitone and a 'b' lowers it: 'F#3', 'Bb2'.
  C.noteFrequency = function (name) {
    const semitones = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
    const [, letter, accidental, octave] = name.match(/^([A-G])([#b]?)(\d)$/);
    const fromA4 = semitones[letter] + { '#': 1, b: -1, '': 0 }[accidental] + 12 * (octave - 4);
    return 440 * Math.pow(2, fromA4 / 12);
  };

  // ---- The sound ----

  // Builds the path to the speakers. The piano goes into `bus`, which is heard
  // directly and through a short echo; bass and drums go straight to `master`,
  // so the beat stays crisp. `master` fades the whole music in and out.
  C.musicOutput = function (ctx) {
    const master = ctx.createGain();
    master.connect(ctx.destination);
    const bus = ctx.createGain();
    bus.connect(master);

    const echo = ctx.createDelay(1);
    echo.delayTime.value = stepLength(0);
    const again = ctx.createGain(); // how much of the echo echoes once more
    again.gain.value = 0.2;
    const wet = ctx.createGain(); // how loud the echo is
    wet.gain.value = 0.18;
    bus.connect(echo);
    echo.connect(again);
    again.connect(echo);
    echo.connect(wet);
    wet.connect(master);

    // A second of hiss, the raw sound of the drums.
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    return { master, bus, noise, strings: new Map() };
  };

  // A volume that rises to `gain` and dies away over `length` seconds.
  function envelope(ctx, gain, time, attack, length) {
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0.0001, time);
    volume.gain.exponentialRampToValueAtTime(gain, time + attack);
    volume.gain.exponentialRampToValueAtTime(0.0001, time + length);
    return volume;
  }

  function oscillator(ctx, type, frequency, time, length) {
    const tone = ctx.createOscillator();
    tone.type = type;
    tone.frequency.value = frequency;
    tone.start(time);
    tone.stop(time + length);
    return tone;
  }

  // Ride cymbal ('tick') or brush: hiss with only some of its pitches let through.
  function drum(ctx, out, { voice, gain }, time) {
    const brush = voice === 'brush';
    const length = brush ? 0.28 : 0.07;
    const hiss = ctx.createBufferSource();
    hiss.buffer = out.noise;
    const colour = ctx.createBiquadFilter();
    colour.type = brush ? 'bandpass' : 'highpass';
    colour.frequency.value = brush ? 2500 : 7000;
    colour.Q.value = 0.7;
    const volume = envelope(ctx, gain, time, brush ? 0.06 : 0.004, length);
    hiss.connect(colour);
    colour.connect(volume);
    volume.connect(out.master);
    hiss.start(time, Math.random() * 0.5);
    hiss.stop(time + length);
  }

  // One voice of the zoom chord: swells in, slides from one note to the other
  // while the camera moves (`seconds`), and fades away.
  function glide(ctx, out, { from, to, semitones, gain }, time, seconds) {
    const length = seconds + 0.7;
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0.0001, time);
    volume.gain.linearRampToValueAtTime(gain, time + seconds * 0.6);
    volume.gain.linearRampToValueAtTime(0.0001, time + length);
    const tone = oscillator(ctx, 'triangle', C.noteFrequency(to), time, length);
    tone.frequency.setValueAtTime(C.noteFrequency(from) * Math.pow(2, semitones / 12), time);
    tone.frequency.exponentialRampToValueAtTime(C.noteFrequency(to), time + seconds);
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 1200;
    tone.connect(soft);
    soft.connect(volume);
    volume.connect(out.bus);
  }

  // Plays one sound from C.musicStep at `time` (in the audio context's seconds).
  //   seconds - only for a 'glide': how long the slide takes
  C.musicNote = function (ctx, out, sound, time, seconds) {
    const { voice, note, gain } = sound;
    if (voice === 'tick' || voice === 'brush') {
      drum(ctx, out, sound, time);
      return;
    }
    if (voice === 'glide') {
      glide(ctx, out, sound, time, seconds);
      return;
    }
    const frequency = C.noteFrequency(note);

    if (voice === 'bass') { // a plucked double bass: short, so the beat is clear
      const length = 0.6;
      const volume = envelope(ctx, gain, time, 0.012, length);
      const tone = oscillator(ctx, 'sine', frequency, time, length);
      const edge = oscillator(ctx, 'triangle', frequency * 2, time, length); // so small speakers carry it
      const faint = ctx.createGain();
      faint.gain.value = 0.3;
      tone.connect(volume);
      edge.connect(faint);
      faint.connect(volume);
      volume.connect(out.master);
      return;
    }

    const play = { vibes, piano, guitar }[voice === 'lead' ? sound.instrument : 'piano'];
    play(ctx, out, frequency, gain, time, voice);
  };

  // Electric piano: a second tone wobbles the first one's pitch very fast,
  // strongly at the strike and then less, which gives the bell-like attack.
  function piano(ctx, out, frequency, gain, time, voice) {
    const length = voice === 'chord' ? 1.1 : 0.9;
    // The melody is turned up a little to match the other two instruments.
    const volume = envelope(ctx, voice === 'lead' ? gain * 1.35 : gain, time, 0.008, length);
    const tone = oscillator(ctx, 'sine', frequency, time, length);
    const wobble = oscillator(ctx, 'sine', frequency, time, length);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(frequency * 1.1, time);
    depth.gain.exponentialRampToValueAtTime(frequency * 0.15, time + 0.4);
    wobble.connect(depth);
    depth.connect(tone.frequency);
    tone.connect(volume);
    volume.connect(out.bus);
  }

  // Vibraphone: a clear, long ring with a high glint, pulsing gently.
  function vibes(ctx, out, frequency, gain, time) {
    const length = 1.6;
    const volume = envelope(ctx, gain, time, 0.005, length);
    oscillator(ctx, 'sine', frequency, time, length).connect(volume);
    const glint = envelope(ctx, 0.25, time, 0.004, 0.25);
    oscillator(ctx, 'sine', frequency * 4, time, 0.25).connect(glint);
    glint.connect(volume);
    const pulse = ctx.createGain(); // the vibraphone's turning fans
    const fans = ctx.createGain();
    fans.gain.value = 0.35;
    oscillator(ctx, 'sine', 5.5, time, length).connect(fans);
    fans.connect(pulse.gain);
    volume.connect(pulse);
    pulse.connect(out.bus);
  }

  // Jazz guitar: a plucked string. It starts as a burst of noise that goes
  // round and round a loop one wave long, getting smoother and quieter each
  // time, which is very much what a real string does.
  function guitar(ctx, out, frequency, gain, time) {
    const string = ctx.createBufferSource();
    string.buffer = pluckedString(ctx, out, frequency);
    const warm = ctx.createBiquadFilter(); // the mellow tone of a jazz guitar
    warm.type = 'lowpass';
    warm.frequency.value = 1600;
    const volume = ctx.createGain();
    volume.gain.value = gain * 1.7;
    string.connect(warm);
    warm.connect(volume);
    volume.connect(out.bus);
    string.start(time);
  }

  // Works out the sound of one string, once for each pitch.
  function pluckedString(ctx, out, frequency) {
    if (out.strings.has(frequency)) return out.strings.get(frequency);
    const seconds = 1.2;
    const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    const wave = Math.round(ctx.sampleRate / frequency - 0.5);
    let soft = 0; // a soft pick: the first burst is already a little smoothed
    for (let i = 0; i <= wave; i++) {
      soft = (soft + Math.random() * 2 - 1) / 2;
      samples[i] = soft * 1.6;
    }
    for (let i = wave + 1; i < samples.length; i++) {
      samples[i] = 0.498 * (samples[i - wave] + samples[i - wave - 1]);
    }
    const fade = Math.round(ctx.sampleRate * 0.1); // no click at the end
    for (let i = 0; i < fade; i++) samples[samples.length - 1 - i] *= i / fade;
    out.strings.set(frequency, buffer);
    return buffer;
  }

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
      C.musicStep(layer, step).forEach((n) => C.musicNote(ctx, out, n, nextTime));
      nextTime += stepLength(step);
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

    // A zoom 'in' or 'out' to a layer has started, taking `ms` milliseconds:
    // the chord slides for as long as that. Silent when the music is off.
    zoom(direction, toLayer, ms) {
      if (!timer) return;
      const bar = Math.floor(step / STEPS_PER_BAR);
      C.zoomGlide(toLayer, direction, bar)
        .forEach((voice) => C.musicNote(ctx, out, voice, ctx.currentTime + 0.02, ms / 1000));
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
