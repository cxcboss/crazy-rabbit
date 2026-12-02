'use strict';

let AC = null;
const MIX = {last: Object.create(null), buffers: new Map(), voices: new Map()};
const MASTER_LEVEL = 0.82;
let audioRandomState = 34751;

function audioVariation() {
  audioRandomState = (Math.imul(audioRandomState, 1664525) + 1013904223) >>> 0;
  return audioRandomState / 4294967296;
}

function audio() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      MIX.master = AC.createGain();
      MIX.out = AC.createDynamicsCompressor();
      MIX.out.threshold.value = -11;
      MIX.out.knee.value = 6;
      MIX.out.ratio.value = 5;
      MIX.out.attack.value = 0.002;
      MIX.out.release.value = 0.12;
      MIX.duck = AC.createGain();
      MIX.duck.connect(MIX.master);
      for (const [name, gain] of [['effects', 0.88], ['ui', 0.73], ['music', 0]]) {
        MIX[name] = AC.createGain();
        MIX[name].gain.value = gain;
        MIX[name].connect(name === 'music' ? MIX.duck : MIX.master);
      }
      MIX.master.gain.value = SAVE.sound ? MASTER_LEVEL : 0;
      MIX.master.connect(MIX.out);
      MIX.out.connect(AC.destination);
      MIX.buffers.clear();
      MIX.last = Object.create(null);
    }
    if ((AC.state === 'suspended' || AC.state === 'interrupted') && typeof AC.resume === 'function') {
      AC.resume().catch(() => {});
    }
    syncSceneMusic();
  } catch (_) {
    AC = null;
  }
}

function stopVoices(bus) {
  for (const [voice, entry] of MIX.voices) {
    if (bus && entry.bus !== bus) continue;
    const now = AC.currentTime;
    if (entry.when > now) {
      voice.stop(entry.when);
    } else {
      entry.gain.gain.setTargetAtTime(0, now, 0.005);
      voice.stop(now + 0.028);
    }
  }
}

function soundSetting() {
  if (!AC) return;
  MIX.master.gain.setTargetAtTime(SAVE.sound ? MASTER_LEVEL : 0, AC.currentTime, 0.012);
  if (!SAVE.sound) stopVoices();
  syncSceneMusic();
}

function soundGate(name, gap, duringMenu = false) {
  if (!AC || !SAVE.sound || document.hidden || (state === 'menu' && !duringMenu)) return false;
  const now = AC.currentTime;
  if (now - (MIX.last[name] ?? -10) < gap) return false;
  MIX.last[name] = now;
  return true;
}

function duckMusic(depth = 0.62) {
  if (!AC || !SAVE.sound || !BGM.mode) return;
  const now = AC.currentTime, gain = MIX.duck.gain;
  if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
  else {
    const current = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current, now);
  }
  gain.setTargetAtTime(depth, now, 0.016);
  gain.setTargetAtTime(1, now + 0.12, 0.16);
}

function sampleBuffer(name) {
  if (MIX.buffers.has(name)) return MIX.buffers.get(name);
  const pcm = typeof RABBIT_AUDIO_PCM === 'undefined' ? null : RABBIT_AUDIO_PCM[name];
  if (!pcm) return null;
  const bytes = atob(pcm), buffer = AC.createBuffer(1, bytes.length / 2, 22050);
  const waveform = buffer.getChannelData(0);
  for (let i = 0; i < waveform.length; i++) {
    const value = bytes.charCodeAt(i * 2) | (bytes.charCodeAt(i * 2 + 1) << 8);
    waveform[i] = (value >= 32768 ? value - 65536 : value) / 32768;
  }
  MIX.buffers.set(name, buffer);
  return buffer;
}

function playSample(name, level, pitch, when, bus) {
  const buffer = sampleBuffer(name);
  if (!buffer) return;
  const src = AC.createBufferSource(), gain = AC.createGain();
  src.buffer = buffer;
  src.playbackRate.value = pitch;
  gain.gain.value = level;
  src.connect(gain);
  gain.connect(MIX[bus]);
  MIX.voices.set(src, {gain, bus, when});
  src.onended = () => {
    MIX.voices.delete(src);
    src.disconnect();
    gain.disconnect();
  };
  src.start(when);
}

