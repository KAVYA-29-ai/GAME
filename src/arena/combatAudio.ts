let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function makeNoiseBuffer(ctx: AudioContext, dur: number, decayFactor: number): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * decayFactor));
  }
  return buf;
}

export function playHitImpact(damage: number, isCrit: boolean) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const weight = isCrit ? 1.5 : damage >= 80 ? 1.15 : 0.78;
  const dur = isCrit ? 0.42 : damage >= 80 ? 0.28 : 0.17;

  // 1. Deep sub-bass thump
  const osc = ctx.createOscillator();
  const subGain = ctx.createGain();
  osc.type = isCrit ? 'sawtooth' : 'triangle';
  const startFreq = isCrit ? 105 : damage >= 80 ? 120 : 150;
  const endFreq = isCrit ? 22 : 34;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

  subGain.gain.setValueAtTime(0.42 * weight, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(isCrit ? 680 : 400, now);

  osc.connect(lowpass);
  lowpass.connect(subGain);
  subGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);

  // 2. Crisp impact noise transient
  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 0.11, 0.28);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(isCrit ? 980 : 1350, now);
  bp.Q.value = 1.15;

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.32 * weight, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);

  // 3. Heavy hit metallic crunch overtone
  if (damage >= 80) {
    const cr = ctx.createOscillator();
    const cg = ctx.createGain();
    cr.type = 'square';
    cr.frequency.setValueAtTime(isCrit ? 320 : 210, now);
    cr.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    cg.gain.setValueAtTime(isCrit ? 0.16 : 0.09, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    cr.connect(cg);
    cg.connect(ctx.destination);
    cr.start(now);
    cr.stop(now + 0.18);
  }
}

export function playCounterImpact() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(84, now + 0.24);
  g.gain.setValueAtTime(0.24, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.setValueAtTime(860, now);
  hp.Q.value = 1.8;

  osc.connect(hp);
  hp.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.26);
}

export function playGuardThud() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(85, now + 0.11);
  g.gain.setValueAtTime(0.3, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.13);

  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 0.06, 0.35);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, now);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.2, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  noise.connect(lp);
  lp.connect(ng);
  ng.connect(ctx.destination);
  noise.start(now);
}

export function playParryClang() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Bright resonant metallic bell/blade clash harmonics (Sekiro / SF6 parry feel)
  [880, 1340, 2110, 2790].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.42);
    const amp = 0.19 / (idx + 1);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42 - idx * 0.05);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  });

  // Crisp ring transient
  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 0.08, 0.25);
  const bp = ctx.createBiquadFilter();
  bp.type = 'highpass';
  bp.frequency.setValueAtTime(2200, now);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.28, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(ctx.destination);
  noise.start(now);
}

export function playDashWhoosh() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 0.2, 0.45);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(520, now);
  bp.frequency.exponentialRampToValueAtTime(1950, now + 0.08);
  bp.frequency.exponentialRampToValueAtTime(340, now + 0.2);
  bp.Q.value = 1.6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.22, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  noise.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  noise.start(now);
}

export function playBlockBreak() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  [180, 140, 95].forEach((f, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 2.2, now + i * 0.02);
    osc.frequency.exponentialRampToValueAtTime(f * 0.35, now + 0.36);
    g.gain.setValueAtTime(0.16, now + i * 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.02);
    osc.stop(now + 0.4);
  });
}

export function playRoundHorn() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  [110, 165, 220].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(750, now);
    lp.frequency.exponentialRampToValueAtTime(280, now + 0.55);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11 / (i + 0.6), now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  });
}

export function playHeartbeat() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const beat = (offset: number, peakFreq: number, amp: number) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(peakFreq, now + offset);
    osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
    g.gain.setValueAtTime(0.001, now + offset);
    g.gain.linearRampToValueAtTime(amp, now + offset + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.18);
  };

  beat(0, 62, 0.24);
  beat(0.18, 52, 0.17);
}

export function playKoBoom() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(110, now);
  osc.frequency.exponentialRampToValueAtTime(24, now + 0.9);
  g.gain.setValueAtTime(0.55, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1.0);
}
