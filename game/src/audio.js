// Procedural WebAudio sound engine (zero external audio files).
// Synthesizes cozy foley, mechanical cranking, candle ignition, prism chimes,
// Miso's purr, ambient storm rain, and the victorious lighthouse foghorn.

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let stormNode = null;
  let stormGain = null;
  let muted = false;

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.42;
      masterGain.connect(ctx.destination);
      startStormAmbience();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx, durationSec) {
    const length = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  function startStormAmbience() {
    if (!ctx || !masterGain || stormNode) return;
    const source = ctx.createBufferSource();
    source.buffer = createNoiseBuffer(ctx, 3.0);
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.65;

    stormGain = ctx.createGain();
    stormGain.gain.value = 0.075;

    source.connect(filter);
    filter.connect(stormGain);
    stormGain.connect(masterGain);
    source.start();
    stormNode = source;
  }

  function playTone({
    freq = 440,
    endFreq = freq,
    type = 'sine',
    duration = 0.16,
    gain = 0.2,
    delay = 0,
  }) {
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain || muted) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const env = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst({ duration = 0.12, freq = 1200, gain = 0.14, delay = 0 }) {
    const audioCtx = ensureContext();
    if (!audioCtx || !masterGain || muted) return;
    const now = audioCtx.currentTime + delay;
    const src = audioCtx.createBufferSource();
    src.buffer = createNoiseBuffer(audioCtx, duration + 0.05);
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.4;
    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(env);
    env.connect(masterGain);
    src.start(now);
    src.stop(now + duration + 0.04);
  }

  const effects = {
    step() {
      playNoiseBurst({ duration: 0.055, freq: 320, gain: 0.07 });
    },
    click() {
      playTone({ freq: 520, endFreq: 680, type: 'triangle', duration: 0.07, gain: 0.12 });
    },
    pickup() {
      playTone({ freq: 440, type: 'triangle', duration: 0.12, gain: 0.18, delay: 0 });
      playTone({ freq: 554.37, type: 'triangle', duration: 0.14, gain: 0.18, delay: 0.07 });
      playTone({ freq: 659.25, type: 'sine', duration: 0.22, gain: 0.16, delay: 0.14 });
    },
    unlock() {
      playNoiseBurst({ duration: 0.08, freq: 900, gain: 0.15, delay: 0 });
      playTone({ freq: 293.66, endFreq: 220, type: 'square', duration: 0.12, gain: 0.09, delay: 0.04 });
      playTone({ freq: 587.33, type: 'triangle', duration: 0.24, gain: 0.16, delay: 0.14 });
    },
    crank(turnNumber = 1) {
      const base = 175 + turnNumber * 36;
      playTone({ freq: base, endFreq: base * 1.18, type: 'sawtooth', duration: 0.11, gain: 0.1 });
      playNoiseBurst({ duration: 0.09, freq: 650, gain: 0.12, delay: 0.05 });
      playTone({ freq: base * 1.45, type: 'triangle', duration: 0.14, gain: 0.13, delay: 0.11 });
    },
    candle(stepIndex = 1) {
      const notes = [392.0, 493.88, 587.33];
      const f = notes[Math.min(notes.length - 1, Math.max(0, stepIndex - 1))];
      playNoiseBurst({ duration: 0.09, freq: 1800, gain: 0.1 });
      playTone({ freq: f, type: 'sine', duration: 0.34, gain: 0.2, delay: 0.03 });
      playTone({ freq: f * 1.5, type: 'triangle', duration: 0.24, gain: 0.09, delay: 0.06 });
    },
    prism(stepIndex = 1) {
      const notes = [523.25, 659.25, 783.99];
      const f = notes[Math.min(notes.length - 1, Math.max(0, stepIndex - 1))];
      playTone({ freq: f, type: 'sine', duration: 0.42, gain: 0.2 });
      playTone({ freq: f * 2, type: 'sine', duration: 0.3, gain: 0.09, delay: 0.03 });
    },
    pour() {
      playNoiseBurst({ duration: 0.22, freq: 920, gain: 0.14, delay: 0 });
      playTone({ freq: 280, endFreq: 490, type: 'sine', duration: 0.28, gain: 0.13, delay: 0.04 });
    },
    error() {
      playTone({ freq: 210, endFreq: 155, type: 'sawtooth', duration: 0.2, gain: 0.12, delay: 0 });
      playTone({ freq: 165, endFreq: 120, type: 'sawtooth', duration: 0.24, gain: 0.11, delay: 0.14 });
    },
    purr() {
      playTone({ freq: 155, endFreq: 195, type: 'triangle', duration: 0.22, gain: 0.14, delay: 0 });
      playTone({ freq: 520, endFreq: 690, type: 'sine', duration: 0.16, gain: 0.11, delay: 0.06 });
    },
    radio() {
      playNoiseBurst({ duration: 0.14, freq: 1650, gain: 0.11, delay: 0 });
      playTone({ freq: 880, type: 'sine', duration: 0.07, gain: 0.08, delay: 0.05 });
    },
    door() {
      playTone({ freq: 145, endFreq: 98, type: 'triangle', duration: 0.22, gain: 0.16 });
      playNoiseBurst({ duration: 0.12, freq: 420, gain: 0.11, delay: 0.04 });
    },
    victory() {
      // Deep distant lighthouse foghorn + warm radiant triad
      playTone({ freq: 110, endFreq: 108, type: 'sawtooth', duration: 1.25, gain: 0.12, delay: 0 });
      playTone({ freq: 220, type: 'triangle', duration: 1.2, gain: 0.14, delay: 0.05 });
      playTone({ freq: 329.63, type: 'sine', duration: 0.9, gain: 0.17, delay: 0.25 });
      playTone({ freq: 440.0, type: 'sine', duration: 1.0, gain: 0.18, delay: 0.42 });
      playTone({ freq: 554.37, type: 'triangle', duration: 1.15, gain: 0.17, delay: 0.58 });
      playTone({ freq: 659.25, type: 'sine', duration: 1.35, gain: 0.2, delay: 0.76 });
    },
  };

  return {
    play(name, arg) {
      const fn = effects[name];
      if (fn) fn(arg);
    },
    setMuted(next) {
      muted = Boolean(next);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.03);
      }
      return muted;
    },
    toggleMute() {
      return this.setMuted(!muted);
    },
    isMuted() {
      return muted;
    },
    unlockAudio() {
      ensureContext();
    },
  };
}
