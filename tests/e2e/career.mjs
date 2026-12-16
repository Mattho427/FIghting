// Browser-Test Karriere: node tests/e2e/career.mjs [url] [screenshot-ordner]
// Titel → Mein Kämpfer → Platz 1 → „Test“ (Boxen) → Morgenmeldung → Stadt (laufen, Karte) → No-Gi Lab → Übung 1 bis zum Ende → Ergebnis → Stadt;
// neu laden → Platz 1 zeigt „Test“ mit den EP aus der Übung; keine Konsolenfehler.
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
  const g = window.__game;
  const s = g.screen;
  const p = g.ctx && g.ctx.active !== null ? g.ctx.slots[g.ctx.active] : null;
  return {
    screen: s.name, phase: s.phase ?? null, step: s.step ?? null, gym: s.gym ?? null,
    loading: g.ctx?.loading ?? null, slot0: g.ctx?.slots?.[0]?.name ?? null,
    bjjXp: p?.ranks?.bjj?.xp ?? null,
  };
});
const fail = async (msg) => {
  console.error('FAIL:', msg, JSON.stringify(await state().catch(() => null)));
  await page.screenshot({ path: `${out}/career-fail.png` }).catch(() => {});
  await browser.close();
  process.exit(1);
};
const press = async (key, wait = 120) => {
  await page.keyboard.press(key);
  await page.waitForTimeout(wait);
};
const expectScreen = async (name, what) => {
  for (let i = 0; i < 30; i++) {
    if ((await state()).screen === name) return;
    await page.waitForTimeout(100);
  }
  await fail(`${what}: erwartet ${name}`);
};

