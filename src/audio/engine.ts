import type { Cue } from './cues';
import { PATTERNS, type Inst, type Note, type Scene } from './music';
import { VOLUME_GAIN, type Volume } from './settings';
import type { SoundSink } from './sound';

type Ctx = AudioContext;

const MUSIC_LEVEL = 0.26;
const SFX_LEVEL = 0.85;
const CROWD_LEVEL = 0.32;
const LOOKAHEAD = 0.15;

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/**
 * Ton im Browser, ganz ohne Audiodateien: Geräusche und Musik werden mit der Web-Audio-Schnittstelle erzeugt.
 * Bis zum ersten Tastendruck oder Klick bleibt alles still (Browser erlauben Ton erst danach).
 */
export class WebAudioSink implements SoundSink {
  private ac: Ctx | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private crowdGain!: GainNode;
  private noise!: AudioBuffer;
  private volume: Volume;

  private current: Scene | null = null;
  private wanted: Scene = 'title';
  private crowdWanted = 0;
  private bus: GainNode | null = null;
  private byStep: Note[][] = [];
  private stepDur = 0.2;
  private step = 0;
  private nextTime = 0;

  /** Für Browser-Tests: wie viel bisher passiert ist. */
  readonly stats = { cues: 0, notes: 0 };

  constructor(volume: Volume) {
    this.volume = volume;
  }

  get volumeLevel(): Volume {
    return this.volume;
  }

  get state(): string {
    return this.ac?.state ?? 'locked';
  }

  /** Nach einer Nutzeraktion aufrufen: legt den Audio-Kontext an bzw. weckt ihn. */
  unlock(): void {
    if (!this.ac) {
      const C = (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
        ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return;
      try {
        this.ac = new C();
      } catch {
        return;
      }
      this.build(this.ac);
    }
    if (this.ac.state === 'suspended') void this.ac.resume().catch(() => {});
  }

  setVolume(v: Volume): void {
    this.volume = v;
    if (this.ac) this.master.gain.setTargetAtTime(VOLUME_GAIN[v], this.ac.currentTime, 0.05);
  }

  cues(cs: Cue[]): void {
    const ac = this.ac;
    if (!ac || this.volume === 'aus' || ac.state !== 'running') return;
    const t = ac.currentTime + 0.005;
    // Nicht mehr als vier Geräusche auf einmal (sonst wird es Matsch)
    for (const c of cs.slice(0, 4)) {
      this.stats.cues++;
      this.play(ac, c, t);
    }
  }

  scene(s: Scene, crowd = 0): void {
    this.wanted = s;
    this.crowdWanted = crowd;
  }

  /** Einmal pro Bild aufrufen: Szene wechseln, Musik vorausplanen, Publikum nachregeln. */
  update(): void {
    const ac = this.ac;
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    if (this.wanted !== this.current) this.switchScene(ac, this.wanted);
    const crowdTarget = this.current === 'night' || this.current === 'fight' ? CROWD_LEVEL * Math.max(0.15, this.crowdWanted) : 0;
    this.crowdGain.gain.setTargetAtTime(crowdTarget, now, 0.6);
    if (!this.bus) return;
    if (this.nextTime < now - 0.25) this.nextTime = now + 0.02; // nach einer Pause nicht nachholen
    const steps = this.byStep.length;
    while (this.nextTime < now + LOOKAHEAD) {
      for (const n of this.byStep[this.step]) {
        this.stats.notes++;
        this.note(ac, this.bus, n, this.nextTime);
      }
      this.step = (this.step + 1) % steps;
      this.nextTime += this.stepDur;
    }
  }

  // ---- Aufbau ----

  private build(ac: Ctx): void {
    this.master = ac.createGain();
    this.master.gain.value = VOLUME_GAIN[this.volume];
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ac.destination);
    this.sfx = ac.createGain();
    this.sfx.gain.value = SFX_LEVEL;
    this.sfx.connect(this.master);

    const len = ac.sampleRate * 2;
    this.noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // Publikum: gefiltertes Rauschen mit langsamem Wogen
    this.crowdGain = ac.createGain();
    this.crowdGain.gain.value = 0;
    const src = ac.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 650;
    bp.Q.value = 0.6;
    const swell = ac.createGain();
    swell.gain.value = 0.8;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.23;
    const lfoAmt = ac.createGain();
    lfoAmt.gain.value = 0.25;
    lfo.connect(lfoAmt).connect(swell.gain);
    src.connect(bp).connect(swell).connect(this.crowdGain).connect(this.master);
    src.start();
    lfo.start();
  }

