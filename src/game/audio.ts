import { loadSave, updateSave } from "./storage";

/**
 * All sound is synthesised with the Web Audio API – no audio files are used.
 * The context is created lazily on the first user gesture (browser autoplay rules).
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private amb: GainNode | null = null;
  private ambFilter: BiquadFilterNode | null = null;
  private drone: OscillatorNode[] = [];
  private noiseBuf: AudioBuffer | null = null;
  private enabled: boolean;
  private paused = false;
  private tension = 0;
  private root = 55;
  private note = 0;
  private lastStep = 0;
  private lastDetect = 0;

  constructor() {
    this.enabled = loadSave().sound;
  }

  get on() {
    return this.enabled;
  }

  /** Call from a click / key handler. Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      try {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.build();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setEnabled(v: boolean) {
    this.enabled = v;
    updateSave((s) => ({ ...s, sound: v }));
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(v ? 0.85 : 0, this.ctx.currentTime, 0.04);
    }
  }

  private build() {
    const c = this.ctx!;
    this.master = c.createGain();
    this.master.gain.value = this.enabled ? 0.85 : 0;
    this.master.connect(c.destination);

    this.sfx = c.createGain();
    this.sfx.gain.value = 1;
    this.sfx.connect(this.master);

    this.amb = c.createGain();
    this.amb.gain.value = 0.5;
    this.amb.connect(this.master);

    const len = c.sampleRate;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Ambient drone: two detuned saws through a slowly breathing low-pass filter.
    this.ambFilter = c.createBiquadFilter();
    this.ambFilter.type = "lowpass";
    this.ambFilter.frequency.value = 240;
    this.ambFilter.Q.value = 3;
    const pad = c.createGain();
    pad.gain.value = 0.11;
    this.ambFilter.connect(pad);
    pad.connect(this.amb);

    const o1 = c.createOscillator();
    o1.type = "sawtooth";
    o1.frequency.value = this.root;
    const o2 = c.createOscillator();
    o2.type = "sawtooth";
    o2.frequency.value = this.root * 1.007;
    const o3 = c.createOscillator();
    o3.type = "sine";
    o3.frequency.value = this.root / 2;
    o1.connect(this.ambFilter);
    o2.connect(this.ambFilter);
    o3.connect(this.ambFilter);
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(this.ambFilter.frequency);
    [o1, o2, o3, lfo].forEach((o) => o.start());
    this.drone = [o1, o2, o3];

    window.setInterval(() => this.pluck(), 440);
  }

  private pluck() {
    if (!this.ctx || !this.enabled || this.paused) return;
    if (Math.random() < 0.3) return;
    const scale = [0, 3, 7, 10, 12, 15, 19];
    const steps = [1, 1, 2, -1, 3, -2];
    this.note = (this.note + steps[Math.floor(Math.random() * steps.length)] + scale.length * 4) % scale.length;
    const f = this.root * 4 * Math.pow(2, scale[this.note] / 12);
    this.tone(f, 0.9, "triangle", 0.03 + this.tension * 0.02, 0, undefined, this.amb);
  }

  setMood(levelIndex: number) {
    const roots = [55, 49, 58.27, 46.25, 41.2];
    this.root = roots[levelIndex % roots.length];
    if (!this.ctx || this.drone.length < 3) return;
    const t = this.ctx.currentTime;
    this.drone[0].frequency.setTargetAtTime(this.root, t, 0.4);
    this.drone[1].frequency.setTargetAtTime(this.root * 1.007, t, 0.4);
    this.drone[2].frequency.setTargetAtTime(this.root / 2, t, 0.4);
  }

  setTension(v: number) {
    if (v === this.tension) return;
    this.tension = v;
    if (this.ctx && this.ambFilter) {
      this.ambFilter.frequency.setTargetAtTime(240 + v * 520, this.ctx.currentTime, 0.3);
    }
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (this.ctx && this.amb) this.amb.gain.setTargetAtTime(p ? 0.15 : 0.5, this.ctx.currentTime, 0.1);
  }

  private ready() {
    return !!this.ctx && this.enabled && this.ctx.state !== "closed";
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = "sine",
    vol = 0.15,
    delay = 0,
    endFreq?: number,
    dest?: AudioNode | null,
  ) {
    const c = this.ctx;
    if (!c || !this.enabled) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest ?? this.sfx!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(dur: number, vol: number, freq = 1200, delay = 0) {
    const c = this.ctx;
    if (!c || !this.enabled || !this.noiseBuf) return;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfx!);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  ui() {
    if (!this.ready()) return;
    this.tone(660, 0.07, "square", 0.05, 0, 990);
  }

  step() {
    if (!this.ready()) return;
    const now = performance.now();
    if (now - this.lastStep < 150) return;
    this.lastStep = now;
    this.tone(150 + Math.random() * 30, 0.06, "triangle", 0.035, 0, 90);
  }

  key() {
    if (!this.ready()) return;
    [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.14, i * 0.07));
    this.tone(2349, 0.3, "sine", 0.06, 0.2);
  }

  detect() {
    if (!this.ready()) return;
    const now = performance.now();
    if (now - this.lastDetect < 700) return;
    this.lastDetect = now;
    this.tone(420, 0.14, "sawtooth", 0.07, 0, 640);
    this.tone(640, 0.2, "sawtooth", 0.07, 0.12, 400);
  }

  damage() {
    if (!this.ready()) return;
    this.noise(0.4, 0.4, 1400);
    this.tone(220, 0.45, "sawtooth", 0.2, 0, 40);
  }

  doorOpen() {
    if (!this.ready()) return;
    this.tone(200, 0.4, "sawtooth", 0.08, 0, 900);
    this.noise(0.15, 0.12, 4000, 0.05);
    this.tone(1200, 0.2, "sine", 0.08, 0.3);
  }

  exitUnlock() {
    if (!this.ready()) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => {
      this.tone(f, 0.28, "sine", 0.12, i * 0.08);
      this.tone(f * 2, 0.2, "triangle", 0.04, i * 0.08 + 0.02);
    });
  }

  denied() {
    if (!this.ready()) return;
    this.tone(120, 0.16, "square", 0.08, 0, 70);
  }

  tick(sec: number) {
    if (!this.ready()) return;
    this.tone(sec <= 3 ? 1500 : 1000, 0.05, "square", 0.045);
  }

  levelComplete() {
    if (!this.ready()) return;
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => {
      this.tone(f, 0.3, "triangle", 0.14, [0, 0.1, 0.2, 0.3, 0.45, 0.55, 0.7][i]);
    });
  }

  gameOver() {
    if (!this.ready()) return;
    this.noise(0.6, 0.3, 2200);
    [440, 370, 311, 233].forEach((f, i) => this.tone(f, 0.4, "sawtooth", 0.1, 0.15 + i * 0.22, f * 0.7));
  }

  victory() {
    if (!this.ready()) return;
    const seq = [523, 659, 784, 1047, 1319, 1047, 1319, 1568, 2093];
    seq.forEach((f, i) => {
      this.tone(f, 0.4, "triangle", 0.13, i * 0.13);
      this.tone(f / 2, 0.4, "sine", 0.07, i * 0.13);
    });
  }
}

export const audio = new AudioEngine();
