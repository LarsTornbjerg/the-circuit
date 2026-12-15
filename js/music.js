// The background music: a late-night lounge tune, made in the browser with Web
// Audio (no audio files). Electric piano, a walking bass and brushed drums,
// swung.
//
// The beat never changes: drums, bass and the piano's rhythm are the same on
// every layer and never restart. The notes and the melody instrument change:
// layer 1 is high on a vibraphone, layer 2 an electric piano, layer 3 and
// further low on a soft marimba. A new layer's notes
// start on the next beat, and zooming plays a slide whistle between the layers' pitches. When a
// board's outline draws itself, notes climb like a progress bar and a pling rings.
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
  const INSTRUMENTS = ['vibes', 'piano', 'marimba'];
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

  // The sound of the board's outline drawing itself (Flow look): a progress bar
  // filling up. Soft notes climb the chord of one bar, one after another, and when the
  // lines meet a bright pling rings on the top note. `count` is how many notes
  // climb before the pling (3 to 7, depending on how long the drawing takes).
  C.fillNotes = function (layer, bar, count) {
    const bars = barsOf(layer);
    const chord = [...bars[bar % bars.length][1]].sort((a, b) => C.noteFrequency(a) - C.noteFrequency(b));
    const up = (note) => note.replace(/\d$/, (d) => Number(d) + 1);
    // The chord and its octave above, from low to high: 8 notes, always climbing.
    const climb = [...chord, ...chord.map(up)].sort((a, b) => C.noteFrequency(a) - C.noteFrequency(b));
    const n = Math.min(Math.max(count, 3), 7);
    // Evenly spread over the first 7 notes of the climb; the 8th is the pling.
    const steps = Array.from({ length: n }, (_, i) => climb[Math.round((i * 6) / (n - 1))]);
    return { steps, pling: climb[7], chord };
  };

  // When each climbing note sounds, as a fraction of the drawing (0 to 1). A note
  // sounds when the line has gone 0, 1/n, 2/n... of the way. The outline eases in and
  // out (slow at the ends, fast in the middle), and the times follow that half way, so
  // the notes bunch up a little in the middle without long silences at the ends.
  C.fillTimes = function (count) {
    const inverse = (f) => (f < 0.5 ? Math.cbrt(f / 4) : 1 - Math.cbrt(2 * (1 - f)) / 2);
    return Array.from({ length: count }, (_, i) => (inverse(i / count) + i / count) / 2);
  };

  // The sound of a zoom: a slide whistle that glides from a note of the track
  // it leaves to a note of the track it arrives in, so it feels like moving
  // between different tracks. Each layer has a centre note for the whistle (layer 1 high,
  // layer 2 in the middle, layer 3 and further out low) and the whistle uses the note of
  // the bar's chord that is nearest to it, so zooming 'in' climbs and zooming 'out' falls.
  C.WHISTLE_CENTRES = ['D5', 'F#4', 'B3'];
  C.whistlePitch = function (layer) {
    const notes = C.WHISTLE_CENTRES;
    return C.noteFrequency(notes[Math.min(Math.max(layer, 1), notes.length) - 1]);
  };

  // The whistle's note for `layer` at bar `bar` of the loop, in hertz: the chord note
  // (in any octave) nearest to the layer's centre note.
  C.whistleTarget = function (layer, bar) {
    const bars = barsOf(layer);
    const centre = C.whistlePitch(layer);
    let best = null;
    bars[bar % bars.length][1].forEach((note) => {
      const octaves = Math.round(Math.log2(centre / C.noteFrequency(note)));
      const hertz = C.noteFrequency(note) * Math.pow(2, octaves);
      if (best === null || Math.abs(Math.log(hertz / centre)) < Math.abs(Math.log(best / centre))) best = hertz;
    });
    return best;
  };

  // How the whistle's pitch moves while the camera zooms: `count` pitches in
  // hertz, evenly in time, from `from` to `to` hertz. It follows the camera
  // (C.zoomK), so the slow-motion dip of a reveal slows it too. When both
  // ends are the same note (layers that share their music: 3, 4, 5...) it makes a little
  // bloop instead, up four semitones and back, so a zoom is never silent.
  C.whistleCurve = function (from, to, direction, reveal, count) {
    const curve = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const k = C.zoomK(t, direction, reveal);
      const progress = direction === 'in' ? k : 1 - k; // 0 = the start pitch, 1 = the end pitch
      const bloop = from === to ? Math.pow(2, (4 / 12) * Math.sin(Math.PI * progress)) : 1;
      curve[i] = from * Math.pow(to / from, progress) * bloop;
    }
    return curve;
  };

  // The notes that ring when something connects: the chord of one bar of the
  // layer on screen, an octave up, climbing.
  C.chimeNotes = function (layer, bar) {
    const bars = barsOf(layer);
    return bars[bar % bars.length][1]
      .map((note) => note.replace(/\d$/, (d) => Number(d) + 1))
      .sort((a, b) => C.noteFrequency(a) - C.noteFrequency(b));
  };

  // The sounds of handling tiles: soft knocks on wood. Each knock comes `at`
  // seconds after the move, drops from `pitch` hertz, and may have a small
  // `click` on top.
  C.EFFECTS = {
    slide: [{ at: 0.1, pitch: 420, gain: 0.16, click: true }], // as the piece lands
    swap: [{ at: 0.02, pitch: 360, gain: 0.12, click: true }, { at: 0.24, pitch: 470, gain: 0.14, click: true }],
    turn: [{ at: 0, pitch: 620, gain: 0.08, click: true }, { at: 0.11, pitch: 500, gain: 0.12, click: true }],
    bump: [{ at: 0.05, pitch: 170, gain: 0.2, click: false }], // blocked or locked: dull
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
  // directly and through a short echo; the drums go straight to `master`, so
  // the beat stays crisp. `master` fades the whole music in and out.
  // Everything with a pitch (the piano, vibraphone and marimba on `bus`, and
  // the bass) passes through `tonal`, which a zoom turns down while the whistle
  // changes layers (C.zoomMix), so the old and new keys never sound together
  // and the drums play on. The whistle has its own way in, `air`.
  C.musicOutput = function (ctx) {
    const master = ctx.createGain();
    master.connect(ctx.destination);
    const tonal = ctx.createGain();
    tonal.connect(master);
    const bus = ctx.createGain();
    bus.connect(tonal);
    const air = ctx.createGain();
    air.connect(master);

    const echo = ctx.createDelay(1);
    echo.delayTime.value = stepLength(0);
    const again = ctx.createGain(); // how much of the echo echoes once more
    again.gain.value = 0.2;
    const wet = ctx.createGain(); // how loud the echo is
    wet.gain.value = 0.18;
    tonal.connect(echo);
    air.connect(echo);
    echo.connect(again);
    again.connect(echo);
    echo.connect(wet);
    wet.connect(master);

    // A second of hiss, the raw sound of the drums.
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    return { master, tonal, bus, air, noise };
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

  // One soft climbing note of the outline's fill: a short vibraphone-like ring
  // (a sine with a glint above it) at `pan` (-1 left, 1 right), `gain` loud.
  function fillNote(ctx, out, frequency, gain, pan, time) {
    const length = 0.3;
    const volume = envelope(ctx, gain, time, 0.005, length);
    oscillator(ctx, 'sine', frequency, time, length).connect(volume);
    const glint = envelope(ctx, 0.2, time, 0.003, 0.1);
    oscillator(ctx, 'sine', frequency * 4, time, 0.1).connect(glint);
    glint.connect(volume);
    if (ctx.createStereoPanner) {
      const place = ctx.createStereoPanner();
      place.pan.value = pan;
      volume.connect(place);
      place.connect(out.bus);
    } else {
      volume.connect(out.bus);
    }
  }

  // The pling at the end of the fill: a bright bell with a short knock, through
  // `air` so the crossfade of the zoom that follows doesn't cut it off.
  function pling(ctx, out, frequency, time) {
    const length = 0.8;
    const volume = envelope(ctx, 0.08, time, 0.003, length);
    oscillator(ctx, 'sine', frequency, time, length).connect(volume);
    const glint = envelope(ctx, 0.35, time, 0.002, 0.3); // the bright strike
    oscillator(ctx, 'sine', frequency * 4, time, 0.3).connect(glint);
    glint.connect(volume);
    const body = envelope(ctx, 0.18, time, 0.003, 0.5); // a second ring above, like a bell
    oscillator(ctx, 'sine', frequency * 2, time, 0.5).connect(body);
    body.connect(volume);
    volume.connect(out.air);
  }

  // The whole outline sound, lasting as long as the drawing (`seconds`): the
  // notes climb, each a little louder, swinging from left to right as the two
  // lines grow, and the pling rings as they meet.
  C.musicFill = function (ctx, out, { steps, pling: top }, time, seconds) {
    const times = C.fillTimes(steps.length);
    steps.forEach((note, i) => {
      const gain = 0.03 + (0.03 * i) / (steps.length - 1); // louder as the bar fills
      fillNote(ctx, out, C.noteFrequency(note), gain, i % 2 ? 0.5 : -0.5, time + seconds * times[i]);
    });
    pling(ctx, out, C.noteFrequency(top), time + seconds);
  };

  // The slide whistle of a zoom that takes `seconds`, gliding along `curve`
  // (C.whistleCurve). It is built like the band's own sounds so it blends in:
  // a pure sine like the vibraphone, with the vibraphone's pulse (the same 5.5
  // turns a second), a little brush-like breath, and it goes through the same
  // echo as the piano. It ends when the zoom does; the echo carries it a moment further.
  C.musicWhistle = function (ctx, out, curve, time, seconds) {
    const length = seconds + 0.02; // the zoom's length, not a tail
    const tone = oscillator(ctx, 'sine', curve[0], time, length);
    tone.frequency.setValueCurveAtTime(curve, time, seconds);
    // A faint octave above, as the bass and the vibraphone have, so small speakers carry it.
    const glint = oscillator(ctx, 'sine', curve[0] * 2, time, length);
    glint.frequency.setValueCurveAtTime(curve.map((v) => v * 2), time, seconds);
    const faint = ctx.createGain();
    faint.gain.value = 0.2;
    glint.connect(faint);
    // The pulse of the vibraphone's turning fans, and a hint of vibrato.
    const pulse = ctx.createGain();
    const fans = ctx.createGain();
    fans.gain.value = 0.25;
    oscillator(ctx, 'sine', 5.5, time, length).connect(fans);
    fans.connect(pulse.gain);
    const wobble = oscillator(ctx, 'sine', 5.5, time, length);
    const depth = ctx.createGain();
    depth.gain.value = curve[0] * 0.006;
    wobble.connect(depth);
    depth.connect(tone.frequency);
    tone.connect(pulse);
    faint.connect(pulse);
    // Breath: soft hiss let through around the pitch, following the glide.
    const hiss = ctx.createBufferSource();
    hiss.buffer = out.noise;
    hiss.loop = true; // a reveal is longer than the hiss
    const colour = ctx.createBiquadFilter();
    colour.type = 'bandpass';
    colour.Q.value = 4;
    colour.frequency.setValueAtTime(curve[0], time);
    colour.frequency.setValueCurveAtTime(curve, time, seconds);
    const air = ctx.createGain();
    air.gain.value = 0.25;
    hiss.connect(colour);
    colour.connect(air);
    hiss.start(time);
    hiss.stop(time + length);
    // One volume for both, quieter than the melody: a soft start, and it fades
    // over the last third of the zoom so it is gone as the camera stops.
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0.0001, time);
    volume.gain.linearRampToValueAtTime(0.09, time + Math.min(0.08, seconds * 0.2));
    volume.gain.setValueAtTime(0.09, time + seconds * 0.65);
    volume.gain.linearRampToValueAtTime(0.0001, time + seconds);
    pulse.connect(volume);
    air.connect(volume);
    volume.connect(out.air);
  };

  // When things happen during a zoom that takes `seconds`, in seconds from its
  // start. The old layer's notes fade out until `down`; the notes change to
  // the new layer at `swap`, while they cannot be heard; the new notes fade in
  // from `up` until the zoom ends. The whistle, loud in the middle, covers the gap.
  C.zoomMix = function (seconds) {
    const down = Math.min(0.35, seconds * 0.3);
    const up = seconds - Math.min(0.6, seconds * 0.4);
    return { down, swap: (down + up) / 2, up };
  };

  // Plays one knock from C.EFFECTS, `time` being when the move was made.
  C.musicKnock = function (ctx, out, { at, pitch, gain, click }, time) {
    const start = time + at;
    const length = 0.11;
    const body = oscillator(ctx, 'sine', pitch, start, length);
    body.frequency.exponentialRampToValueAtTime(pitch * 0.6, start + length);
    const volume = envelope(ctx, gain, start, 0.004, length);
    body.connect(volume);
    volume.connect(out.master);
    if (!click) return;
    const hiss = ctx.createBufferSource();
    hiss.buffer = out.noise;
    const colour = ctx.createBiquadFilter();
    colour.type = 'bandpass';
    colour.frequency.value = pitch * 5;
    colour.Q.value = 2;
    const tick = envelope(ctx, gain * 0.5, start, 0.002, 0.025);
    hiss.connect(colour);
    colour.connect(tick);
    tick.connect(out.master);
    hiss.start(start, Math.random() * 0.5);
    hiss.stop(start + 0.025);
  };

  // Plays one sound from C.musicStep at `time` (in the audio context's seconds).
  C.musicNote = function (ctx, out, sound, time) {
    const { voice, note, gain } = sound;
    if (voice === 'tick' || voice === 'brush') {
      drum(ctx, out, sound, time);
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
      volume.connect(out.tonal);
      return;
    }

    const play = { vibes, piano, marimba }[voice === 'lead' ? sound.instrument : 'piano'];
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

  // Marimba: a short, woody mallet note, kept quiet so it stays in the back.
  function marimba(ctx, out, frequency, gain, time) {
    const length = 0.5;
    const volume = envelope(ctx, gain * 0.8, time, 0.008, length);
    oscillator(ctx, 'sine', frequency, time, length).connect(volume);
    const knock = envelope(ctx, 0.15, time, 0.003, 0.07); // the mallet hitting the wood
    oscillator(ctx, 'sine', frequency * 4, time, 0.07).connect(knock);
    knock.connect(volume);
    volume.connect(out.bus);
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
  let swapAt = null; // during a zoom, when the notes change layer (see C.zoomMix); otherwise null
  let inPuzzle = false;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* no storage: not remembered */ }

  // Which bar of the loop sounds at `time` (in the audio context's seconds),
  // counted from the steps already booked.
  function barAt(time) {
    let s = (step + LOOP_STEPS - 1) % LOOP_STEPS; // the last booked step
    let start = nextTime - stepLength(s);
    while (start + stepLength(s) <= time) {
      start += stepLength(s);
      s = (s + 1) % LOOP_STEPS;
    }
    return Math.floor(s / STEPS_PER_BAR);
  }

  // Books the notes that are due soon. Runs many times a second.
  function book() {
    // After a hiccup, carry on from now instead of playing the missed notes at once.
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + AHEAD) {
      // New notes start on a beat. During a zoom they change at the quiet moment instead
      // (the rhythm is the same on every layer, so any step will do).
      if (swapAt === null ? step % 2 === 0 : nextTime >= swapAt) {
        layer = wanted;
        swapAt = null;
      }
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
        swapAt = null;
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

    // A zoom 'in' or 'out' has started, taking `ms` milliseconds, from layer
    // `fromLayer` to layer `toLayer`; `reveal` is true for a slow-motion reveal.
    // Silent when the sound is off.
    zoom(direction, ms, fromLayer, toLayer, reveal) {
      if (!timer) return;
      const start = ctx.currentTime + 0.01;
      const seconds = ms / 1000;
      // It leaves from a note of the chord playing now and lands on a note of the chord
      // that plays when the zoom ends, each in its own layer's track.
      const same = barsOf(fromLayer) === barsOf(toLayer);
      const leaving = C.whistleTarget(fromLayer, barAt(start));
      const arriving = same ? leaving : C.whistleTarget(toLayer, barAt(start + seconds));
      const curve = C.whistleCurve(leaving, arriving, direction, reveal, 48);
      C.musicWhistle(ctx, out, curve, start, seconds);
      // Seamless change of music: the old notes fade out, the whistle glides, the new
      // notes fade in. Layers that share their notes (3, 4, 5...) just keep playing.
      if (same) return;
      const mix = C.zoomMix(seconds);
      const level = out.tonal.gain;
      level.cancelScheduledValues(start);
      level.setValueAtTime(level.value, start);
      level.linearRampToValueAtTime(0, start + mix.down);
      level.setValueAtTime(0, start + mix.up);
      level.linearRampToValueAtTime(1, start + seconds);
      swapAt = start + mix.swap;
    },

    // The board's outline has started drawing itself and takes `ms` to close.
    fill(ms) {
      if (!timer) return;
      const seconds = ms / 1000;
      const notes = C.fillNotes(wanted, Math.floor(step / STEPS_PER_BAR), Math.round(seconds * 11));
      C.musicFill(ctx, out, notes, ctx.currentTime + 0.01, seconds);
    },

    // A move: 'slide', 'swap', 'turn' or 'bump'. Silent when the sound is off.
    effect(name) {
      if (!timer) return;
      C.EFFECTS[name].forEach((knock) => C.musicKnock(ctx, out, knock, ctx.currentTime + 0.01));
    },

    // Something connected (the old art, without the outline): the chime climbs over `spread` seconds, as the light
    // spreads along the line, starting after `delay` seconds.
    chime(delay, spread) {
      if (!timer) return;
      const notes = C.chimeNotes(wanted, Math.floor(step / STEPS_PER_BAR));
      const gap = Math.min(0.14, Math.max(0.07, spread / notes.length));
      notes.forEach((note, i) => C.musicNote(ctx, out,
        { voice: 'lead', instrument: 'vibes', note, gain: 0.08 }, ctx.currentTime + 0.01 + delay + i * gap));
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
