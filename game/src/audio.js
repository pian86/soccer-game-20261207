// Synthesised WebAudio only: kick thump, whistle, crowd cheer. No audio files.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function noiseBuffer(ac, seconds) {
    const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function kick() {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(48, ac.currentTime + 0.12);
    gain.gain.setValueAtTime(0.5, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.15);
  }

  function whistle(blasts) {
    const ac = ensure();
    if (!ac || muted) return;
    const gap = 0.28;
    for (let i = 0; i < blasts; i += 1) {
      const start = ac.currentTime + i * gap;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, start);
      osc.frequency.linearRampToValueAtTime(2150, start + 0.18);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.setValueAtTime(0.12, start + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      osc.connect(gain).connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.22);
    }
  }

  function cheer() {
    const ac = ensure();
    if (!ac || muted) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, 1.6);
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.32, ac.currentTime + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 1.6);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
  }

  function setMuted(value) {
    muted = value;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { kick, whistle, cheer, setMuted, isMuted, ensure };
}
