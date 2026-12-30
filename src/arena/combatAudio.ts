let sharedCtx: AudioContext | null = null;
let sharedNoiseBuf: AudioBuffer | null = null;
let musicMasterGain: GainNode | null = null;
let musicTimer: number | null = null;
let musicPlaying = false;
let musicIntense = false;
let musicStep = 0;
let audioMuted = false;

function getCtx(allowCreate = true): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedCtx) {
    if (!allowCreate) return null;
    sharedCtx = new AudioCtor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuf;
  }
  const len = Math.floor(ctx.sampleRate * 1.5);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  sharedNoiseBuf = buf;
  return buf;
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

export function unlockAudio(): void {
  getCtx(true);
}

export function isAudioMuted(): boolean {
  return audioMuted;
}

export function setAudioMuted(nextMuted: boolean): void {
  audioMuted = nextMuted;
  if (musicMasterGain && sharedCtx) {
    const now = sharedCtx.currentTime;
    musicMasterGain.gain.cancelScheduledValues(now);
    musicMasterGain.gain.setTargetAtTime(audioMuted ? 0 : 0.24, now, 0.04);
  }
}

// ============================================================================
// PROCEDURAL DARK MYTHIC BATTLE SOUNDTRACK (TAIKO + SUB BASS + LOW BRASS)
// ============================================================================
const BASS_PATTERN_NORMAL = [
  73.42, 0, 73.42, 0, 77.78, 0, 73.42, 0,
  87.31, 0, 82.41, 0, 73.42, 0, 65.41, 0,
  73.42, 0, 73.42, 0, 98.0, 0, 87.31, 0,
  82.41, 0, 77.78, 0, 73.42, 0, 0, 0
];

const BASS_PATTERN_INTENSE = [
  73.42, 73.42, 0, 73.42, 77.78, 0, 87.31, 73.42,
  110.0, 0, 98.0, 0, 87.31, 77.78, 73.42, 0,
  73.42, 73.42, 0, 98.0, 110.0, 0, 116.54, 110.0,
  98.0, 87.31, 82.41, 77.78, 73.42, 0, 65.41, 0
];

function triggerTaiko(ctx: AudioContext, dest: AudioNode, time: number, accent = 1.0) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(118 * accent, time);
  osc.frequency.exponentialRampToValueAtTime(36, time + 0.22);
  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.46 * accent, time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.3);

  // Subtle wooden skin attack
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(620, time);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.16 * accent, time);
  ng.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
  noise.connect(lp);
  lp.connect(ng);
  ng.connect(dest);
  noise.start(time);
  noise.stop(time + 0.07);
}

function triggerWarTom(ctx: AudioContext, dest: AudioNode, time: number, pitch = 1.0) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(185 * pitch, time);
  osc.frequency.exponentialRampToValueAtTime(72 * pitch, time + 0.14);
  gain.gain.setValueAtTime(0.24, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.18);

  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1450, time);
  bp.Q.value = 1.2;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.13, time);
  ng.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(dest);
  noise.start(time);
  noise.stop(time + 0.09);
}

function triggerShaker(ctx: AudioContext, dest: AudioNode, time: number, vol = 0.06) {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(4800, time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
  noise.connect(hp);
  hp.connect(g);
  g.connect(dest);
  noise.start(time);
  noise.stop(time + 0.055);
}

function triggerBassNote(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  freq: number,
  dur: number,
  intense: boolean
) {
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  osc.type = 'sawtooth';
  sub.type = 'sine';
  osc.frequency.setValueAtTime(freq, time);
  sub.frequency.setValueAtTime(freq * 0.5, time);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(intense ? 560 : 340, time);
  lp.frequency.exponentialRampToValueAtTime(140, time + dur);
  lp.Q.value = intense ? 3.2 : 1.6;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, time);
  g.gain.linearRampToValueAtTime(intense ? 0.24 : 0.18, time + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, time + dur);

  osc.connect(lp);
  sub.connect(lp);
  lp.connect(g);
  g.connect(dest);
  osc.start(time);
  sub.start(time);
  osc.stop(time + dur + 0.02);
  sub.stop(time + dur + 0.02);
}

function triggerHornStab(ctx: AudioContext, dest: AudioNode, time: number, rootFreq: number) {
  [1, 1.5, 2].forEach((mult, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(rootFreq * mult, time);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, time);
    lp.frequency.exponentialRampToValueAtTime(980, time + 0.16);
    lp.frequency.exponentialRampToValueAtTime(240, time + 0.72);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.075 / (i + 0.8), time + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.76);
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.8);
  });
}