const TAKES = {
  slap: ['slap1', 'slap2', 'slap3'], thump: ['thump1', 'thump2'], paw: ['paw1', 'paw2'],
  squeak: ['squeak1', 'squeak2', 'squeak3'], twang: ['twang1', 'twang2'],
  swish: ['swish1', 'swish2', 'swish3'], wood: ['wood1', 'wood2'], tin: ['tin1', 'tin2'],
  plop: ['plop1', 'plop2'], bass: ['bassA2a', 'bassA2b'], shaker: ['shaker1', 'shaker2']
};
const lastTake = Object.create(null);
function take(group) {
  const samples = TAKES[group];
  if (!samples) return group;
  const previous = lastTake[group];
  const next = previous === undefined
    ? Math.floor(audioVariation() * samples.length)
    : (previous + 1 + Math.floor(audioVariation() * (samples.length - 1))) % samples.length;
  lastTake[group] = next;
  return samples[next];
}

const pitchOf = semitones => 2 ** (semitones / 12);
function foley(group, level, pitch = 1, delay = 0, bus = 'effects') {
  playSample(take(group), level * (0.93 + audioVariation() * 0.14),
    pitch * (0.963 + audioVariation() * 0.074), AC.currentTime + delay, bus);
}

// Use the recorded pitches. The marimba and strings are labeled an octave lower in the source pack.
const INSTRUMENTS = {
  marimba: [[65, 'marimbaF3'], [72, 'marimbaC4'], [79, 'marimbaG4'], [89, 'marimbaF5']],
  piano: [[60, 'pianoC4'], [72, 'pianoC5']],
  bass: [[45.36, 'bass']],
  cello: [[60, 'celloC3']]
};
function note(instrument, midi, level, when, bus = 'music') {
  const [root, sample] = INSTRUMENTS[instrument].reduce((best, candidate) =>
    Math.abs(candidate[0] - midi) < Math.abs(best[0] - midi) ? candidate : best);
  playSample(take(sample), level, pitchOf(midi - root), when, bus);
}

function jingle(notes, instrument = 'marimba') {
  const start = AC.currentTime;
  for (const [midi, offset, gain] of notes) note(instrument, midi, gain, start + offset, 'ui');
}

