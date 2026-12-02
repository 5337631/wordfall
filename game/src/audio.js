// Synthesized sound, no audio files: short WebAudio blips and arpeggios.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    pick() { tone(660, 0.07, 'triangle', 0.12); },
    drop() { tone(180, 0.09, 'sine', 0.10); tone(120, 0.12, 'sine', 0.08, 0.02); },
    invalid() { tone(140, 0.22, 'sawtooth', 0.08); tone(110, 0.22, 'sawtooth', 0.07, 0.05); },
    word(long) {
      const notes = long ? [523, 659, 784, 1047] : [523, 659, 784];
      notes.forEach((n, i) => tone(n, 0.14, 'triangle', 0.14, i * 0.06));
    },
    level() {
      [392, 523, 659, 784, 1047].forEach((n, i) => tone(n, 0.16, 'square', 0.06, i * 0.07));
    },
    over() {
      [392, 330, 262, 196].forEach((n, i) => tone(n, 0.3, 'sawtooth', 0.07, i * 0.16));
    },
    hint() { tone(880, 0.1, 'sine', 0.1); tone(1175, 0.14, 'sine', 0.09, 0.08); },
  };
}
