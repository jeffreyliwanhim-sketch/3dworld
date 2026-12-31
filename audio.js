export function createAudioSystem() {
  let ctx = null, master = null, windGain = null, streamGain = null, rainGain = null, noiseBuf = null;
  let ready = false, muted = false, stepTimer = 0;

  function init() {
    if (ready) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.75;
    master.connect(ctx.destination);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      d[i] = (last + 0.04 * w) / 1.04;
      last = d[i];
      d[i] *= 2.8;
    }

    const mkLoop = (freq, q, vol) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(master);
      src.start();
      return g;
    };

    windGain = mkLoop(290, 1.3, 0.13);
    streamGain = mkLoop(980, 0.75, 0.05);
    rainGain = mkLoop(2100, 0.55, 0.0);
    ready = true;
  }

  function playCoin() {
    if (!ready || muted || !ctx) return;
    const now = ctx.currentTime;
    [987.77, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.14, now + i * 0.07 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
      osc.connect(g); g.connect(master);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.28);
    });
  }

  function playStep(sprinting) {
    if (!ready || muted || !ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 540 + Math.random() * 140; f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(sprinting ? 0.2 : 0.12, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(now, Math.random() * 1.4, 0.11);
  }

    function playSplash(intensity = 1) {
    if (!ready || muted || !ctx) return;
    const now = ctx.currentTime;
    const dur = 0.45 + intensity * 0.25;

    // 1. 「嘩啦」高頻水花噪音
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1600, now);
    f.frequency.exponentialRampToValueAtTime(520, now + dur);
    f.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.45, 0.28 * intensity), now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(now, Math.random() * 0.8, dur + 0.05);

    // 2. 「咚」低頻入水悶響
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
    og.gain.setValueAtTime(0.22 * intensity, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(og); og.connect(master);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  function toggleMute() {
    muted = !muted;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.75, ctx.currentTime, 0.08);
    return muted;
  }

  function update(dt, { distToStream, isMoving, isSprinting, onGround, isRaining }) {
    if (!ready || !ctx) return;
    streamGain.gain.setTargetAtTime(Math.max(0.015, 0.3 * Math.exp(-distToStream * 0.08)), ctx.currentTime, 0.15);
    rainGain.gain.setTargetAtTime(isRaining ? 0.22 : 0.0, ctx.currentTime, 0.4);
    if (isMoving && onGround) {
      stepTimer -= dt;
      if (stepTimer <= 0) {
        playStep(isSprinting);
        stepTimer = isSprinting ? 0.3 : 0.46;
      }
    }
  }

  return { init, update, playCoin, playSplash, toggleMute };
}
