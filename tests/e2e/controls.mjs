// Browser-Test Touch und Controller: node tests/e2e/controls.mjs [url] [screenshot-ordner]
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
const errors = [];
const fail = async (msg) => { console.error('FAIL:', msg); await browser.close(); process.exit(1); };
const watch = (page) => {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
};
const state = (page) => page.evaluate(() => {
  const s = window.__game.screen;
  return { screen: s.name, controls: s.controls ?? 'menu', tick: s.match?.tick ?? 0, x: s.match?.fighters[0].x ?? null };
});

// ---------- Touch ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  watch(page);
  const cdp = await ctx.newCDPSession(page);
  // Spielkoordinaten (1280×720) → Seitenkoordinaten
  const box = async () => page.evaluate(() => {
    const r = document.getElementById('game').getBoundingClientRect();
    return { l: r.left, t: r.top, w: r.width, h: r.height };
  });
  const toPage = async (x, y) => { const b = await box(); return [b.l + (x / 1280) * b.w, b.t + (y / 720) * b.h]; };
  const tap = async (x, y) => { const [px, py] = await toPage(x, y); await page.touchscreen.tap(px, py); await page.waitForTimeout(120); };
  const hold = async (x, y, ms) => {
    const [px, py] = await toPage(x, y);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: px, y: py, id: 1 }] });
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(80);
  };
  const DPAD = [165, 545];
  const OK = [1150, 600];
  const BACK = [1020, 640];
  await page.goto(url);
  await page.waitForTimeout(600);
  if ((await state(page)).screen !== 'title') await fail('Titelbild nicht sichtbar');
  await tap(DPAD[0], DPAD[1] + 80); // runter: Schnellkampf
  await tap(...OK);
  if ((await state(page)).screen !== 'select') await fail('Touch: Auswahl nicht erreicht');
  await page.screenshot({ path: `${out}/touch-menu.png` });
  await tap(DPAD[0] + 80, DPAD[1]);
  await tap(...OK);
  await tap(...OK);
  await page.waitForTimeout(300);
  let s = await state(page);
  if (s.screen !== 'fight') await fail(`Touch: Kampf startet nicht (${s.screen})`);
  await page.waitForTimeout(2200);
  s = await state(page);
  if (s.controls !== 'action') await fail('Touch: Kampf ohne Aktions-Belegung');
  const x0 = s.x;
  await hold(DPAD[0] + 85, DPAD[1], 900);
  s = await state(page);
  if (!(s.x > x0 + 15)) await fail(`Touch: Steuerkreuz bewegt den Kämpfer nicht (${x0} → ${s.x})`);
  for (const b of [[1000, 625], [1100, 545], [1205, 470]]) await tap(...b);
  await page.screenshot({ path: `${out}/touch-fight.png` });
  await tap(1235, 115); // PAUSE
  s = await state(page);
  if (s.controls !== 'menu') await fail('Touch: PAUSE hält das Spiel nicht an');
  await page.screenshot({ path: `${out}/touch-pause.png` });
  await tap(...BACK);
  s = await state(page);
  if (s.controls !== 'action' || s.screen !== 'fight') await fail('Touch: ZURÜCK setzt den Kampf nicht fort');
  await ctx.close();
}

// ---------- Gamepad (Attrappe) ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    const pad = { id: 'Test-Pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__pad = pad;
    navigator.getGamepads = () => [pad, null, null, null];
  });
  const page = await ctx.newPage();
  watch(page);
  const press = async (i, ms = 90) => {
    await page.evaluate((i) => { window.__pad.buttons[i].pressed = true; }, i);
    await page.waitForTimeout(ms);
    await page.evaluate((i) => { window.__pad.buttons[i].pressed = false; }, i);
    await page.waitForTimeout(90);
  };
  await page.goto(url);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/pad-toast.png` });
  await press(13); // runter
  await press(0); // A = OK
  if ((await state(page)).screen !== 'select') await fail('Controller: Auswahl nicht erreicht');
  await press(15);
  await press(0);
  await press(0);
  await page.waitForTimeout(300);
  let s = await state(page);
  if (s.screen !== 'fight') await fail(`Controller: Kampf startet nicht (${s.screen})`);
  await page.waitForTimeout(2200);
  s = await state(page);
  const x0 = s.x;
  await page.evaluate(() => { window.__pad.axes[0] = 1; });
  await page.waitForTimeout(900);
  await page.evaluate(() => { window.__pad.axes[0] = 0; });
  await page.waitForTimeout(100);
  s = await state(page);
  if (!(s.x > x0 + 15)) await fail(`Controller: Stick bewegt den Kämpfer nicht (${x0} → ${s.x})`);
  await press(2);
  await press(9); // Start = Pause
  s = await state(page);
  if (s.controls !== 'menu') await fail('Controller: Start hält das Spiel nicht an');
  await press(1); // B = weiter
  s = await state(page);
  if (s.controls !== 'action') await fail('Controller: B setzt den Kampf nicht fort');
  await page.screenshot({ path: `${out}/pad-fight.png` });
  await ctx.close();
}

if (errors.length) await fail('Konsolenfehler: ' + errors.join(' | '));
console.log('OK');
await browser.close();
