import { FLOOR_Y } from './arena';
import type { HitClass } from './motion/reaction';

/** Höchstens so viele Flecken liegen auf der Matte (die ältesten verschwinden). */
export const MAX_STAINS = 60;
const FLASH_TICKS = 8;
const GRAVITY = 0.5;
/** Höchstens so viele Nebelwolken gleichzeitig. */
const MAX_MIST = 40;
const MIST_LIFE = 22;

/** Höhe der Trefferstelle über dem Boden je Trefferart. */
export function impactY(cls: HitClass): number {
  if (cls === 'body') return 118;
  if (cls === 'low') return 48;
  return 172;
}

/** Wie viele Blutstropfen ein Treffer gibt: nur bei sehr starken Treffern (2–4), sonst 0. */
export function bloodDrops(strength: number, counter: boolean): number {
  if (strength < 5 && !(counter && strength >= 4)) return 0;
  return Math.max(2, Math.min(4, 2 + Math.floor((strength - 4) / 2)));
}

export interface Flash {
  x: number;
  y: number;
  r: number;
  life: number;
  color: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Wo der Tropfen auf der Matte landet (vor/hinter der Standlinie). */
  floor: number;
  blood: boolean;
}

/** Feiner Schweißnebel: wächst, wird blasser, fliegt in Schlagrichtung. */
export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
}

export interface Stain {
  x: number;
  y: number;
  r: number;
  rot: number;
  alpha: number;
  blood: boolean;
}

/** Treffer-Effekte: Aufprall-Blitze, Funken, fliegende Tropfen und Flecken auf der Matte. */
export class Fx {
  flashes: Flash[] = [];
  sparks: Particle[] = [];
  drops: Drop[] = [];
  stains: Stain[] = [];
  mistPuffs: Puff[] = [];

  constructor(private rnd: () => number = Math.random) {}

  get flying(): number {
    return this.drops.length;
  }

  get stainCount(): number {
    return this.stains.length;
  }

  /** Blitz und Funken an der Trefferstelle. */
  impact(x: number, y: number, strength: number, counter: boolean): void {
    const color = counter ? '#ffe36b' : '#ffffff';
    this.flashes.push({ x, y, r: Math.min(40, 14 + 3 * strength), life: FLASH_TICKS, color });
    const n = Math.min(14, 4 + Math.round(strength * 1.5));
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * Math.PI * 2;
      const sp = 2 + this.rnd() * 4;
      this.sparks.push({ x, y: y + (this.rnd() - 0.5) * 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 14 + this.rnd() * 10, color });
    }
  }

  get mistCount(): number {
    return this.mistPuffs.length;
  }

  /** Feiner Sprühnebel bei einem Treffer, in Schlagrichtung `dir`. */
  mist(x: number, y: number, dir: 1 | -1, strength: number): void {
    const n = Math.min(10, 3 + Math.round(strength));
    for (let i = 0; i < n; i++) {
      const sp = 1.2 + this.rnd() * 2.6;
      this.mistPuffs.push({ x: x + dir * this.rnd() * 6, y: y + (this.rnd() - 0.5) * 16, vx: dir * sp, vy: -0.6 + (this.rnd() - 0.5) * 1.6, r: 2 + this.rnd() * 2.5, life: MIST_LIFE - this.rnd() * 6 });
    }
    if (this.mistPuffs.length > MAX_MIST) this.mistPuffs.splice(0, this.mistPuffs.length - MAX_MIST);
  }

  drop(x: number, y: number, vx: number, vy: number, blood: boolean): void {
    this.drops.push({ x, y, vx, vy, blood, floor: FLOOR_Y - 20 + this.rnd() * 50 });
  }

  /** Einen Tick weiter; `dt` < 1 für Zeitlupe. */
  step(dt = 1): void {
    for (const f of this.flashes) f.life -= dt;
    this.flashes = this.flashes.filter((f) => f.life > 0.001);
    const drag = Math.pow(0.94, dt);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 0.25 * dt;
      s.vx *= drag;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    const dragM = Math.pow(0.9, dt);
    for (const p of this.mistPuffs) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= dragM;
      p.vy *= dragM;
      p.r += 0.45 * dt;
      p.life -= dt;
    }
    this.mistPuffs = this.mistPuffs.filter((p) => p.life > 0.001);
    const flying: Drop[] = [];
    const dragD = Math.pow(0.97, dt);
    for (const d of this.drops) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += GRAVITY * dt;
      d.vx *= dragD;
      // erst fallen lassen, dann landen (nicht schon auf dem Weg nach oben)
      if (d.vy > 0 && d.y >= d.floor) this.stain(d);
      else flying.push(d);
    }
    this.drops = flying;
  }

  private stain(d: Drop): void {
    this.stains.push({
      x: d.x, y: d.floor, r: (d.blood ? 2.5 : 2) + this.rnd() * 2.5, rot: (this.rnd() - 0.5) * 0.4,
      alpha: d.blood ? 0.75 : 0.3, blood: d.blood,
    });
    if (this.stains.length > MAX_STAINS) this.stains.splice(0, this.stains.length - MAX_STAINS);
  }

  /** Zwischen den Runden wird gewischt: Flecken werden blasser. */
  newRound(): void {
    for (const s of this.stains) s.alpha *= 0.6;
    this.stains = this.stains.filter((s) => s.alpha > 0.03);
  }

  /** Flecken auf der Matte (unter den Kämpfern zeichnen). */
  drawFloor(ctx: CanvasRenderingContext2D): void {
    for (const s of this.stains) {
      ctx.fillStyle = s.blood ? `rgba(92, 10, 12, ${s.alpha.toFixed(3)})` : `rgba(12, 6, 8, ${s.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r * 1.6, s.r * 0.45, s.rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Blitze, Funken und fliegende Tropfen (über den Kämpfern zeichnen). */
  draw(ctx: CanvasRenderingContext2D): void {
    for (const f of this.flashes) {
      const k = f.life / FLASH_TICKS;
      const r = f.r * (1.25 - 0.5 * k);
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
      g.addColorStop(0, f.color);
      g.addColorStop(0.35, f.color === '#ffffff' ? 'rgba(255,255,255,0.55)' : 'rgba(255,227,107,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = Math.min(1, k * 1.4);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.fill();
      // Strahlen
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + f.r;
        const r0 = r * 0.45;
        const r1 = r * (i % 2 ? 1.05 : 1.45);
        ctx.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0);
        ctx.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1);
      }
      ctx.stroke();
    }
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.min(1, s.life / 10);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 1.6, s.y - s.vy * 1.6);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgb(225,238,255)';
    for (const p of this.mistPuffs) {
      ctx.globalAlpha = 0.22 * (p.life / MIST_LIFE);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const d of this.drops) {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = d.blood ? '#6d0f0f' : 'rgba(210,232,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 1.4, 2.4, Math.atan2(d.vy, d.vx) + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