await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForTimeout(500);
await expectScreen('title', 'Start');
for (let i = 0; i < 30 && (await state()).loading; i++) await page.waitForTimeout(100);
await page.screenshot({ path: `${out}/career-title.png` });
await press('Enter');
await expectScreen('slots', 'Mein Kämpfer');
await page.screenshot({ path: `${out}/career-slots.png` });
await press('Enter');
await expectScreen('create', 'Platz 1');
await page.keyboard.type('Test', { delay: 40 });
await press('Enter');
if ((await state()).step !== 'style') await fail('Name nicht angenommen');
await press('Enter'); // Boxen
for (let i = 0; i < 6; i++) await press('Enter'); // Körper, Haut, Haare, Oberteil, Unterteil, Farben
await expectScreen('lesson', 'Fertig: erster Abend');
await page.screenshot({ path: `${out}/career-lesson.png` });
await press('Escape'); // überspringen
await expectScreen('morning', 'Erster Abend übersprungen');
await press('Enter');
await expectScreen('hub', 'Morgenmeldung gelesen');
await page.screenshot({ path: `${out}/career-hub.png` });
// Echtes Laufen: man startet vor der Haustür; Pfeil halten bewegt die Figur, an der Hauswand bleibt sie stehen.
const town = () => page.evaluate(() => {
  const s = window.__game.screen;
  return { pos: s.pos, near: s.near, map: s.mapOpen, screen: s.name, focus: document.activeElement?.tagName ?? null };
});
const w0 = await town();
if (w0.near !== 'home') await fail(`Start nicht vor der Haustür: ${w0.near}`);
await page.keyboard.down('ArrowDown');
await page.waitForTimeout(600);
await page.keyboard.up('ArrowDown');
await page.waitForTimeout(300);
const t1 = await town();
if (!(t1.pos.y > w0.pos.y + 50)) await fail(`Figur läuft nicht: ${JSON.stringify([w0.pos, t1.pos])}`);
await page.keyboard.down('ArrowUp');
await page.waitForTimeout(2500);
const t2 = await town();
await page.waitForTimeout(250);
const t3 = await town();
await page.keyboard.up('ArrowUp');
if (t2.pos.y !== t3.pos.y || !(t3.pos.y < w0.pos.y)) await fail(`bleibt nicht an der Wand stehen: ${JSON.stringify([w0.pos, t2.pos, t3.pos])}`);
if (t3.screen !== 'hub') await fail('Stadt verlassen');
await page.screenshot({ path: `${out}/career-town.png` });
// Tab öffnet die Karte, ohne dass der Fokus aus dem Spiel springt
await press('Tab', 200);
const m1 = await town();
if (!m1.map || m1.focus !== t3.focus) await fail(`Karte/Fokus: ${JSON.stringify([t3.focus, m1])}`);
await page.screenshot({ path: `${out}/career-map.png` });
await press('Tab', 200);
if ((await town()).map) await fail('Karte schließt nicht');
// Ab hier über den Test-Zugang direkt vor die Tür (dass jede Tür erreichbar ist, prüfen die Unit-Tests)
await page.evaluate(() => window.__game.screen.placeAt('bjj'));
await page.waitForTimeout(200);
await press('Enter');
await expectScreen('gym', 'No-Gi Lab');
if ((await state()).gym !== 'bjj') await fail('falsches Gym');
await page.screenshot({ path: `${out}/career-gym.png` });
await press('Enter');
await expectScreen('drill', 'Übung 1');
// 20 s Eingaben, danach weiter drücken, bis die Übung endet (höchstens 110 s)
const keys = ['Space', 'ArrowLeft', 'KeyI', 'ArrowRight', 'KeyJ', 'Space', 'KeyL'];
const t0 = Date.now();
let k = 0;
while ((await state()).phase === 'run' && Date.now() - t0 < 110000) {
  const key = keys[k++ % keys.length];
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    await page.keyboard.down('Space');
    await press(key, 60);
    await page.keyboard.up('Space');
  } else await press(key, 220);
  if (k === 40) await page.screenshot({ path: `${out}/career-drill.png` });
}
const after = await state();
if (after.screen !== 'drill' || after.phase !== 'result') await fail('Übung endet nicht mit Ergebnis');
if (!(after.bjjXp > 0)) await fail('keine EP im Profil');
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/career-result.png` });
await press('Enter');
if ((await state()).phase === 'rankUp') await press('Enter', 900);
await expectScreen('gym', 'zurück im Gym');
await press('Escape');
await expectScreen('hub', 'zurück in der Stadt');

// Eisenwerk: Studio öffnen, Hantel anspielen, abbrechen (kein Ertrag), zurück in die Stadt
await page.evaluate(() => window.__game.screen.placeAt('fitness'));
await page.waitForTimeout(200);
await press('Enter');
await expectScreen('fitness', 'Eisenwerk');
await page.screenshot({ path: `${out}/career-fitness.png` });
await press('Enter', 1700);
for (let i = 0; i < 4; i++) await press('KeyJ', 400);
if ((await page.evaluate(() => window.__game.screen.mode)) !== 'lift') await fail('Krafttraining startet nicht');
await page.screenshot({ path: `${out}/career-lift.png` });
await press('Escape');
if ((await page.evaluate(() => window.__game.screen.mode)) !== 'menu') await fail('Esc bricht das Krafttraining nicht ab');
if ((await page.evaluate(() => window.__game.ctx.slots[0].fitness.muscle)) !== 0) await fail('Abbruch hat Muskeln gebracht');
await press('Escape');
await expectScreen('hub', 'zurück aus dem Eisenwerk');

// Neu laden: der Kämpfer ist noch da
const saved = await page.evaluate(() => localStorage.getItem('underground-fight.v1.slot0'));
if (!saved || !saved.includes('"Test"')) await fail('nicht im Browser gespeichert');
await page.reload();
await page.waitForTimeout(500);
await expectScreen('title', 'nach dem Neuladen');
for (let i = 0; i < 30 && (await state()).loading; i++) await page.waitForTimeout(100);
await press('Enter');
await expectScreen('slots', 'Mein Kämpfer nach dem Neuladen');
const re = await state();
if (re.slot0 !== 'Test') await fail(`Platz 1 zeigt ${re.slot0}`);
await page.screenshot({ path: `${out}/career-reload.png` });
await press('Enter');
await expectScreen('morning', 'Weiterspielen');
await press('Enter');
await expectScreen('hub', 'Morgenmeldung nach dem Neuladen');
const xp = (await page.evaluate(() => window.__game.ctx.slots[0].ranks.bjj?.xp)) ?? 0;
if (xp !== after.bjjXp) await fail(`EP nach dem Neuladen ${xp} statt ${after.bjjXp}`);
if (errors.length) await fail('Konsolenfehler: ' + errors.join(' | '));
console.log('OK', JSON.stringify({ ...(await state()), bjjXp: xp, drillSeconds: Math.round((Date.now() - t0) / 1000) }));
await browser.close();