const sfx = {
  foot(side, speed) {
    if (!soundGate('foot', 0.105)) return;
    const volume = 0.095 + 0.075 * clamp(speed, 0, 1);
    foley('paw', volume, side ? 1.03 : 0.91);
    if (TM === 2 || TM === 3) foley('swish', volume * 0.35, TM === 2 ? 1.08 : 0.81);
  },
  hit(power = 380, bowl = false) {
    if (!soundGate('hit', 0.062)) return;
    const force = clamp(power / 830, 0.28, 1);
    if (bowl) {
      foley('wood', 0.48 + 0.24 * force, 0.91);
      foley('plop', 0.28, 0.85, 0.045);
    } else {
      foley('slap', 0.39 + 0.43 * force, 1.11 - 0.27 * force);
    }
    if (force > 0.60 || bowl) foley('thump', 0.36 + force * 0.21, 0.9, 0.012);
    if (power > 600 || bowl) duckMusic(0.59);
  },
  wall(speed = 210) {
    if (!soundGate('wall', 0.13)) return;
    foley('wood', 0.24 + 0.35 * clamp(speed / 400, 0, 1), 0.81);
  },
  prop(material, launch) {
    if (!soundGate('prop', 0.095)) return;
    foley(material === 'cloth' ? 'swish' : material, launch ? 0.70 : 0.44, launch ? 0.88 : 1);
    if (launch) {
      duckMusic();
      foley('thump', 0.43, 0.91, 0.013);
      foley('swish', 0.35, 1.19, 0.048);
    }
  },
  shield() {
    if (soundGate('shield', 0.15)) foley('tin', 0.62, 1.15);
  },
  fly() {
    if (soundGate('fly', 0.28)) foley('squeak', 0.36, 1.12, 0.043);
  },
  boing() {
    if (!soundGate('boing', 0.16)) return;
    foley('twang', 0.70, 1.20);
    foley('plop', 0.29, 0.96, 0.018);
  },
  spin(dir) {
    if (!soundGate('spin', 0.19)) return;
    duckMusic();
    foley('swish', 0.56, dir > 0 ? 1.05 : 0.92);
    foley('rabbit', 0.53, dir > 0 ? 1.05 : 0.91, 0.037);
  },
  turnBeat(dir) {
    if (soundGate('turn', 0.15)) foley('swish', 0.37, dir > 0 ? 1.20 : 1.02);
  },
  settle() {
    if (soundGate('settle', 0.22)) foley('paw', 0.36, 0.80);
  },
  warning(boss) {
    if (!soundGate(boss ? 'boss-warning' : 'warning', 0.64)) return;
    duckMusic(0.52);
    foley('wood', boss ? 0.69 : 0.51, boss ? 0.71 : 1.08);
    foley(boss ? 'tin' : 'wood', boss ? 0.68 : 0.39, boss ? 0.81 : 1.24, 0.135);
  },
  grab() {
    if (soundGate('grab', 0.25)) foley('squeak', 0.42, 0.81);
  },
  combo(n) {
    if (!soundGate('combo', 0.26)) return;
    const root = n >= 20 ? 79 : n >= 10 ? 76 : 72;
    jingle([[root, 0, 0.49], [root + 7, 0.087, 0.55]]);
  },
  cheer() {
    if (!soundGate('cheer', 0.65)) return;
    jingle([[72, 0, 0.55], [76, 0.12, 0.54], [79, 0.22, 0.65], [84, 0.41, 0.73]]);
    jingle([[60, 0, 0.33], [72, 0.41, 0.46], [76, 0.43, 0.36]], 'piano');
    foley('squeak', 0.28, 1.04, 0.57);
  },
  over(lifted = false) {
    if (!soundGate('over', 0.65)) return;
    jingle([[69, 0, 0.51], [65, 0.19, 0.51], [60, 0.43, 0.64]], 'piano');
    foley(lifted ? 'rabbit' : 'twang', 0.42, lifted ? 0.79 : 0.83, 0.58);
  },
  coin() {
    if (!soundGate('coin', 0.105)) return;
    foley('plop', 0.43, 1.15, 0, 'ui');
    jingle([[83, 0.022, 0.22]]);
  },
  levelup() {
    if (!soundGate('level', 0.36, true)) return;
    duckMusic();
    jingle([[70, 0, 0.48], [74, 0.077, 0.47], [77, 0.164, 0.52], [82, 0.29, 0.57]]);
  },
  supply() {
    if (!soundGate('supply', 0.45)) return;
    duckMusic();
    foley('plop', 0.40, 0.79);
    jingle([[67, 0.055, 0.46], [72, 0.145, 0.53], [76, 0.244, 0.54], [79, 0.37, 0.60]]);
  },
  dash() {
    if (!soundGate('dash', 0.19)) return;
    foley('swish', 0.72, 1.63);
    foley('squeak', 0.30, 1.31, 0.055);
  },
  roll() {
    if (!soundGate('roll', 0.16)) return;
    foley('swish', 0.62, 1.14);
    foley('paw', 0.48, 0.93, 0.18);
  },
  toss(net) {
    if (!soundGate('toss', 0.15)) return;
    foley(net ? 'swish' : 'plop', 0.58, net ? 1.18 : 0.93);
  },
  reflect() {
    if (!soundGate('reflect', 0.13)) return;
    foley('wood', 0.43, 1.30);
    foley('squeak', 0.42, 1.10, 0.035);
  },
  rescue() {
    if (!soundGate('rescue', 0.36)) return;
    foley('rabbit', 0.32, 1.12);
    jingle([[74, 0, 0.46], [79, 0.094, 0.50], [86, 0.24, 0.48]]);
  },
  rage() {
    if (!soundGate('rage', 0.5)) return;
    duckMusic(.48);
    foley('thump', 0.82, 0.83);
    foley('rabbit', 0.65, 0.73, 0.085);
    jingle([[55, 0, 0.58], [67, .16, 0.56], [74, .30, 0.49]]);
  },
  laser() {
    if (!soundGate('laser', 0.4)) return;
    foley('twang', .52, 1.33);
    jingle([[72, 0, .40], [78, .07, .45], [84, .14, .49], [90, .23, .42]]);
  },
  boom() {
    if (!soundGate('boom', 0.23)) return;
    duckMusic(0.53);
    foley('thump', 0.96, 0.78);
    foley('wood', 0.43, 0.91, 0.045);
  },
  click() {
    if (soundGate('click', 0.045, true)) foley('button', 0.51, 1, 0, 'ui');
  }
};

