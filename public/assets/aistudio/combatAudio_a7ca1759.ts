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

export function playHitImpact(damage: number, isCrit: boolean) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const weight = isCrit ? 1.5 : damage >= 80 ? 1.15 : 0.78;
  const dur = isCrit ? 0.36 : damage >= 80 ? 0.25 : 0.16;

  // 1. Deep sub-bass thump
  const osc = ctx.createOscillator();
  const subGain = ctx.createGain();
  osc.type = isCrit ? 'sawtooth' : 'triangle';
  const startFreq = isCrit ? 95 : damage >= 80 ? 115 : 145;
  const endFreq = isCrit ? 22 : 34;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

  subGain.gain.setValueAtTime(0.42 * weight, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(isCrit ? 620 : 380, now);

  osc.connect(lowpass);
  lowpass.connect(subGain);
  subGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);

  // 2. Crisp impact noise transient
  const sampleCount = Math.floor(ctx.sampleRate * 0.09);
  const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.3));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buf;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(isCrit ? 900 : 1200, now);
  bp.Q.value = 1.2;

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.28 * weight, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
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
