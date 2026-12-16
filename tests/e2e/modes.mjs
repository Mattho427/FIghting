// Browser-Test Spielmodi: node tests/e2e/modes.mjs [url] [screenshot-ordner]
// Zwei Spieler an einer Tastatur bewegen sich getrennt; Turnierbaum und Herausforderungen sind erreichbar.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require(execSync('npm root -g').toString().trim() + '/playwright'));
}

const url = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? '.';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const state = () => page.evaluate(() => {
  const s = window.__game.screen;
  const f = s.match?.fighters;
  return { screen: s.name, x: f ? [f[0].x, f[1].x] : null, versus: !!s.setup?.versus };
});
const fail = async (msg) => { console.error('FAIL:', msg); await browser.close(); process.exit(1); };
const press = async (k, wait = 120) => { await page.keyboard.press(k); await page.waitForTimeout(wait); };

await page.goto(url);
await page.waitForTimeout(600);
// SPIELMODI: letzter Eintrag
await press('ArrowUp');
await press('Enter', 200);
if ((await state()).screen !== 'modes') await fail('Spielmodi nicht sichtbar');
await page.screenshot({ path: `${out}/modes.png` });

// Turnierbaum
await press('Enter');
await press('Enter', 300);
if ((await state()).screen !== 'tournament') await fail('Turnierbaum nicht sichtbar');
await page.screenshot({ path: `${out}/tournament.png` });
await press('Escape', 200);
if ((await state()).screen !== 'modes') await fail('Esc führt nicht zurück');

// Herausforderungen
await press('ArrowDown');
await press('ArrowDown');
await press('Enter', 200);
if ((await state()).screen !== 'challenges') await fail('Herausforderungen nicht sichtbar');
await page.screenshot({ path: `${out}/challenges.png` });
await press('Escape', 200);

// Zwei Spieler: Boxen gegen Boxen
await press('ArrowDown');
await press('Enter', 200);
await press('Enter');
await press('Enter', 400);
let s = await state();
if (s.screen !== 'fight' || !s.versus) await fail(`kein Zweispieler-Kampf (${s.screen})`);
await page.waitForTimeout(2200);
const before = (await state()).x;
// Spieler 2 läuft mit ← nach links (auf Spieler 1 zu), Spieler 1 bleibt stehen
await page.keyboard.down('ArrowLeft');
await page.waitForTimeout(500);
await page.keyboard.up('ArrowLeft');
let mid = (await state()).x;
if (!(mid[1] < before[1] - 10)) await fail(`Spieler 2 bewegt sich nicht (${before[1]} → ${mid[1]})`);
if (Math.abs(mid[0] - before[0]) > 1) await fail(`Spieler 1 bewegt sich mit den Pfeilen (${before[0]} → ${mid[0]})`);
// Spieler 1 läuft mit D nach rechts
await page.keyboard.down('KeyD');
await page.waitForTimeout(400);
await page.keyboard.up('KeyD');
const after = (await state()).x;
if (!(after[0] > mid[0] + 5)) await fail(`Spieler 1 bewegt sich nicht (${mid[0]} → ${after[0]})`);
for (const k of ['KeyF', 'KeyJ', 'KeyG', 'KeyK']) await press(k, 150);
await page.screenshot({ path: `${out}/versus.png` });
s = await state();
if (s.screen !== 'fight' && s.screen !== 'result') await fail(`unerwarteter Bildschirm ${s.screen}`);
if (errors.length) await fail(errors.join('\n'));
console.log('OK', JSON.stringify(await state()));
await browser.close();