// Eight bars. Each theme has a reply phrase so the loop doesn't repeat the same four-note pattern.
const SONGS = {
  menu:  {bpm: 95, root: 60, lead: 'piano', chords: [[0,4],[9,3],[5,4],[7,4],[0,4],[4,3],[5,4],[7,4]],
    phrases: ['1..2..3.....2.1.', '0.....1..2...1..', '2..1..0...1.....', '....1...2...1.0.']},
  city:  {bpm: 108, root: 60, lead: 'marimba', chords: [[0,4],[5,4],[2,3],[7,4],[0,4],[4,3],[5,4],[7,4]],
    phrases: ['0..1.2....1...0.', '..1..3...2.1....', '1..2..0...2.1...', '0....1..2.....1.']},
  neon:  {bpm: 100, root: 57, lead: 'marimba', chords: [[0,3],[5,3],[3,4],[7,4],[0,3],[8,4],[5,3],[7,4]],
    phrases: ['..0..2...3..1...', '1..0...2..1.....', '..2....1.2...0..', '0...1.....2..1..']},
  beach: {bpm: 112, root: 62, lead: 'marimba', chords: [[0,4],[7,4],[9,3],[5,4],[0,4],[4,3],[5,4],[7,4]],
    phrases: ['0..1..2..1.0....', '...2...3....2.1.', '0.1...2...0.....', '..1..0...2...1..']},
  snow:  {bpm: 88, root: 60, lead: 'piano', chords: [[0,4],[4,3],[5,4],[7,4],[9,3],[4,3],[5,4],[7,4]],
    phrases: ['3.....2.....1...', '..2.....0...1...', '0.....1..2......', '...1....2....0..']},
  harbor:{bpm: 116, root: 58, lead: 'piano', chords: [[0,3],[0,3],[8,4],[5,3],[0,3],[3,4],[5,3],[7,4]],
    phrases: ['0..0...2..1.....', '..2.1...0...1...', '1...2..3...2.1..', '2..1...0.....1..']},
  boss:  {bpm: 124, root: 55, lead: 'marimba', chords: [[0,3],[3,4],[5,3],[7,4],[0,3],[8,4],[5,3],[7,4]],
    phrases: ['0.0...2...1...2.', '1...2..1....0...', '0..1..2...3...2.', '..1...0...2..1..']}
};
const BGM = {mode: '', next: 0, step: 0, timer: 0, target: -1};

function bgStep(song, step, when) {
  const bar = Math.floor(step / 16) % 8, beat = step % 16;
  const [offset, third] = song.chords[bar], root = song.root + offset;
  const swing = beat % 2 ? 0.029 : 0;
  const soft = song === SONGS.menu || song === SONGS.snow;
  if (beat === 0 || beat === 8 || (!soft && beat === 14)) {
    const low = 36 + ((root - 36) % 12);
    note('bass', low + (beat === 8 ? 7 : 0), beat === 0 ? 0.36 : 0.25, when);
  }
  if (beat === 4 || beat === 12) {
    note('cello', root - 12 + (beat === 4 ? third : 7), 0.21, when + 0.013);
    note('piano', root + (beat === 4 ? 7 : third), 0.16, when + 0.037);
  }
  if (!soft && (beat === 2 || beat === 6 || beat === 10 || beat === 14)) {
    playSample(take('shaker'), beat === 6 ? 0.19 : 0.12, 1, when + 0.018, 'music');
  }
  const degree = song.phrases[(bar + Math.floor(bar / 4)) % 4][beat];
  if (degree !== '.') {
    const melody = root + 12 + [0, third, 7, 12][Number(degree)];
    note(song.lead, melody, beat === 0 ? 0.36 : 0.27, when + swing);
  }
}

function bgTick() {
  const song = SONGS[BGM.mode];
  if (!AC || !song || !SAVE.sound || document.hidden) return;
  const now = AC.currentTime, stepTime = 15 / song.bpm;
  if (BGM.next < now) BGM.next = now + 0.018;
  while (BGM.next < now + 0.15) {
    bgStep(song, BGM.step++, BGM.next);
    BGM.next += stepTime;
  }
}

function bgUpdate(mode, ducked) {
  if (!AC) return;
  if (!SAVE.sound || document.hidden) mode = '';
  if (mode !== BGM.mode) {
    clearInterval(BGM.timer);
    BGM.timer = 0;
    stopVoices('music');
    BGM.mode = mode;
    BGM.step = 0;
    BGM.next = AC.currentTime + 0.055;
    if (mode) {
      bgTick();
      BGM.timer = setInterval(bgTick, 45);
    }
  }
  const target = mode ? (ducked ? 0.14 : 0.50) : 0;
  if (target !== BGM.target) {
    BGM.target = target;
    MIX.music.gain.setTargetAtTime(target, AC.currentTime, 0.082);
  }
}