  private switchScene(ac: Ctx, s: Scene): void {
    const now = ac.currentTime;
    if (this.bus) {
      const old = this.bus;
      old.gain.cancelScheduledValues(now);
      old.gain.setValueAtTime(old.gain.value, now);
      old.gain.linearRampToValueAtTime(0, now + 0.8);
      setTimeout(() => old.disconnect(), 1500);
    }
    const p = PATTERNS[s];
    this.bus = ac.createGain();
    this.bus.gain.setValueAtTime(0, now);
    this.bus.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 1);
    this.bus.connect(this.master);
    this.byStep = Array.from({ length: p.steps }, () => []);
    for (const n of p.notes) this.byStep[n.step].push(n);
    this.stepDur = 60 / p.bpm / 4;
    this.step = 0;
    this.nextTime = now + 0.05;
    this.current = s;
  }

  // ---- Bausteine ----

  private env(ac: Ctx, dest: AudioNode, t: number, peak: number, attack: number, decay: number): GainNode {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(dest);
    return g;
  }

  private noiseBurst(ac: Ctx, dest: AudioNode, t: number, dur: number, type: BiquadFilterType, freq: number, q = 1, freqTo?: number): void {
    const src = ac.createBufferSource();
    src.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
    f.Q.value = q;
    src.connect(f).connect(dest);
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  private tone(ac: Ctx, dest: AudioNode, t: number, type: OscillatorType, from: number, to: number, glide: number, dur: number): void {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + glide);
    o.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private panned(ac: Ctx, pan: number): AudioNode {
    if (!ac.createStereoPanner) return this.sfx;
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.sfx);
    return p;
  }

  // ---- Geräusche ----

  private play(ac: Ctx, c: Cue, t: number): void {
    const out = this.panned(ac, c.pan);
    const v = c.power;
    switch (c.kind) {
      case 'punch':
        this.noiseBurst(ac, this.env(ac, out, t, 0.9 * v, 0.002, 0.07), t, 0.08, 'bandpass', 1700, 0.9);
        this.tone(ac, this.env(ac, out, t, 0.8 * v, 0.003, 0.12), t, 'sine', 150, 55, 0.1, 0.13);
        break;
      case 'kick':
        this.noiseBurst(ac, this.env(ac, out, t, 1 * v, 0.002, 0.1), t, 0.11, 'bandpass', 950, 0.8);
        this.tone(ac, this.env(ac, out, t, 1 * v, 0.003, 0.2), t, 'sine', 120, 42, 0.16, 0.22);
        break;
      case 'block':
        this.noiseBurst(ac, this.env(ac, out, t, 1.1 * v, 0.002, 0.08), t, 0.09, 'lowpass', 520);
        this.tone(ac, this.env(ac, out, t, 0.8 * v, 0.002, 0.06), t, 'triangle', 95, 80, 0.05, 0.07);
        break;
      case 'whiff':
        this.noiseBurst(ac, this.env(ac, out, t, 0.5 * v, 0.05, 0.14), t, 0.2, 'bandpass', 600, 1.5, 2600);
        break;
      case 'grab':
        this.noiseBurst(ac, this.env(ac, out, t, 0.75 * v, 0.01, 0.12), t, 0.14, 'lowpass', 900);
        this.noiseBurst(ac, this.env(ac, out, t + 0.09, 0.55 * v, 0.01, 0.1), t + 0.09, 0.12, 'lowpass', 700);
        break;
      case 'slam':
        this.tone(ac, this.env(ac, out, t, 1 * v, 0.004, 0.4), t, 'sine', 85, 32, 0.35, 0.42);
        this.noiseBurst(ac, this.env(ac, out, t, 0.7 * v, 0.003, 0.3), t, 0.32, 'lowpass', 320);
        break;
      case 'tap':
        for (let i = 0; i < 3; i++) this.noiseBurst(ac, this.env(ac, out, t + i * 0.15, 1.2 * v, 0.002, 0.06), t + i * 0.15, 0.07, 'bandpass', 1300, 1.2);
        break;
      case 'bell':
        this.bell(ac, t, v);
        break;
      case 'bellEnd':
        for (let i = 0; i < 3; i++) this.bell(ac, t + i * 0.32, v * 0.85);
        break;
      case 'cheer':
        this.cheer(ac, t, v);
        break;
      case 'whistle':
        this.whistle(ac, t, v);
        break;
      case 'roar':
        this.roar(ac, t, v);
        break;
      case 'ooh': {
        const g = this.env(ac, this.sfx, t, 0.9 * v * this.crowdScale(), 0.2, 1.1);
        this.noiseBurst(ac, g, t, 1.3, 'bandpass', 480, 3, 330);
        this.noiseBurst(ac, g, t, 1.3, 'bandpass', 900, 3, 650);
        break;
      }
      case 'ui':
        this.tone(ac, this.env(ac, this.sfx, t, 0.12, 0.003, 0.05), t, 'sine', 660, 660, 0, 0.06);
        break;
      case 'uiOk':
        this.tone(ac, this.env(ac, this.sfx, t, 0.14, 0.003, 0.06), t, 'sine', 660, 660, 0, 0.07);
        this.tone(ac, this.env(ac, this.sfx, t + 0.07, 0.14, 0.003, 0.09), t + 0.07, 'sine', 990, 990, 0, 0.1);
        break;
      case 'step':
        this.noiseBurst(ac, this.env(ac, out, t, 0.35 * v, 0.002, 0.035), t, 0.045, 'lowpass', 700);
        break;
      case 'shuffle':
        // Seitschritt: der Fuß schleift kurz über die Matte, dann setzt er auf
        this.noiseBurst(ac, this.env(ac, out, t, 0.45 * v, 0.02, 0.09), t, 0.11, 'bandpass', 2400, 0.8, 1300);
        this.noiseBurst(ac, this.env(ac, out, t + 0.1, 0.4 * v, 0.002, 0.04), t + 0.1, 0.05, 'lowpass', 650);
        break;
      case 'uiBack':
        this.tone(ac, this.env(ac, this.sfx, t, 0.12, 0.003, 0.1), t, 'sine', 520, 380, 0.1, 0.11);
        break;
      case 'alarm':
        // Autoalarm: zwei Töne im Wechsel, gut eine Sekunde
        for (let i = 0; i < 6; i++) {
          const f = i % 2 ? 620 : 880;
          this.tone(ac, this.env(ac, out, t + i * 0.2, 0.12 * v, 0.01, 0.18), t + i * 0.2, 'square', f, f, 0, 0.19);
        }
        break;
    }
  }

  private crowdScale(): number {
    return 0.4 + 0.6 * Math.max(0, Math.min(1, this.crowdWanted));
  }

  /** Ringglocke: unharmonische Teiltöne, langes Ausklingen. */
  private bell(ac: Ctx, t: number, v: number): void {
    const parts: [number, number][] = [[1, 0.5], [2.76, 0.28], [5.4, 0.14], [8.93, 0.07]];
    for (const [ratio, g] of parts) this.tone(ac, this.env(ac, this.sfx, t, g * v, 0.002, 1.4), t, 'sine', 640 * ratio, 640 * ratio, 0, 1.45);
  }

  private cheer(ac: Ctx, t: number, v: number): void {
    const level = 0.5 * v * this.crowdScale();
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.3);
    g.gain.setValueAtTime(level, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    g.connect(this.sfx);
    this.noiseBurst(ac, g, t, 2.4, 'bandpass', 1100, 0.7);
    this.noiseBurst(ac, g, t, 2.4, 'bandpass', 2600, 1.2);
  }

  /** Pfiffe aus dem Publikum: ein paar Leute, leicht versetzt, Pfiff hoch und runter. */
  private whistle(ac: Ctx, t: number, v: number): void {
    const n = 1 + Math.round(2 * this.crowdScale());
    for (let i = 0; i < n; i++) {
      const s = t + i * 0.18;
      const base = 1700 + i * 230;
      this.tone(ac, this.env(ac, this.sfx, s, 0.08 * v, 0.03, 0.22), s, 'sine', base, base * 1.45, 0.14, 0.24);
      this.tone(ac, this.env(ac, this.sfx, s + 0.3, 0.07 * v, 0.03, 0.4), s + 0.3, 'sine', base * 1.4, base * 0.85, 0.38, 0.42);
    }
    this.noiseBurst(ac, this.env(ac, this.sfx, t, 0.25 * v * this.crowdScale(), 0.15, 0.9), t, 1.1, 'bandpass', 380, 2.5, 260);
  }

  /** Die ganze Halle brüllt: lauter und länger als Jubel, mit tiefem Grollen. */
  private roar(ac: Ctx, t: number, v: number): void {
    const level = 0.75 * v * this.crowdScale();
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.25);
    g.gain.setValueAtTime(level, t + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    g.connect(this.sfx);
    this.noiseBurst(ac, g, t, 3.2, 'bandpass', 420, 0.9);
    this.noiseBurst(ac, g, t, 3.2, 'bandpass', 1200, 0.8);
    this.noiseBurst(ac, g, t, 3.2, 'bandpass', 2700, 1.4);
  }

  // ---- Musik ----

  private note(ac: Ctx, bus: GainNode, n: Note, t: number): void {
    const len = (n.len ?? 1) * this.stepDur;
    const v = n.vel;
    const inst: Inst = n.inst;
    switch (inst) {
      case 'kick':
        this.tone(ac, this.env(ac, bus, t, v, 0.003, 0.32), t, 'sine', 150, 45, 0.12, 0.35);
        break;
      case 'snare':
        this.noiseBurst(ac, this.env(ac, bus, t, 0.6 * v, 0.002, 0.17), t, 0.18, 'highpass', 1300);
        this.tone(ac, this.env(ac, bus, t, 0.4 * v, 0.002, 0.09), t, 'triangle', 190, 170, 0.08, 0.1);
        break;
      case 'hat':
        this.noiseBurst(ac, this.env(ac, bus, t, 0.35 * v, 0.001, 0.045), t, 0.05, 'highpass', 7200);
        break;
      case 'tom':
        this.tone(ac, this.env(ac, bus, t, v, 0.004, 0.45), t, 'sine', 115, 68, 0.3, 0.48);
        this.noiseBurst(ac, this.env(ac, bus, t, 0.3 * v, 0.002, 0.06), t, 0.07, 'lowpass', 450);
        break;
      case 'bass': {
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.6 * v, t + 0.015);
        g.gain.setTargetAtTime(0.0001, t + len * 0.8, 0.05);
        const f = ac.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 320;
        f.connect(g).connect(bus);
        this.tone(ac, f, t, 'sawtooth', midi(n.pitch ?? 33), midi(n.pitch ?? 33), 0, len + 0.3);
        break;
      }
      case 'pad': {
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.18 * v, t + Math.min(0.5, len / 3));
        g.gain.setValueAtTime(0.18 * v, t + len * 0.85);
        g.gain.linearRampToValueAtTime(0.0001, t + len + 0.4);
        const f = ac.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 850;
        f.connect(g).connect(bus);
        const hz = midi(n.pitch ?? 57);
        this.tone(ac, f, t, 'sawtooth', hz * 0.996, hz * 0.996, 0, len + 0.45);
        this.tone(ac, f, t, 'sawtooth', hz * 1.004, hz * 1.004, 0, len + 0.45);
        break;
      }
      case 'lead':
        this.tone(ac, this.env(ac, bus, t, 0.5 * v, 0.006, len + 0.3), t, 'triangle', midi(n.pitch ?? 69), midi(n.pitch ?? 69), 0, len + 0.35);
        break;
    }
  }
}
