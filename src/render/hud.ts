import { INSIDE } from '../sim/grapple';
import { atRopes } from '../sim/standup';
import { venueOf } from '../sim/venue';
import { labelColor, shade } from './color';
import type { FigureLook } from './figure';
import { drawPortrait } from './portrait';
import { POSITIONS, availableSub, defenseZoneStart } from '../sim/ground';
import { SUBMISSIONS } from '../sim/submission';
import type { Fighter, Match, Side } from '../sim/types';
import { VIEW_W } from './arena';

export const FONT = 'Impact, "Arial Black", "Helvetica Neue", sans-serif';
const UI = '"Helvetica Neue", Arial, sans-serif';

export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string,
  align: CanvasTextAlign = 'center', font = FONT, stroke = true): void {
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (stroke) {
    ctx.lineWidth = Math.max(3, size / 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineJoin = 'round';
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** Balken mit Verlauf, Glanzkante und Rahmen; `ghost` zeigt hell, was gerade verloren ging. */
function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, v: number, color: string, rightToLeft: boolean, ghost?: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  const well = ctx.createLinearGradient(0, y, 0, y + h);
  well.addColorStop(0, '#1a1416');
  well.addColorStop(1, '#2e2629');
  ctx.fillStyle = well;
  ctx.fillRect(x, y, w, h);
  const draw = (val: number, c: string | CanvasGradient) => {
    const fw = (w * Math.max(0, Math.min(100, val))) / 100;
    ctx.fillStyle = c;
    if (rightToLeft) ctx.fillRect(x + w - fw, y, fw, h);
    else ctx.fillRect(x, y, fw, h);
  };
  if (ghost !== undefined && ghost > v) draw(ghost, 'rgba(255,255,255,0.55)');
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, shade(color, 1.25));
  fill.addColorStop(0.55, color);
  fill.addColorStop(1, shade(color, 0.6));
  draw(v, fill);
  // Glanzkante oben
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x, y + 1, w, Math.max(1, h * 0.22));
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
}

export interface HudState {
  ghostHealth: [number, number];
  names: [string, string];
  /** Aussehen beider Kämpfer fürs Porträt (Schwellungen); ohne diese Angabe kein Porträt. */
  looks?: [FigureLook, FigureLook];
}

/** Porträt-Kreis oben links (rechts gespiegelt). */
const PORTRAIT = { x: 72, y: 58, r: 30 };
/** So weit rücken die Balken für das Porträt nach innen. */
const INSET = 72;
/** Lebensbalken neben dem Porträt: endet mit Abstand vor der Rundenuhr (578). */
const HEALTH_W = 438;

export function newHudState(names: [string, string]): HudState {
  return { ghostHealth: [100, 100], names };
}

