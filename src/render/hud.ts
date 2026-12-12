import { labelColor } from './color';
import { POSITIONS } from '../sim/ground';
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

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, v: number, color: string, rightToLeft: boolean, ghost?: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a2326';
  ctx.fillRect(x, y, w, h);
  const draw = (val: number, c: string) => {
    const fw = (w * Math.max(0, Math.min(100, val))) / 100;
    ctx.fillStyle = c;
    if (rightToLeft) ctx.fillRect(x + w - fw, y, fw, h);
    else ctx.fillRect(x, y, fw, h);
  };
  if (ghost !== undefined && ghost > v) draw(ghost, 'rgba(255,255,255,0.55)');
  draw(v, color);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y, w, Math.max(2, h * 0.3));
}

export interface HudState {
  ghostHealth: [number, number];
  names: [string, string];
}

export function newHudState(names: [string, string]): HudState {
  return { ghostHealth: [100, 100], names };
}

function fighterPanel(ctx: CanvasRenderingContext2D, f: Fighter, name: string, ghost: number): void {
  const left = f.side === 0;
  const x = left ? 40 : VIEW_W - 40 - 470;
  const ax = left ? 40 : VIEW_W - 40;
  const align: CanvasTextAlign = left ? 'left' : 'right';
  text(ctx, `${name}`, ax, 26, 26, '#ffffff', align);
  text(ctx, f.style.name.toUpperCase(), left ? ax + ctx.measureText(name).width + 14 : ax - ctx.measureText(name).width - 14, 28, 18, labelColor(f.colors), align);
  bar(ctx, x, 46, 470, 22, f.health, f.health > 30 ? '#e53935' : '#ff7043', !left, ghost);
  bar(ctx, left ? x : x + 470 - 300, 74, 300, 9, f.stamina, f.stamina > 25 ? '#fdd835' : '#8d6e63', !left);
  // Benommenheit
  if (f.daze > 5) {
    bar(ctx, left ? x : x + 470 - 160, 89, 160, 6, f.daze, f.daze > 70 ? '#ab47bc' : '#7e57c2', !left);
  }
  // Niederschläge
  for (let i = 0; i < f.knockdowns; i++) {
    const cx = left ? x + 330 + i * 18 : x + 470 - 330 - i * 18;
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
    fighterPanel(ctx, f, hud.names[f.side], hud.ghostHealth[f.side]);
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
    if (g.pending && m.phase === 'ground') drawPending(ctx, m, player);
  }
  if (m.phase === 'submission' && m.submission) drawStruggle(ctx, m, player);
  if (m.phase === 'knockdown' && m.knockdown && m.knockdown.downed !== player) {
    text(ctx, 'I: NACHSETZEN', VIEW_W / 2, 170, 26, '#ffca28');
  }
}

function drawPending(ctx: CanvasRenderingContext2D, m: Match, player: Side): void {
  const p = m.ground!.pending!;
  const names: Record<string, string> = { advance: 'PASS', sweep: 'SWEEP', escape: 'BEFREIEN', standup: 'AUFSTEHEN', submission: 'SUBMISSION' };
  const k = p.frame / p.window;
  const y = 172;
  // Zeitbalken
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(VIEW_W / 2 - 150, y + 30, 300, 8);
  ctx.fillStyle = p.by === player ? '#66bb6a' : '#ef5350';
  ctx.fillRect(VIEW_W / 2 - 150, y + 30, 300 * (1 - k), 8);
  if (p.by === player) {
    text(ctx, `${names[p.kind]} ${p.dirKey === 'right' ? '→' : '←'}`, VIEW_W / 2, y, 30, '#a5d6a7');
    return;
  }
  // Gegneraktion: Pfeil erscheint nach kurzer Verzögerung (wer den Körper liest, ist schneller)
  const reveal = k >= 0.35;
  const label = `${names[p.kind]}!`;
  text(ctx, label, VIEW_W / 2, y - 6, 30, '#ef9a9a');
  if (p.defense) {
    text(ctx, p.defense === 'ok' ? 'ABWEHR GESETZT' : 'ZU FRÜH', VIEW_W / 2, y + 56, 20, '#ffffff', 'center', UI);
  } else if (reveal) {
    const arrow = p.dirKey === 'right' ? '→' : '←';
    const pulse = 1 + Math.sin(m.tick * 0.8) * 0.08;
    text(ctx, `LEERTASTE + ${arrow}`, VIEW_W / 2, y + 60, 28 * pulse, '#ffeb3b');
  } else {
    text(ctx, 'LIES DIE BEWEGUNG …', VIEW_W / 2, y + 60, 20, '#bdbdbd', 'center', UI);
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

export function controlsHint(m: Match, player: Side): string {
  switch (m.phase) {
    case 'distance':
      return '←→ bewegen · J/K/L Schläge · ↓ ducken · ↓+K/L Varianten · LEER Block · I Clinch · ↓+I Takedown (LEER kurz vorher: Sprawl)';
    case 'clinch':
      return 'J/K/L kurze Schläge & Knie · I Takedown/Wurf · ↓+I Guard ziehen · LEER Abwehr · vom Gegner weg halten: lösen';
    case 'ground': {
      const top = m.ground?.top === player;
      return top
        ? 'OBEN: I Pass · J/K Schläge · L Submission · ↑+I Aufstehen · ←/→ halten = Seite · LEER+←/→ Abwehr'
        : 'UNTEN: I Sweep/Befreien · ↓+I Befreien · L / ↓+L Submission · ↑+I Aufstehen · LEER+←/→ Abwehr · LEER halten: decken';
    }
    case 'submission':
      return 'Im Rhythmus J drücken – zu schnelles Hämmern bringt kaum etwas';
    default:
      return '';
  }
}