function scheduleMusicStep() {
  if (!musicPlaying) return;
  const ctx = getCtx(false);
  if (!ctx || !musicMasterGain) return;

  const bpm = musicIntense ? 142 : 124;
  const stepSec = 60 / bpm / 4; // 16th note duration
  const now = ctx.currentTime + 0.025;
  const s = musicStep % 32;
  const barStep = s % 16;

  // Taiko foundation
  if (barStep === 0 || barStep === 6 || barStep === 8) {
    triggerTaiko(ctx, musicMasterGain, now, barStep === 0 ? 1.1 : 0.88);
  } else if (musicIntense && (barStep === 3 || barStep === 14)) {
    triggerTaiko(ctx, musicMasterGain, now, 0.72);
  }

  // War tom / snare hits
  if (barStep === 4 || barStep === 12) {
    triggerWarTom(ctx, musicMasterGain, now, 1.0);
  } else if (barStep === 15 || (musicIntense && barStep === 10)) {
    triggerWarTom(ctx, musicMasterGain, now, 1.22);
  }

  // Crisp shaker / metallic pulse
  if (musicIntense || s % 2 === 0) {
    triggerShaker(ctx, musicMasterGain, now, s % 4 === 2 ? 0.075 : 0.042);
  }

  // Driving bass riff
  const bassFreq = (musicIntense ? BASS_PATTERN_INTENSE : BASS_PATTERN_NORMAL)[s];
  if (bassFreq > 0) {
    triggerBassNote(ctx, musicMasterGain, now, bassFreq, stepSec * (musicIntense ? 1.65 : 1.9), musicIntense);
  }

  // Heroic dark brass swell at start of every 2-bar phrase
  if (s === 0) {
    triggerHornStab(ctx, musicMasterGain, now, 146.83);
  } else if (s === 16) {
    triggerHornStab(ctx, musicMasterGain, now, musicIntense ? 155.56 : 130.81);
  }

  musicStep = (musicStep + 1) % 32;
  musicTimer = window.setTimeout(scheduleMusicStep, stepSec * 1000);
}

export function startBattleMusic(lowHp = false): void {
  const ctx = getCtx(true);
  if (!ctx) return;
  musicIntense = lowHp;
  if (!musicMasterGain) {
    musicMasterGain = ctx.createGain();
    musicMasterGain.gain.value = audioMuted ? 0 : 0.24;
    musicMasterGain.connect(ctx.destination);
  } else {
    musicMasterGain.gain.cancelScheduledValues(ctx.currentTime);
    musicMasterGain.gain.setTargetAtTime(audioMuted ? 0 : 0.24, ctx.currentTime, 0.08);
  }
  if (musicPlaying) return;
  musicPlaying = true;
  musicStep = 0;
  scheduleMusicStep();
}

export function setBattleMusicIntensity(lowHp: boolean): void {
  musicIntense = lowHp;
}

export function stopBattleMusic(): void {
  musicPlaying = false;
  if (musicTimer !== null) {
    window.clearTimeout(musicTimer);
    musicTimer = null;
  }
  if (musicMasterGain && sharedCtx) {
    const now = sharedCtx.currentTime;
    musicMasterGain.gain.cancelScheduledValues(now);
    musicMasterGain.gain.setTargetAtTime(0, now, 0.08);
  }
}

// ============================================================================
// UPGRADED COMBAT SFX (ALL HONOR GLOBAL MUTE)
// ============================================================================
export function playAttackSwipe(pitch = 1.0) {
  if (audioMuted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(760 * pitch, now);
  bp.frequency.exponentialRampToValueAtTime(210 * pitch, now + 0.16);
  bp.Q.value = 1.75;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.16, now + 0.025);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

  src.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  src.start(now);
  src.stop(now + 0.22);
}

export function playHitImpact(damage: number, isCrit: boolean) {
  if (audioMuted) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const weight = isCrit ? 1.55 : damage >= 80 ? 1.22 : damage >= 50 ? 0.96 : 0.8;
  const dur = isCrit ? 0.44 : damage >= 80 ? 0.3 : 0.18;

  // 1. Deep punchy sub-bass body slam
  const osc = ctx.createOscillator();
  const subGain = ctx.createGain();
  osc.type = isCrit ? 'sawtooth' : 'triangle';
  const startFreq = isCrit ? 118 : damage >= 80 ? 132 : 168;
  const endFreq = isCrit ? 22 : 34;
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

  subGain.gain.setValueAtTime(0.46 * weight, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(isCrit ? 760 : 460, now);

  osc.connect(lowpass);
  lowpass.connect(subGain);
  subGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);

  // 2. Crisp impact crack transient
  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 0.12, 0.26);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(isCrit ? 1180 : 1550, now);
  bp.Q.value = 1.1;

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.36 * weight, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);

  // 3. Heavy hit metallic crunch & cinematic boom tail
  if (damage >= 60 || isCrit) {
    const cr = ctx.createOscillator();
    const cg = ctx.createGain();
    cr.type = 'square';
    cr.frequency.setValueAtTime(isCrit ? 340 : 220, now);
    cr.frequency.exponentialRampToValueAtTime(52, now + 0.18);
    cg.gain.setValueAtTime(isCrit ? 0.16 : 0.09, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    cr.connect(cg);
    cg.connect(ctx.destination);
    cr.start(now);
    cr.stop(now + 0.2);

    // Subtle sub-boom ring for heavy finishers
    if (damage >= 80 || isCrit) {
      const boom = ctx.createOscillator();
      const bg = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(86, now + 0.01);
      boom.frequency.exponentialRampToValueAtTime(28, now + 0.52);
      bg.gain.setValueAtTime(isCrit ? 0.34 : 0.22, now + 0.01);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
      boom.connect(bg);
      bg.connect(ctx.destination);
      boom.start(now + 0.01);
      boom.stop(now + 0.56);
    }
  }
}