function fighterPanel(ctx: CanvasRenderingContext2D, f: Fighter, name: string, ghost: number, look?: FigureLook): void {
  const left = f.side === 0;
  const inset = look ? INSET : 0;
  const hw = look ? HEALTH_W : 470;
  const x = left ? 40 + inset : VIEW_W - 40 - inset - hw;
  const ax = left ? 40 + inset : VIEW_W - 40 - inset;
  const align: CanvasTextAlign = left ? 'left' : 'right';
  if (look) drawPortrait(ctx, left ? PORTRAIT.x : VIEW_W - PORTRAIT.x, PORTRAIT.y, PORTRAIT.r, look, left ? 1 : -1);
  text(ctx, `${name}`, ax, 26, 26, '#ffffff', align);
  text(ctx, f.style.name.toUpperCase(), left ? ax + ctx.measureText(name).width + 14 : ax - ctx.measureText(name).width - 14, 28, 18, labelColor(f.colors), align);
  bar(ctx, x, 46, hw, 22, f.health, f.health > 30 ? '#e53935' : '#ff7043', !left, ghost);
  bar(ctx, left ? x : x + hw - 300, 74, 300, 9, f.stamina, f.stamina > 25 ? '#fdd835' : '#8d6e63', !left);
  // Benommenheit
  if (f.daze > 5) {
    bar(ctx, left ? x : x + hw - 160, 89, 160, 6, f.daze, f.daze > 70 ? '#ab47bc' : '#7e57c2', !left);
  }
  // Niederschläge
  for (let i = 0; i < f.knockdowns; i++) {
    const cx = left ? x + 330 + i * 18 : x + hw - 330 - i * 18;
    ctx.fillStyle = '#ffca28';
    ctx.beginPath();
    ctx.arc(cx, 79, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function clock(ticks: number): string {
  const s = Math.max(0, Math.ceil(ticks / 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawHud(ctx: CanvasRenderingContext2D, m: Match, hud: HudState, player: Side): void {
  for (const f of m.fighters) {
    hud.ghostHealth[f.side] = Math.max(f.health, hud.ghostHealth[f.side] - 0.25);
    fighterPanel(ctx, f, hud.names[f.side], hud.ghostHealth[f.side], hud.looks?.[f.side]);
  }
  // Runde und Zeit
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(VIEW_W / 2 - 62, 14, 124, 74);
  text(ctx, clock(m.config.roundTicks - m.roundTicks), VIEW_W / 2, 44, 40, '#ffffff');
  text(ctx, `RUNDE ${m.round}/${m.config.rounds}`, VIEW_W / 2, 76, 15, '#bdbdbd', 'center', UI, false);

  const you = (s: Side) => (s === player ? 'DU' : 'GEGNER');
  if ((m.phase === 'ground' || m.phase === 'submission') && m.ground) {
    const g = m.ground;
    const pos = POSITIONS[g.position];
    const label = `${pos.name.toUpperCase()} – ${you(g.top)} OBEN`;
    ctx.font = `22px ${FONT}`;
    const w = ctx.measureText(label).width + 40;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(VIEW_W / 2 - w / 2, 104, w, 36);
    ctx.strokeStyle = g.top === player ? '#66bb6a' : '#ef5350';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_W / 2 - w / 2, 104, w, 36);
    text(ctx, label, VIEW_W / 2, 123, 22, '#ffffff');
    if (m.phase === 'ground') drawPressure(ctx, m, player);
    if (g.pending && m.phase === 'ground') drawPending(ctx, m, player);
  }
  if (m.phase === 'clinch' && m.clinch) drawClinchBar(ctx, m, player);
  if (m.phase === 'submission' && m.submission) drawStruggle(ctx, m, player);
  if (m.phase === 'knockdown' && m.knockdown && m.knockdown.downed !== player) {
    text(ctx, 'I: NACHSETZEN', VIEW_W / 2, 170, 26, '#ffca28');
  }
}

const BAR_W = 240;

/** Schmaler Balken, der sich von der Mitte zu einer Seite füllt (v von −1 bis 1, Minus = links). */
function centerBar(ctx: CanvasRenderingContext2D, y: number, v: number, color: string): void {
  const x = VIEW_W / 2 - BAR_W / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x - 2, y - 2, BAR_W + 4, 11);
  const k = Math.max(-1, Math.min(1, v));
  ctx.fillStyle = color;
  ctx.fillRect(VIEW_W / 2 + Math.min(0, k) * (BAR_W / 2), y, Math.abs(k) * (BAR_W / 2), 7);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(VIEW_W / 2 - 1, y - 2, 2, 11);
}

/** Clinch: wer die Innenposition hat. Der Balken füllt sich zur Bildseite des Führenden. */
function drawClinchBar(ctx: CanvasRenderingContext2D, m: Match, player: Side): void {
  const c = m.clinch!.control;
  const lead: Side = c >= 0 ? 0 : 1;
  const leadOnRight = m.fighters[lead].x > m.fighters[1 - lead].x;
  const v = (Math.abs(c) / 100) * (leadOnRight ? 1 : -1);
  centerBar(ctx, 128, v, lead === player ? '#66bb6a' : '#ef5350');
  if (Math.abs(c) >= INSIDE) text(ctx, lead === player ? 'INNEN: DU' : 'INNEN: GEGNER', VIEW_W / 2, 112, 20, lead === player ? '#a5d6a7' : '#ef9a9a');
}

/** Boden: links Raum des Unteren, rechts Druck des Oberen. */
function drawPressure(ctx: CanvasRenderingContext2D, m: Match, player: Side): void {
  const g = m.ground!;
  const lead: Side = g.weight >= 0 ? g.top : ((1 - g.top) as Side);
  const y = 146;
  centerBar(ctx, y, g.weight / 100, lead === player ? '#66bb6a' : '#ef5350');
  text(ctx, 'RAUM', VIEW_W / 2 - BAR_W / 2 - 10, y + 4, 13, '#90caf9', 'right', UI, false);
  text(ctx, 'DRUCK', VIEW_W / 2 + BAR_W / 2 + 10, y + 4, 13, '#ef9a9a', 'left', UI, false);
}

function drawPending(ctx: CanvasRenderingContext2D, m: Match, player: Side): void {
  const p = m.ground!.pending!;
  const names: Record<string, string> = { advance: 'PASS', sweep: 'SWEEP', escape: 'BEFREIEN', standup: 'AUFSTEHEN', submission: 'SUBMISSION' };
  const k = p.frame / p.window;
  const zone = defenseZoneStart(p.window) / p.window;
  const y = 172;
  const bx = VIEW_W / 2 - 150;
  // Zeitbalken mit gelb markierter Abwehrzone
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(bx, y + 30, 300, 8);
  ctx.fillStyle = 'rgba(255, 213, 79, 0.45)';
  ctx.fillRect(bx + 300 * zone, y + 30, 300 * (1 - zone), 8);
  ctx.fillStyle = p.by === player ? '#66bb6a' : '#ef5350';
  ctx.fillRect(bx, y + 30, 300 * k, 8);
  if (p.by === player) {
    text(ctx, names[p.kind], VIEW_W / 2, y, 30, '#a5d6a7');
    return;
  }
  text(ctx, `${names[p.kind]}!`, VIEW_W / 2, y - 6, 30, '#ef9a9a');
  if (p.defense) {
    text(ctx, p.defense === 'ok' ? 'ABWEHR GESETZT' : 'ZU FRÜH', VIEW_W / 2, y + 60, 22, p.defense === 'ok' ? '#a5d6a7' : '#ef5350', 'center', UI);
  } else if (k >= zone) {
    const pulse = 1 + Math.sin(m.tick * 0.8) * 0.08;
    text(ctx, 'LEERTASTE!', VIEW_W / 2, y + 60, 28 * pulse, '#ffeb3b');
  } else {
    text(ctx, 'GLEICH …', VIEW_W / 2, y + 60, 20, '#bdbdbd', 'center', UI);
  }
}

function drawStruggle(ctx: CanvasRenderingContext2D, m: Match, player: Side): void {
  const s = m.submission!;
  const name = SUBMISSIONS[s.id].name.toUpperCase();
  const attackerIsPlayer = s.attacker === player;
  const x = VIEW_W / 2 - 220;
  const y = 170;
  text(ctx, name, VIEW_W / 2, y - 12, 34, attackerIsPlayer ? '#a5d6a7' : '#ef9a9a');
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(x - 4, y + 14, 448, 30);
  const grad = ctx.createLinearGradient(x, 0, x + 440, 0);
  grad.addColorStop(0, '#42a5f5');
  grad.addColorStop(1, '#e53935');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y + 18, (440 * Math.max(0, Math.min(100, s.progress))) / 100, 22);
  text(ctx, 'ENTKOMMEN', x, y + 58, 14, '#90caf9', 'left', UI, false);
  text(ctx, 'ABKLOPFEN', x + 440, y + 58, 14, '#ef9a9a', 'right', UI, false);
  // Rhythmus-Anzeige: ideal alle ~12 Ticks
  const beat = (m.tick % 12) / 12;
  const r = 10 + (1 - beat) * 8;
  ctx.fillStyle = `rgba(255, 235, 59, ${0.3 + (1 - beat) * 0.6})`;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, y + 82, r, 0, Math.PI * 2);
  ctx.fill();
  // Rückmeldung zum letzten eigenen Druck
  const q = s.lastQuality[player];
  if (q && m.tick - s.lastPress[player] < 30) {
    const [label, color] = q === 'good' ? ['GUT', '#66bb6a'] : q === 'fast' ? ['ZU SCHNELL', '#ef5350'] : ['ZU LANGSAM', '#ffca28'];
    text(ctx, label, VIEW_W / 2 + 70, y + 82, 20, color, 'left', UI);
  }
  text(ctx, attackerIsPlayer ? 'IM TAKT DES RINGS DRÜCKEN – ZUDRÜCKEN!' : 'IM TAKT DES RINGS DRÜCKEN – BEFREIEN!', VIEW_W / 2, y + 112, 18, '#ffffff', 'center', UI);
}

/** Ein Eintrag der Hinweisleiste: Tasten (als Kästchen) und was sie gerade tun. */
export interface ControlHint {
  keys: string[];
  label: string;
}

/** Was in der aktuellen Lage geht – höchstens 4 Einträge, im Stand 5 (Seitschritt). */
export function controlHints(m: Match, player: Side): ControlHint[] {
  const me = m.fighters[player];
  switch (m.phase) {
    case 'distance':
      return [
        { keys: ['J', 'K', 'L'], label: 'Schläge' },
        // in den Seilen ist Herausdrehen wichtiger als der Clinch
        venueOf(m).pivot && atRopes(me, m.fighters[1 - player], m) ? { keys: ['W'], label: 'Herausdrehen' } : { keys: ['I'], label: 'Clinch' },
        { keys: [me.facing === 1 ? 'D' : 'A', 'I'], label: 'Takedown' },
        { keys: ['LEER'], label: 'Block · Sprawl' },
        // Raumtiefe: Leertaste halten, W nach hinten, S nach vorn
        { keys: ['LEER', 'W/S'], label: 'Seitschritt' },
      ];
    case 'clinch':
      return [
        { keys: ['J', 'K', 'L'], label: 'Knie · kurze Schläge' },
        { keys: ['I'], label: me.style.grappling.clinchTakedown.kind === 'throw' ? 'Wurf' : 'Takedown' },
        // Richtung Gegner tippen: um die Innenposition kämpfen
        { keys: [me.facing === 1 ? 'D' : 'A'], label: 'Innenposition' },
        { keys: ['W'], label: 'lösen (halten)' },
      ];
    case 'ground': {
      const g = m.ground!;
      const pos = POSITIONS[g.position];
      const top = g.top === player;
      const out: ControlHint[] = [];
      const grab = top ? (pos.advance ? 'Pass' : null) : pos.sweep ? 'Sweep' : pos.escape ? 'Befreien' : null;
      if (grab) out.push({ keys: ['I'], label: grab });
      out.push({ keys: ['A', 'D'], label: top ? 'halten: Druck' : 'halten: Hüfte raus' });
      const sub = availableSub(me, g.position, top, false);
      if (sub) out.push({ keys: ['L'], label: SUBMISSIONS[sub].name });
      if ((top ? pos.strikeTop : pos.strikeBottom) > 0) out.push({ keys: ['J', 'K'], label: 'Schläge' });
      if (top ? pos.topCanStand : pos.bottomCanStand) out.push({ keys: ['W'], label: 'Aufstehen' });
      return out.slice(0, 4);
    }
    case 'submission':
      return [{ keys: ['J'], label: 'im Takt des Rings' }];
    case 'knockdown':
      return m.knockdown && m.knockdown.downed !== player ? [{ keys: ['I'], label: 'nachsetzen' }] : [];
    default:
      return [];
  }
}

/** Zeichnet die Hinweisleiste unten: jede Taste als Kästchen, daneben das Wort. */
export function drawControlHints(ctx: CanvasRenderingContext2D, hints: ControlHint[], y: number): void {
  if (hints.length === 0) return;
  const KEY = 22;
  const GAP = 34;
  const keyW = (k: string) => (k === 'LEER' ? KEY + 26 : k.length > 1 ? KEY + 10 : KEY);
  ctx.font = `15px ${UI}`;
  const labelW = hints.map((h) => ctx.measureText(h.label).width);
  const widths = hints.map((h, i) => h.keys.reduce((a, k) => a + keyW(k) + 4, 0) + 2 + labelW[i]);
  let x = VIEW_W / 2 - (widths.reduce((a, b) => a + b, 0) + GAP * (hints.length - 1)) / 2;
  hints.forEach((h, i) => {
    for (const k of h.keys) {
      const w = keyW(k);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y - KEY / 2, w, KEY);
      ctx.strokeStyle = '#e0e0e0';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y - KEY / 2 + 0.5, w - 1, KEY - 1);
      text(ctx, k, x + w / 2, y + 1, 13, '#ffffff', 'center', UI, false);
      x += w + 4;
    }
    text(ctx, h.label, x + 2, y, 15, '#e0e0e0', 'left', UI, false);
    x += 2 + labelW[i] + GAP;
  });
}
