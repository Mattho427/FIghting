// Browser-Test erster Abend: node tests/e2e/lesson.mjs [url] [screenshot-ordner]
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
  return { screen: s.name, step: s.lesson?.current ?? null, index: s.lesson?.index ?? null, progress: s.lesson?.progress ?? null };
});
const fail = async (msg) => { console.error('FAIL:', msg, JSON.stringify(await state())); await browser.close(); process.exit(1); };
const waitFor = async (ok, what, ms = 6000) => {
  for (let i = 0; i < ms / 100; i++) {
    if (ok(await state())) return;
    await page.waitForTimeout(100);
  }
  await fail(what);
};

await page.goto(url);
await page.waitForTimeout(600);
if ((await state()).screen !== 'title') await fail('Titelbild nicht sichtbar');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowDown');
await page.keyboard.press('Enter');
await waitFor((s) => s.screen === 'lesson' && s.step === 'walkIn', 'erster Abend startet nicht');
await page.screenshot({ path: `${out}/lesson-start.png` });
await page.keyboard.down('KeyD');
await waitFor((s) => s.step === 'walkOut', 'Rangehen klappt nicht');
await page.keyboard.up('KeyD');
await page.keyboard.down('KeyA');
await waitFor((s) => s.step === 'block', 'Rausgehen klappt nicht');
await page.keyboard.up('KeyA');
await page.keyboard.down('Space');
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/lesson-block.png` });
await waitFor((s) => s.step === 'jab', 'Blocken klappt nicht', 12000);
await page.keyboard.up('Space');
for (let i = 0; i < 8 && (await state()).step === 'jab'; i++) {
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(450);
}
await waitFor((s) => s.step !== 'jab', 'Jab klappt nicht');
await page.screenshot({ path: `${out}/lesson-next.png` });
await page.keyboard.press('Escape');
await waitFor((s) => s.screen === 'title', 'Esc führt nicht zurück');
if (errors.length) await fail('Konsolenfehler: ' + errors.join(' | '));
console.log('OK', JSON.stringify(await state()));
await browser.close();
