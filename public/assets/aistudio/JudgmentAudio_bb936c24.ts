/**
 * Procedural WebAudio synthesizer for "Heaven's Judgment" domain attack.
 * Zero external audio files; lazily unlocks on first user gesture.
 */
export interface JudgmentAudioHandles {
  unlock: () => void;
  playCharge: () => void;
  playExpand: () => void;
  playEyeOpen: (ringIndex: number) => void;
  silenceAll: () => void;
  playBeamWave: (waveIndex: number) => void;
  playImpactPillar: () => void;
  playShatter: () => void;
  dispose: () => void;
}

export function createJudgmentAudio(): JudgmentAudioHandles {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  const activeNodes: AudioNode[] = [];

  const ensureCtx = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.42;
        master.connect(ctx.destination);
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }
    return ctx;
  };

  const track = (node: AudioNode) => {
    activeNodes.push(node);
    if (activeNodes.length > 64) activeNodes.shift();
  };

  const silenceAll = () => {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0, now + 0.06);
    } catch {
      // ignore closed context
    }
  };

  const restoreMaster = () => {
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(0.42, now + 0.04);
  };

  // 1. Low rising hum + subtle heavenly harmonic sweep (0 - 1.5s)
  const playCharge = () => {
    const c = ensureCtx();
    if (!c || !master) return;
    restoreMaster();
    const now = c.currentTime;

    const oscSub = c.createOscillator();
    const oscHarm = c.createOscillator();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();

    oscSub.type = 'sawtooth';
    oscSub.frequency.setValueAtTime(48, now);
    oscSub.frequency.exponentialRampToValueAtTime(142, now + 1.48);

    oscHarm.type = 'triangle';
    oscHarm.frequency.setValueAtTime(96, now);
    oscHarm.frequency.exponentialRampToValueAtTime(420, now + 1.48);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 1.45);
    filter.Q.value = 2.6;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.38, now + 1.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.52);

    oscSub.connect(filter);
    oscHarm.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    oscSub.start(now);
    oscHarm.start(now);
    oscSub.stop(now + 1.55);
    oscHarm.stop(now + 1.55);
    track(gain);
  };

  // 2. Massive golden shockwave boom + radiant bell chord (1.5s)
  const playExpand = () => {
    const c = ensureCtx();
    if (!c || !master) return;
    restoreMaster();
    const now = c.currentTime;

    // Sub boom drop
    const sub = c.createOscillator();
    const subGain = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.95);
    subGain.gain.setValueAtTime(0.75, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    sub.connect(subGain);
    subGain.connect(master);
    sub.start(now);
    sub.stop(now + 1.3);

    // Radiant celestial fifth chord swell
    [220, 330, 440, 659.25].forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14 / (i * 0.35 + 1), now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      osc.connect(g);
      g.connect(master!);
      osc.start(now);
      osc.stop(now + 1.65);
      track(g);
    });
  };

  // 3. Crystalline chime as each eye ring opens (2.5 - 4.0s)
  const playEyeOpen = (ringIndex: number) => {
    const c = ensureCtx();
    if (!c || !master) return;
    restoreMaster();
    const now = c.currentTime;
    const notes = [523.25, 587.33, 659.25, 783.99, 987.77];
    const base = notes[ringIndex % notes.length];

    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.02, now + 0.35);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.58);
    track(g);
  };

  // 4. Rapid golden beam burst waves (5.0 - 5.65s)
  const playBeamWave = (waveIndex: number) => {
    const c = ensureCtx();
    if (!c || !master) return;
    restoreMaster();
    const now = c.currentTime;

    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    const f0 = 720 + waveIndex * 95;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(f0 * 1.1, now);
    filter.Q.value = 3.2;

    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.26);
    track(g);
  };

  // 5. Massive pillar of light impact (5.65s)
  const playImpactPillar = () => {
    const c = ensureCtx();
    if (!c || !master) return;
    restoreMaster();
    const now = c.currentTime;

    // White-noise thunder crash
    const bufLen = Math.floor(c.sampleRate * 1.1);
    const buf = c.createBuffer(1, bufLen, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.34));
    }
    const noise = c.createBufferSource();
    noise.buffer = buf;

    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 1.0);

    const ng = c.createGain();
    ng.gain.setValueAtTime(0.85, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    noise.connect(lp);
    lp.connect(ng);
    ng.connect(master);
    noise.start(now);

    // Seismic low punch
    const punch = c.createOscillator();
    const pg = c.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(135, now);
    punch.frequency.exponentialRampToValueAtTime(28, now + 0.85);
    pg.gain.setValueAtTime(0.95, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    punch.connect(pg);
    pg.connect(master);
    punch.start(now);
    punch.stop(now + 1.15);

    // Golden choir ring
    [293.66, 440, 587.33, 880].forEach((f) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      osc.connect(g);
      g.connect(master!);
      osc.start(now);
      osc.stop(now + 1.4);
    });
  };

  // 6. Crystalline glass shatter chimes as domain ends (6.5s)
  const playShatter = () => {
    const c = ensureCtx();
    if (!c || !master) return;
    restoreMaster();
    const now = c.currentTime;

    for (let i = 0; i < 9; i++) {
      const delay = i * 0.045;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      const freq = 1400 + Math.random() * 2400;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + delay + 0.35);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(0.09, now + delay + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.42);
      osc.connect(g);
      g.connect(master);
      osc.start(now + delay);
      osc.stop(now + delay + 0.45);
    }
  };

  const dispose = () => {
    activeNodes.length = 0;
    if (ctx) {
      ctx.close().catch(() => undefined);
      ctx = null;
      master = null;
    }
  };

  return {
    unlock: () => {
      ensureCtx();
    },
    playCharge,
    playExpand,
    playEyeOpen,
    silenceAll,
    playBeamWave,
    playImpactPillar,
    playShatter,
    dispose
  };
}
