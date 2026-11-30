// 程序化声音：所有音效用 WebAudio 现场合成（噪声 + 振荡器 + 滤波包络），无外部音频文件
export class Audio {
  constructor() { this.ctx = null; this.lx = 0; this.ly = 0; this.lz = 0; this.yaw = 0; this.vol = 0.8; this.loops = {}; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(c.destination);
    // 混响：程序化脉冲响应（地下空间的长尾）
    const len = Math.floor(c.sampleRate * 2.6), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * (i < 600 ? i / 600 : 1); }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.32; this.rev.connect(rg); rg.connect(this.master);
    const nl = c.sampleRate * 2, nb = this.noiseBuf = c.createBuffer(1, nl, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
    this.startAmbient();
  }
  setVol(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  listener(x, y, z, yaw) { this.lx = x; this.ly = y; this.lz = z; this.yaw = yaw; }
  // 空间化：返回 {gain, pan}
  spat(x, y, z, range) {
    if (x === undefined) return { g: 1, p: 0, lp: 20000 };
    const dx = x - this.lx, dy = y - this.ly, dz = z - this.lz, d = Math.hypot(dx, dy, dz);
    const g = Math.max(0, 1 - d / range); const rx = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
    return { g: g * g, p: d < 0.5 ? 0 : Math.max(-1, Math.min(1, rx / (d + 2))), lp: 900 + 19000 * g * g };
  }
  out(sp, wet = 0.5) {
    const c = this.ctx, g = c.createGain(); g.gain.value = sp.g;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = sp.lp;
    let node = lp; g.connect(lp);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = sp.p; lp.connect(p); node = p; }
    node.connect(this.master); const w = c.createGain(); w.gain.value = wet; node.connect(w); w.connect(this.rev);
    return g;
  }
  noise(dest, t, dur, vol, type, f0, f1, q = 1) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
  }
  tone(dest, t, dur, vol, type, f0, f1, attack = 0.002) {
    const c = this.ctx, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  play(name, x, y, z, k = 1) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const R = { carbine: 90, scatter: 110, bolt: 35, step: 16, hit: 40, growl: 38, bite: 26, lampbreak: 45, breaker: 50, door: 60, eshot: 90, eater: 34, flare: 30, ink: 40, death: 45, land: 18, thud: 25 }[name] || 30;
    const sp = this.spat(x, y, z, R); if (sp.g <= 0.002) return;
    sp.g *= k; const t = c.currentTime;
    switch (name) {
      case 'carbine': { const d = this.out(sp, 0.55); this.noise(d, t, 0.11, 0.85, 'bandpass', 2600, 500, 0.7); this.tone(d, t, 0.09, 0.7, 'square', 210, 60); this.noise(d, t, 0.03, 0.5, 'highpass', 5000, 3000); this.tone(d, t + 0.02, 0.06, 0.15, 'triangle', 1800, 900); break; }
      case 'eshot': { const d = this.out(sp, 0.7); this.noise(d, t, 0.13, 0.7, 'bandpass', 1700, 380, 0.8); this.tone(d, t, 0.1, 0.5, 'sawtooth', 160, 50); break; }
      case 'scatter': { const d = this.out(sp, 0.8); this.noise(d, t, 0.32, 1.0, 'lowpass', 3200, 240, 0.5); this.tone(d, t, 0.22, 0.9, 'sine', 120, 34); this.noise(d, t, 0.05, 0.6, 'highpass', 4000, 2000); break; }
      case 'bolt': { const d = this.out(sp, 0.3); this.tone(d, t, 0.14, 0.5, 'triangle', 420, 110); this.noise(d, t, 0.1, 0.35, 'bandpass', 1400, 600, 2); this.tone(d, t + 0.03, 0.3, 0.12, 'sine', 1900, 2400); break; }
      case 'dry': { const d = this.out(sp, 0.1); this.noise(d, t, 0.03, 0.3, 'bandpass', 3000, 2000, 4); break; }
      case 'reload': { const d = this.out(sp, 0.2); this.noise(d, t, 0.05, 0.3, 'bandpass', 1800, 900, 3); this.noise(d, t + 0.28 * k, 0.04, 0.35, 'bandpass', 2600, 1400, 3); this.tone(d, t + 0.55 * k, 0.05, 0.25, 'square', 320, 160); break; }
      case 'step': { const d = this.out(sp, 0.35); this.noise(d, t, 0.07, 0.34, 'lowpass', 900 + Math.random() * 500, 180, 0.8); break; }
      case 'stepmetal': { const d = this.out(sp, 0.4); this.noise(d, t, 0.06, 0.3, 'bandpass', 1900 + Math.random() * 500, 800, 5); this.tone(d, t, 0.12, 0.06, 'triangle', 520 + Math.random() * 90, 480); break; }
      case 'stepwater': { const d = this.out(sp, 0.4); this.noise(d, t, 0.16, 0.34, 'bandpass', 1200, 500, 1.2); this.noise(d, t + 0.04, 0.12, 0.2, 'highpass', 3000, 2000); break; }
      case 'land': { const d = this.out(sp, 0.35); this.noise(d, t, 0.14, 0.6, 'lowpass', 600, 100); this.tone(d, t, 0.12, 0.4, 'sine', 90, 40); break; }
      case 'hit': { const d = this.out(sp, 0.2); this.noise(d, t, 0.06, 0.5, 'bandpass', 900, 300, 1.4); break; }
      case 'ric': { const d = this.out(sp, 0.4); this.tone(d, t, 0.2, 0.14, 'sine', 2400 + Math.random() * 1800, 900); this.noise(d, t, 0.04, 0.3, 'highpass', 4000, 2500); break; }
      case 'hitmark': { const d = this.out({ g: 0.6 * k, p: 0, lp: 20000 }, 0.0); this.tone(d, t, 0.05, 0.3, 'square', 1500, 1200); break; }
      case 'killmark': { const d = this.out({ g: 0.7, p: 0, lp: 20000 }, 0.1); this.tone(d, t, 0.07, 0.3, 'square', 900, 880); this.tone(d, t + 0.08, 0.14, 0.3, 'square', 1340, 1320); break; }
      case 'hurt': { const d = this.out({ g: 0.8, p: 0, lp: 20000 }, 0.1); this.noise(d, t, 0.14, 0.55, 'lowpass', 700, 150); this.tone(d, t, 0.16, 0.4, 'sine', 140, 55); break; }
      case 'growl': { const d = this.out(sp, 0.6); const f = 60 + Math.random() * 40; this.tone(d, t, 0.6, 0.4, 'sawtooth', f, f * 0.6, 0.08); this.tone(d, t, 0.6, 0.25, 'square', f * 1.51, f * 0.8, 0.1); this.noise(d, t, 0.5, 0.2, 'bandpass', 500, 220, 3); break; }
      case 'bite': { const d = this.out(sp, 0.3); this.noise(d, t, 0.09, 0.6, 'bandpass', 1500, 400, 1); this.tone(d, t, 0.1, 0.4, 'sawtooth', 190, 70); break; }
      case 'shriek': { const d = this.out(sp, 0.7); this.tone(d, t, 0.5, 0.3, 'sawtooth', 380, 1300, 0.05); this.tone(d, t, 0.5, 0.2, 'square', 392, 1250, 0.05); this.noise(d, t, 0.5, 0.2, 'bandpass', 2400, 3200, 4); break; }
      case 'death': { const d = this.out(sp, 0.6); this.tone(d, t, 0.7, 0.4, 'sawtooth', 240, 30, 0.01); this.noise(d, t, 0.6, 0.4, 'lowpass', 1400, 100); break; }
      case 'eater': { const d = this.out(sp, 0.6); for (let i = 0; i < 4; i++) this.tone(d, t + i * 0.09, 0.08, 0.2, 'sine', 900 + i * 260, 500 + i * 100); this.noise(d, t, 0.4, 0.2, 'highpass', 5000, 2500); break; }
      case 'lampbreak': { const d = this.out(sp, 0.5); this.noise(d, t, 0.22, 0.6, 'highpass', 5200, 2600); this.tone(d, t, 0.25, 0.14, 'sine', 3400, 1800); this.noise(d, t + 0.02, 0.1, 0.4, 'bandpass', 1400, 700, 2); break; }
      case 'breaker': { const d = this.out(sp, 0.8); this.noise(d, t, 0.08, 0.8, 'bandpass', 700, 240, 1.4); this.tone(d, t, 0.3, 0.6, 'sine', 70, 38); this.tone(d, t + 0.1, 0.9, 0.12, 'sawtooth', 100, 50, 0.05); break; }
      case 'door': { const d = this.out(sp, 0.6); this.noise(d, t, 1.6, 0.4, 'bandpass', 320, 260, 4); this.tone(d, t, 1.6, 0.2, 'sawtooth', 55, 62, 0.2); break; }
      case 'pick': { const d = this.out({ g: 0.7, p: 0, lp: 20000 }, 0.5); const b = 660 * k; this.tone(d, t, 0.5, 0.2, 'sine', b, b); this.tone(d, t + 0.07, 0.6, 0.16, 'sine', b * 1.5, b * 1.5); this.tone(d, t + 0.14, 0.8, 0.12, 'sine', b * 2, b * 2); break; }
      case 'tick': { const d = this.out({ g: 0.5, p: 0, lp: 20000 }, 0.1); this.tone(d, t, 0.03, 0.2, 'square', 1100 * k, 1000 * k); break; }
      case 'deny': { const d = this.out({ g: 0.6, p: 0, lp: 20000 }, 0.1); this.tone(d, t, 0.12, 0.2, 'square', 180, 140); this.tone(d, t + 0.13, 0.14, 0.2, 'square', 140, 110); break; }
      case 'ui': { const d = this.out({ g: 0.5, p: 0, lp: 20000 }, 0.2); this.tone(d, t, 0.07, 0.16, 'triangle', 760, 980); break; }
      case 'pulse': { const d = this.out({ g: 0.8, p: 0, lp: 20000 }, 0.9); this.tone(d, t, 0.9, 0.35, 'sine', 1400, 280, 0.004); this.tone(d, t, 0.05, 0.4, 'square', 240, 100); this.noise(d, t, 0.05, 0.4, 'bandpass', 2000, 800, 2); break; }
      case 'flare': { const d = this.out(sp, 0.3); this.noise(d, t, 0.9, 0.3, 'highpass', 2600, 5200); this.tone(d, t, 0.2, 0.12, 'sawtooth', 300, 900); break; }
      case 'ink': { const d = this.out(sp, 0.8); this.noise(d, t, 0.8, 0.7, 'lowpass', 900, 60); this.tone(d, t, 0.9, 0.5, 'sine', 80, 26); break; }
      case 'stim': { const d = this.out({ g: 0.6, p: 0, lp: 20000 }, 0.2); this.noise(d, t, 0.25, 0.2, 'highpass', 6000, 3000); this.tone(d, t + 0.1, 0.5, 0.12, 'sine', 440, 880, 0.1); break; }
      case 'lantern': { const d = this.out({ g: 0.5, p: 0, lp: 20000 }, 0.1); this.noise(d, t, 0.03, 0.4, 'bandpass', 2400, 1600, 5); break; }
      case 'eyeclose': { const d = this.out({ g: 1, p: 0, lp: 20000 }, 1.0); this.tone(d, t, 5.5, 0.4, 'sawtooth', 110, 36, 0.8); this.tone(d, t, 5.5, 0.3, 'sine', 55, 27, 0.5); this.noise(d, t, 6, 0.25, 'bandpass', 300, 90, 2); this.tone(d, t + 0.1, 3.5, 0.08, 'sine', 880, 220, 1.2); break; }
      case 'eyeopen': { const d = this.out({ g: 1, p: 0, lp: 20000 }, 1.0); this.tone(d, t, 5, 0.26, 'sawtooth', 48, 130, 1.0); this.tone(d, t, 5.5, 0.14, 'sine', 196, 392, 1.5); this.tone(d, t + 0.4, 5, 0.1, 'sine', 294, 588, 1.5); this.noise(d, t, 5, 0.16, 'highpass', 1500, 7000); break; }
      case 'extract': { const d = this.out({ g: 0.9, p: 0, lp: 20000 }, 0.9); for (let i = 0; i < 5; i++) this.tone(d, t + i * 0.14, 1.4, 0.16, 'sine', 330 * Math.pow(1.335, i), 330 * Math.pow(1.335, i), 0.02); break; }
      case 'fail': { const d = this.out({ g: 0.9, p: 0, lp: 20000 }, 0.9); this.tone(d, t, 2.4, 0.4, 'sawtooth', 160, 30, 0.02); this.tone(d, t, 2.4, 0.3, 'sine', 80, 24); break; }
      case 'thud': { const d = this.out(sp, 0.4); this.noise(d, t, 0.12, 0.6, 'lowpass', 500, 90); break; }
      case 'burn': { const d = this.out(sp, 0.3); this.noise(d, t, 0.3, 0.2, 'highpass', 3600, 6000); break; }
      default: break;
    }
  }
  // 环境底噪：低频轰鸣 + 风声，随明暗 / 危险度变化
  startAmbient() {
    const c = this.ctx;
    const mk = (type, f, q, vol) => { const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = vol; s.connect(fl); fl.connect(g); g.connect(this.master); g.connect(this.rev); s.start(); return { g, fl }; };
    this.loops.rumble = mk('lowpass', 90, 0.7, 0.2); this.loops.wind = mk('bandpass', 420, 1.6, 0.03);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 41; const og = c.createGain(); og.gain.value = 0.05; o.connect(og); og.connect(this.master); o.start(); this.loops.hum = { g: og, o };
    const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = 61.5; const og2 = c.createGain(); og2.gain.value = 0.0; o2.connect(og2); og2.connect(this.master); og2.connect(this.rev); o2.start(); this.loops.dread = { g: og2, o: o2 };
    this.hbT = 0;
  }
  ambient(dt, eye, danger, lowHp, under) {
    const c = this.ctx; if (!c || !this.loops.wind) return; const t = c.currentTime;
    this.loops.wind.g.gain.setTargetAtTime(0.02 + (1 - eye) * 0.05, t, 0.8); this.loops.wind.fl.frequency.setTargetAtTime(under ? 240 : 420 + Math.sin(t * 0.21) * 120, t, 0.5);
    this.loops.dread.g.gain.setTargetAtTime((1 - eye) * 0.035 + danger * 0.06, t, 0.6); this.loops.dread.o.frequency.setTargetAtTime(61.5 + danger * 7 + Math.sin(t * 0.5) * 1.5, t, 0.3);
    this.loops.hum.g.gain.setTargetAtTime(0.03 + eye * 0.03, t, 1);
    if (lowHp > 0) { this.hbT -= dt; if (this.hbT <= 0) { this.hbT = 0.95 - lowHp * 0.35; const d = this.out({ g: 0.5 + lowHp * 0.4, p: 0, lp: 400 }, 0); this.tone(d, t, 0.12, 0.8, 'sine', 62, 38); this.tone(d, t + 0.17, 0.12, 0.6, 'sine', 56, 34); } }
  }
}
