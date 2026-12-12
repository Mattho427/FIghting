import { random } from '../core/rng';
import { shade } from './color';
import { bricks, cachedLayer, concrete, haze, lightPool, matFloor, rng, vignette } from './texture';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 640;

interface Spectator {
  x: number;
  y: number;
  s: number;
  shade: number;
  phase: number;
  arms: boolean;
  phone: boolean;
  /** 0 = vorne, 2 = hinten. */
  row: number;
  /** Helligkeitsstufe innerhalb der Reihe (0 oder 1), damit die Menge nicht einfarbig wirkt. */
  tone: number;
}

let crowd: Spectator[] | null = null;

function makeCrowd(): Spectator[] {
  const r = { seed: 1234 };
  const out: Spectator[] = [];
  for (let row = 0; row < 3; row++) {
    const y = 548 - row * 26;
    const n = 30 + row * 4;
    for (let i = 0; i < n; i++) {
      out.push({
        x: (i + random(r) * 0.8) * (VIEW_W / n) - 10,
        y: y + random(r) * 8,
        s: 1 - row * 0.12 + random(r) * 0.15,
        shade: 0.12 + row * -0.025 + random(r) * 0.06,
        phase: random(r) * Math.PI * 2,
        arms: random(r) < 0.25,
        phone: random(r) < 0.08,
        row,
        tone: i % 2,
      });
    }
  }
  // hintere Reihen zuerst zeichnen
  return out.sort((a, b) => a.y - b.y);
}

const LAMPS = [380, 900];

/** Unbewegliche Rückwand: Ziegel, Pfeiler aus Beton, Rohre, Graffiti. */
function arenaWall(ctx: CanvasRenderingContext2D): void {
  bricks(ctx, 0, 0, VIEW_W, 560, { seed: 11, base: '#2b2124', mortar: '#151113', vary: 0.16 });
  // nach oben dunkler, Ruß über den Lampen
  const dark = ctx.createLinearGradient(0, 0, 0, 560);
  dark.addColorStop(0, 'rgba(5,5,8,0.82)');
  dark.addColorStop(0.55, 'rgba(10,9,12,0.5)');
  dark.addColorStop(1, 'rgba(10,9,12,0.65)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, VIEW_W, 560);
  // Wasserflecken laufen die Wand herunter
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const x = r() * VIEW_W;
    const g = ctx.createLinearGradient(0, 60, 0, 380 + r() * 120);
    g.addColorStop(0, 'rgba(0,0,0,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 60, 10 + r() * 30, 440);
  }
  // Graffiti-Schriftzug mit Sprühnebel
  ctx.save();
  ctx.font = 'bold 64px Impact, "Arial Black", sans-serif';
  ctx.translate(350, 210);
  ctx.rotate(-0.06);
  ctx.fillStyle = 'rgba(200, 40, 40, 0.06)';
  for (const [dx, dy] of [[-2, -2], [2, 2], [3, -1]]) ctx.fillText('UNDERGROUND', dx, dy);
  ctx.fillStyle = 'rgba(200, 40, 40, 0.14)';
  ctx.fillText('UNDERGROUND', 0, 0);
  ctx.fillStyle = 'rgba(200, 40, 40, 0.12)';
  for (const x of [40, 180, 330]) ctx.fillRect(x, 4, 2, 18 + (x % 40));
  ctx.restore();
  // Pfeiler aus Beton mit Kante im Licht
  for (const px of [90, 640, 1190]) {
    concrete(ctx, px - 26, 0, 52, 560, { seed: px, base: '#1a181c' });
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(px - 26, 0, 5, 560);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px + 18, 0, 8, 560);
  }
  // Rohre und Kabel unter der Decke
  for (const [y, w, c] of [[24, 14, '#2c2b30'], [44, 8, '#3a2b22']] as const) {
    ctx.fillStyle = c;
    ctx.fillRect(0, y, VIEW_W, w);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y + 1, VIEW_W, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, y + w - 2, VIEW_W, 2);
    for (let x = 60; x < VIEW_W; x += 220) {
      ctx.fillStyle = shade(c, 1.3);
      ctx.fillRect(x, y - 2, 8, w + 4);
    }
  }
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 70);
  for (let x = 0; x <= VIEW_W; x += 160) ctx.quadraticCurveTo(x + 80, 92, x + 160, 70);
  ctx.stroke();
  // Sicherungskasten
  ctx.fillStyle = '#3b3f3a';
  ctx.fillRect(1040, 250, 60, 80);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(1040, 250, 60, 4);
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(1062, 270, 16, 14);
}