export function playLionRoar(intensity = 1.0) {
  if (audioMuted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const dur = 1.05 * intensity;

  [96, 144].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 1.15, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + dur * 0.85);
    osc.frequency.exponentialRampToValueAtTime(f * 0.5, now + dur);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = idx === 0 ? 32 : 41;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 9 * intensity;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(idx === 0 ? 480 : 920, now);
    formant.frequency.exponentialRampToValueAtTime(idx === 0 ? 220 : 410, now + dur);
    formant.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime((idx === 0 ? 0.2 : 0.12) * intensity, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(formant);
    formant.connect(gain);
    gain.connect(ctx.destination);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + dur + 0.05);
    osc.stop(now + dur + 0.05);
  });

  const n = ctx.createBufferSource();
  n.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1100, now);
  bp.frequency.exponentialRampToValueAtTime(280, now + dur);
  bp.Q.value = 0.9;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.001, now);
  ng.gain.linearRampToValueAtTime(0.24 * intensity, now + 0.1);
  ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
  n.connect(bp);
  bp.connect(ng);
  ng.connect(ctx.destination);
  n.start(now);
  n.stop(now + dur + 0.05);
}

export function playLionAwaken() {
  if (audioMuted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [110, 164.81, 220, 329.63, 440].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = i < 2 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq * 0.98, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.3);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(2600, now + 0.45);
    lp.frequency.exponentialRampToValueAtTime(650, now + 2.1);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

    osc.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 2.25);
  });
  playLionRoar(1.25);
}

export function playCounterImpact() {
  if (audioMuted) return;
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
  if (audioMuted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(85, now + 0.11);
  g.gain.setValueAtTime(0.32, now);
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
  ng.gain.setValueAtTime(0.22, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
  noise.connect(lp);
  lp.connect(ng);
  ng.connect(ctx.destination);
  noise.start(now);
}

export function playParryClang() {
  if (audioMuted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  [880, 1340, 2110, 2790].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.44);
    const amp = 0.21 / (idx + 1);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44 - idx * 0.05);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  });

  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 0.08, 0.25);
  const bp = ctx.createBiquadFilter();
  bp.type = 'highpass';
  bp.frequency.setValueAtTime(2200, now);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.3, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(ctx.destination);
  noise.start(now);
}

export function playDashWhoosh() {
  if (audioMuted) return;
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
  g.gain.setValueAtTime(0.24, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  noise.connect(bp);
  bp.connect(g);
  g.connect(ctx.destination);
  noise.start(now);
}

export function playBlockBreak() {
  if (audioMuted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  [180, 140, 95].forEach((f, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 2.2, now + i * 0.02);
    osc.frequency.exponentialRampToValueAtTime(f * 0.35, now + 0.38);
    g.gain.setValueAtTime(0.18, now + i * 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.02);
    osc.stop(now + 0.42);
  });
}

export function playRoundHorn() {
  if (audioMuted) return;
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
    lp.frequency.exponentialRampToValueAtTime(280, now + 0.58);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.13 / (i + 0.6), now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.62);
  });
}

export function playHeartbeat() {
  if (audioMuted) return;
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
  if (audioMuted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(110, now);
  osc.frequency.exponentialRampToValueAtTime(22, now + 0.96);
  g.gain.setValueAtTime(0.58, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1.04);

  // Dramatic crash burst on KO
  const noise = ctx.createBufferSource();
  noise.buffer = makeNoiseBuffer(ctx, 0.45, 0.24);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1600, now);
  lp.frequency.exponentialRampToValueAtTime(180, now + 0.45);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.32, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
  noise.connect(lp);
  lp.connect(ng);
  ng.connect(ctx.destination);
  noise.start(now);
}
