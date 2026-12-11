// Browser-Smoke-Test (Schnellkampf): node tests/e2e/smoke.mjs [url] [screenshot-ordner]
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
  return { screen: s.name, tick: s.match?.tick ?? 0, phase: s.match?.phase ?? null };
});
const fail = async (msg) => { console.error('FAIL:', msg); await browser.close(); process.exit(1); };

await page.goto(url);
await page.waitForTimeout(600);
if ((await state()).screen !== 'title') await fail('Titelbild nicht sichtbar');
await page.screenshot({ path: `${out}/title.png` });
// Schnellkampf: zweiter Eintrag im Titelbild
await page.keyboard.press('ArrowDown');
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
if ((await state()).screen !== 'select') await fail('Auswahl nicht sichtbar');
await page.screenshot({ path: `${out}/select.png` });
await page.keyboard.press('ArrowRight');
await page.keyboard.press('Enter');
await page.waitForTimeout(150);
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
if ((await state()).screen !== 'fight') await fail('Kampf startet nicht');
await page.screenshot({ path: `${out}/intro.png` });
await page.waitForTimeout(2000);
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(900);
await page.keyboard.up('ArrowRight');
for (const k of ['KeyJ', 'KeyJ', 'KeyK', 'KeyL', 'KeyJ']) {
  await page.keyboard.press(k);
  await page.waitForTimeout(180);
}
await page.screenshot({ path: `${out}/fight.png` });
const s = await state();
if (s.screen !== 'fight' && s.screen !== 'result') await fail(`unerwarteter Bildschirm ${s.screen}`);
if (s.tick < 30) await fail(`Simulation läuft nicht (tick ${s.tick})`);
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/pause.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}/fight2.png` });
// Ton: nach den Tasten läuft der Audio-Kontext, Musik ist eingeplant, der Kampf hat Geräusche ausgelöst
const audio = await page.evaluate(() => {
  const a = window.__game.audio;
  return { state: a.state, cues: a.stats.cues, notes: a.stats.notes };
});
if (audio.state !== 'running') await fail(`Ton läuft nicht (${audio.state})`);
if (!(audio.notes > 0)) await fail('keine Musik eingeplant');
if (!(audio.cues > 0)) await fail('keine Kampfgeräusche');
await page.keyboard.press('KeyM');
await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/toast.png` });
const vol = await page.evaluate(() => [window.__game.audio.volumeLevel, localStorage.getItem('underground-fight.audio')]);
if (vol[0] !== 'leise' || vol[1] !== 'leise') await fail(`M schaltet nicht auf leise: ${vol}`);
if (errors.length) await fail('Konsolenfehler: ' + errors.join(' | '));
console.log('OK', JSON.stringify({ ...(await state()), audio }));
await browser.close();