/** Unbeweglicher Boden: Beton, Matte mit Klebeband, Flecken. */
function arenaFloor(ctx: CanvasRenderingContext2D): void {
  concrete(ctx, 0, 560, VIEW_W, VIEW_H - 560, { seed: 21, base: '#1a1819' });
  const shadeFloor = ctx.createLinearGradient(0, 560, 0, VIEW_H);
  shadeFloor.addColorStop(0, 'rgba(0,0,0,0.1)');
  shadeFloor.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = shadeFloor;
  ctx.fillRect(0, 560, VIEW_W, VIEW_H - 560);
  // Matte in Perspektive
  const mat: [number, number][] = [[150, 600], [1130, 600], [1220, 700], [60, 700]];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(mat[0][0], mat[0][1]);
  for (const [x, y] of mat.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.clip();
  matFloor(ctx, 600, 700, VIEW_W, { seed: 31, base: '#3b1414', plank: 150, cross: 1 });
  // Flecken und Abrieb in der Mitte
  for (const [x, y, rx] of [[420, 660, 40], [760, 680, 60], [980, 630, 30], [640, 650, 120]]) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logo in der Mitte, flach in die Matte gemalt (abgerieben)
  ctx.save();
  ctx.translate(640, 652);
  ctx.scale(1, 0.3);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 62px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillText('UNDERGROUND', 4, 10);
  ctx.fillStyle = 'rgba(232, 214, 196, 0.15)';
  ctx.fillText('UNDERGROUND', 0, 0);
  ctx.strokeStyle = 'rgba(232, 214, 196, 0.12)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 250, 70, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // Abrieb: helle Schleifspuren, wo am meisten gekämpft wird
  const wear = rng(57);
  for (let i = 0; i < 26; i++) {
    const x = 300 + wear() * 680;
    const y = 615 + wear() * 80;
    ctx.fillStyle = `rgba(255, 220, 200, ${(0.02 + wear() * 0.03).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 10 + wear() * 40, 2 + wear() * 5, (wear() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Klebeband über den Nähten der Mattenteile (in Perspektive)
  for (let i = 1; i < 7; i++) {
    const bx = 150 + (980 * i) / 7;
    const fx = 60 + (1160 * i) / 7;
    ctx.strokeStyle = 'rgba(200, 196, 186, 0.16)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(bx, 600);
    ctx.lineTo(fx, 700);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx + 3, 600);
    ctx.lineTo(fx + 3.5, 700);
    ctx.stroke();
  }
  ctx.restore();
  // Rand: abgewetztes Klebeband
  ctx.strokeStyle = 'rgba(230,230,220,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mat[0][0], mat[0][1]);
  for (const [x, y] of mat.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.stroke();
  // Mattenrand: dicke Kante zum Betonboden
  const apron = ctx.createLinearGradient(0, 700, 0, 712);
  apron.addColorStop(0, '#4a1717');
  apron.addColorStop(1, '#1c0909');
  ctx.fillStyle = apron;
  ctx.fillRect(60, 700, 1160, 12);
  ctx.fillStyle = 'rgba(255, 200, 180, 0.18)';
  ctx.fillRect(60, 700, 1160, 1.5);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(60, 712, 1160, 4);
}

/** Rückwand mit Lampen, Lichtkegeln, Licht auf der Wand, Rauch und Randabdunklung – einmal gezeichnet. */
function arenaBack(ctx: CanvasRenderingContext2D): void {
  arenaWall(ctx);
  for (const lx of LAMPS) {
    const cone = ctx.createRadialGradient(lx, 60, 10, lx, 420, 420);
    cone.addColorStop(0, 'rgba(255, 214, 150, 0.27)');
    cone.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - 20, 60);
    ctx.lineTo(lx + 20, 60);
    ctx.lineTo(lx + 330, FLOOR_Y + 40);
    ctx.lineTo(lx - 330, FLOOR_Y + 40);
    ctx.closePath();
    ctx.fill();
    lightPool(ctx, lx, 150, 260, 170, '255, 200, 140', 0.095);
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, 48);
    ctx.stroke();
    // Lampenschirm mit Glanzkante
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.moveTo(lx - 26, 62);
    ctx.lineTo(lx + 26, 62);
    ctx.lineTo(lx + 12, 46);
    ctx.lineTo(lx - 12, 46);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx - 12, 47);
    ctx.lineTo(lx - 25, 61);
    ctx.stroke();
    lightPool(ctx, lx, 66, 46, 16, '255, 235, 190', 0.48);
  }
  haze(ctx, 70, 330, VIEW_W, '150, 140, 130', 0.07);
  vignette(ctx, VIEW_W, VIEW_H, 0.45);
}

/** Boden mit Licht der Lampen, Staub und Randabdunklung – einmal gezeichnet. */
function arenaFront(ctx: CanvasRenderingContext2D): void {
  arenaFloor(ctx);
  for (const lx of LAMPS) lightPool(ctx, lx, FLOOR_Y + 5, 320, 60, '255, 210, 150', 0.19);
  haze(ctx, 540, 660, VIEW_W, '180, 160, 140', 0.035);
  vignette(ctx, VIEW_W, VIEW_H, 0.45);
}

/**
 * Zuschauer, gebündelt: je Reihe und Helligkeitsstufe ein Pfad für Körper, Haare, Arme, Randlicht.
 * So bleiben es wenige Zeichenaufrufe, auch bei voller Halle.
 */
function drawCrowd(ctx: CanvasRenderingContext2D, t: number, hype: number, fill: number, lamps: number): void {
  if (!crowd) crowd = makeCrowd();
  const shown = crowd.filter((_, i) => ((i * 37) % 100) / 100 < fill);
  const armsUp = hype > 0.6;
  const phones: { hx: number; hy: number; s: number }[] = [];
  for (const row of [2, 1, 0]) {
    const inRow = shown.filter((c) => c.row === row);
    const pos = inRow.map((c) => {
      const bob = Math.sin(t * (0.08 + hype * 0.12) + c.phase) * (1.5 + hype * 4);
      return { c, hx: c.x, hy: c.y - 70 * c.s + bob, s: c.s };
    });
    for (const tone of [0, 1]) {
      const group = pos.filter((p) => p.c.tone === tone);
      if (group.length === 0) continue;
      const col = Math.round(255 * (0.15 - row * 0.025 + tone * 0.025));
      const body = `rgb(${col}, ${col - 2}, ${col + 3})`;
      // Rumpf, Schultern, Hals, Kopf
      ctx.fillStyle = body;
      ctx.beginPath();
      for (const { hx, hy, s } of group) {
        ctx.moveTo(hx - 24 * s, hy + 170 * s);
        ctx.lineTo(hx - 23 * s, hy + 40 * s);
        ctx.quadraticCurveTo(hx - 22 * s, hy + 18 * s, hx - 8 * s, hy + 16 * s);
        ctx.lineTo(hx - 4 * s, hy + 16 * s);
        ctx.lineTo(hx - 4 * s, hy + 6 * s);
        ctx.lineTo(hx + 4 * s, hy + 6 * s);
        ctx.lineTo(hx + 4 * s, hy + 16 * s);
        ctx.lineTo(hx + 8 * s, hy + 16 * s);
        ctx.quadraticCurveTo(hx + 22 * s, hy + 18 * s, hx + 23 * s, hy + 40 * s);
        ctx.lineTo(hx + 24 * s, hy + 170 * s);
        ctx.closePath();
        ctx.moveTo(hx + 10 * s, hy);
        ctx.ellipse(hx, hy, 10 * s, 11.5 * s, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      // Haare / Mützen
      ctx.fillStyle = `rgb(${col - 14}, ${col - 15}, ${col - 12})`;
      ctx.beginPath();
      for (const { hx, hy, s } of group) {
        ctx.moveTo(hx - 10.5 * s, hy - 4 * s);
        ctx.ellipse(hx, hy - 4 * s, 10.5 * s, 8 * s, 0, Math.PI, 0);
      }
      ctx.fill();
      // Arme hoch
      const up = group.filter((p) => p.c.arms || armsUp);
      if (up.length > 0) {
        ctx.strokeStyle = body;
        ctx.lineWidth = 7 * (1 - row * 0.12);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const { c, hx, hy, s } of up) {
          const lift = Math.sin(t * 0.15 + c.phase) * 8;
          ctx.moveTo(hx - 16 * s, hy + 30 * s);
          ctx.lineTo(hx - 24 * s, hy - 18 * s + lift);
          ctx.moveTo(hx + 16 * s, hy + 30 * s);
          ctx.lineTo(hx + 22 * s, hy - 14 * s - lift);
        }
        ctx.stroke();
      }
    }
    // Randlicht von der nächsten Lampe: drei Stufen nach Abstand
    ctx.lineWidth = 2 * (1 - row * 0.12);
    for (let band = 0; band < 3; band++) {
      ctx.strokeStyle = `rgba(255, 205, 140, ${(0.1 + band * 0.14) * lamps})`;
      ctx.beginPath();
      for (const { hx, hy, s } of pos) {
        const lamp = LAMPS.reduce((a, b) => (Math.abs(b - hx) < Math.abs(a - hx) ? b : a));
        const near = Math.max(0, 1 - Math.abs(lamp - hx) / 420);
        if (Math.min(2, Math.floor(near * 3)) !== band) continue;
        const side = lamp < hx ? -1 : 1;
        const a0 = side > 0 ? -1.3 : Math.PI + 0.1;
        ctx.moveTo(hx + Math.cos(a0) * 10 * s, hy + Math.sin(a0) * 11.5 * s);
        ctx.ellipse(hx, hy, 10 * s, 11.5 * s, 0, a0, a0 + 1.2);
        ctx.moveTo(hx + side * 8 * s, hy + 17 * s);
        ctx.quadraticCurveTo(hx + side * 22 * s, hy + 18 * s, hx + side * 23 * s, hy + 40 * s);
      }
      ctx.stroke();
    }
    for (const p of pos) if (p.c.phone) phones.push(p);
  }
  // Handys: Display und Schein
  ctx.fillStyle = 'rgba(170, 210, 255, 0.12)';
  ctx.beginPath();
  for (const { hx, hy, s } of phones) {
    ctx.moveTo(hx + 35 * s, hy - 16 * s);
    ctx.arc(hx + 21 * s, hy - 16 * s, 14 * s, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(170, 210, 255, 0.85)';
  ctx.beginPath();
  for (const { hx, hy, s } of phones) ctx.rect(hx + 18 * s, hy - 22 * s, 7 * s, 11 * s);
  ctx.fill();
  // Ränder der Menge abdunkeln (passend zur Randabdunklung der Wand)
  for (const [x0, x1] of [[0, 220], [VIEW_W, VIEW_W - 220]]) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.4)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(x0, x1), 420, 220, 140);
  }
}

/**
 * Lagerhallen-Hintergrund mit Zuschauern, Lampen und Matte. `t` in Ticks, `hype` 0..1 bewegt die Menge,
 * `fill` 0..1 ist der Anteil der besetzten Plätze (Karriere: je bekannter, desto voller).
 */
export function drawArena(ctx: CanvasRenderingContext2D, t: number, hype = 0, fill = 1): void {
  cachedLayer(ctx, 'arena-back', 0, 0, VIEW_W, 560, arenaBack);
  // Lampen: Birne flackert; kurze Aussetzer dunkeln den Kegel ab
  let lampLight = 0;
  for (const lx of LAMPS) {
    const flicker = 0.9 + 0.1 * Math.sin(t * 0.21 + lx) * (Math.sin(t * 0.037 + lx) > 0.97 ? 1 : 0.1);
    lampLight += flicker / LAMPS.length;
    if (flicker < 0.96) {
      ctx.fillStyle = `rgba(8, 7, 9, ${((0.96 - flicker) * 2.2).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(lx - 20, 60);
      ctx.lineTo(lx + 20, 60);
      ctx.lineTo(lx + 330, 560);
      ctx.lineTo(lx - 330, 560);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = `rgba(255, 230, 180, ${flicker})`;
    ctx.beginPath();
    ctx.ellipse(lx, 63, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCrowd(ctx, t, hype, fill, lampLight);
  // Absperrung: Holzbohlen auf Böcken
  ctx.fillStyle = '#2e2116';
  ctx.fillRect(0, 548, VIEW_W, 14);
  ctx.fillStyle = 'rgba(255, 210, 150, 0.12)';
  ctx.fillRect(0, 548, VIEW_W, 2);
  ctx.fillStyle = '#20170f';
  ctx.beginPath();
  for (let x = 40; x < VIEW_W; x += 200) ctx.rect(x, 540, 10, 24);
  ctx.fill();

  cachedLayer(ctx, 'arena-floor', 0, 560, VIEW_W, VIEW_H - 560, arenaFront);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(0, 560, VIEW_W, 3);
}

/** Schatten unter einem Kämpfer. */
export function drawShadow(ctx: CanvasRenderingContext2D, x: number, w: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, FLOOR_Y + 4, w, 9, 0, 0, Math.PI * 2);
  ctx.fill();
}
