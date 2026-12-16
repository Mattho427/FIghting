// Browser-Test Karrierewoche: node tests/e2e/week.mjs [url] [screenshot-ordner]
// Titel → neuer Kämpfer → Morgenmeldung → Stadt → Underground → Angebot zusagen → fünfmal Zuhause schlafen
// (Montag bis Samstag; montags auf knapp essen, freitags erst wiegen und wieder normal essen) → Underground → Plakat → Gegenüberstellung → Kampf (Gegner-Gesundheit auf 0) → Ergebnis
// → Stadt; neu laden → Platz 1 zeigt dieselbe Woche, denselben Tag und die Bilanz 1–0; keine Konsolenfehler.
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
  const c = p?.career;
  return {
    screen: s.name, phase: s.phase ?? null, nightOpp: s.offer?.opponent ?? null, loading: g.ctx?.loading ?? null,
    day: c?.day ?? null, booked: c?.booked?.opponent ?? null, energy: c?.energy ?? null,
    record: c ? `${c.record.wins}-${c.record.losses}-${c.record.draws}` : null,
    place: c ? c.ladder.indexOf('du') + 1 : null,
  };
});
const fail = async (msg) => {
  console.error('FAIL:', msg, JSON.stringify(await state().catch(() => null)));
  await page.screenshot({ path: `${out}/week-fail.png` }).catch(() => {});
  await browser.close();
  process.exit(1);
};
const press = async (key, wait = 150) => {
  await page.keyboard.press(key);
  await page.waitForTimeout(wait);
};
const expectScreen = async (name, what) => {
  for (let i = 0; i < 40; i++) {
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
await press('Enter');
await expectScreen('slots', 'Mein Kämpfer');
await press('Enter');
await expectScreen('create', 'Platz 1');
await page.keyboard.type('Momo', { delay: 40 });
await press('Enter');
// Ein M im Namen schaltet den Ton nicht um
const typed = await page.evaluate(() => [window.__game.audio.volumeLevel, window.__game.screen.name]);
if (typed[0] !== 'laut') await fail(`M im Namen hat den Ton umgeschaltet: ${typed[0]}`);
await press('Enter'); // Boxen
for (let i = 0; i < 6; i++) await press('Enter'); // Körper, Haut, Haare, Oberteil, Unterteil, Farben
await expectScreen('lesson', 'Erster Abend');
await press('Escape');
await expectScreen('morning', 'Erster Morgen');
await page.screenshot({ path: `${out}/week-morning.png` });
await press('Enter');
await expectScreen('hub', 'Stadt');

// Underground: Angebot zusagen
if (!(await page.evaluate(() => window.__game.screen.near === 'home'))) await fail('Start nicht vor der Haustür');
await page.evaluate(() => window.__game.screen.placeAt('underground'));
await page.waitForTimeout(150);
await press('Enter');
await expectScreen('ranking', 'Underground');
await page.screenshot({ path: `${out}/week-ranking.png` });
await press('Enter');
const offered = (await state()).booked;
if (!offered) await fail('Angebot nicht zugesagt');
await press('Escape');
await expectScreen('hub', 'zurück in der Stadt');

// Montag bis Freitag zu Hause schlafen
for (let d = 0; d < 5; d++) {
  if (d === 0) await page.evaluate(() => window.__game.screen.placeAt('home')); // danach steht man nach dem Aufwachen schon vor der Haustür
  else if (!(await page.evaluate(() => window.__game.screen.near === 'home'))) await fail(`Tag ${d + 1}: nicht vor der Haustür aufgewacht`);
  if (d === 4) {
    // Freitagabend: Wiegen im Hinterzimmer, erst du, dann der Gegner
    await page.evaluate(() => window.__game.screen.placeAt('underground'));
    await page.waitForTimeout(150);
    await press('Enter');
    await expectScreen('ranking', 'Underground am Freitag');
    await press('Enter');
    await expectScreen('weighin', 'Wiegen');
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/week-weighin.png` });
    const verdict = await page.evaluate(() => window.__game.screen.result?.verdict);
    if (verdict !== 'made') await fail(`Wiegen: ${verdict} statt made`);
    await press('Enter', 700);
    if ((await state()).phase !== 'opp') await fail('Gegner nicht auf der Waage');
    await press('Enter');
    await expectScreen('ranking', 'nach dem Wiegen');
    await press('Escape');
    await expectScreen('hub', 'nach dem Wiegen in der Stadt');
    await page.evaluate(() => window.__game.screen.placeAt('home'));
  }
  await page.waitForTimeout(150);
  await press('Enter');
  await expectScreen('home', `Zuhause ${d + 1}`);
  if (d === 0 || d === 4) {
    // Montag: knapp essen, um das Limit zu machen; Freitag nach dem Wiegen: wieder normal essen
    await press('ArrowDown'); await press('ArrowDown'); await press('Enter');
    const diet = await page.evaluate(() => window.__game.ctx.slots[window.__game.ctx.active].career.diet);
    if (diet !== (d === 0)) await fail(`Essen am Tag ${d + 1}: knapp=${diet}`);
    await press('ArrowUp'); await press('ArrowUp');
  }
  if (d === 0) await page.screenshot({ path: `${out}/week-home.png` });
  await press('Enter'); // Schlafen
  await expectScreen('morning', `Morgen ${d + 2}`);
  await press('Enter');
  await expectScreen('hub', `Stadt ${d + 2}`);
}
const sat = await state();
if (sat.day !== 5) await fail(`Samstag erwartet, Tag ${sat.day}`);
await page.screenshot({ path: `${out}/week-saturday.png` });

// Kampfabend
await page.evaluate(() => window.__game.screen.placeAt('underground'));
await page.waitForTimeout(150);
await press('Enter');
await expectScreen('fightnight', 'Kampfabend');
await page.screenshot({ path: `${out}/week-card.png` });
const night = await state();
if (night.nightOpp !== offered) await fail(`Kampfabend gegen ${night.nightOpp} statt ${offered}`);
await press('Enter');
if ((await state()).phase !== 'faceoff') await fail('keine Gegenüberstellung');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/week-faceoff.png` });
await press('Enter');
await expectScreen('fight', 'Kampf');
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/week-fight.png` });
await page.evaluate(() => { window.__game.screen.match.fighters[1].health = 0; });
// nach dem K.o. kommt die Wiederholung; Enter überspringt sie
await page.waitForFunction(() => window.__game.screen.replaying === true, null, { timeout: 6000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/week-replay.png` });
await press('Enter');
await expectScreen('fightnight', 'Ergebnis');
await page.waitForTimeout(900);
const res = await state();
if (res.phase !== 'result') await fail('kein Ergebnis');
if (res.record !== '1-0-0') await fail(`Bilanz ${res.record}`);
await page.screenshot({ path: `${out}/week-result.png` });
await press('Enter');
// verletzt: erst zum Doc ins Hinterzimmer
if ((await state()).screen === 'doc') {
  await page.waitForTimeout(400);
  await press('Escape');
}
await expectScreen('hub', 'nach dem Kampfabend');
const before = await state();

// Neu laden
await page.reload();
await page.waitForTimeout(500);
await expectScreen('title', 'nach dem Neuladen');
for (let i = 0; i < 30 && (await state()).loading; i++) await page.waitForTimeout(100);
await press('Enter');
await expectScreen('slots', 'Mein Kämpfer nach dem Neuladen');
await press('Enter');
await expectScreen('morning', 'Weiterspielen');
const re = await state();
if (re.day !== before.day) await fail(`Tag ${re.day} statt ${before.day}`);
if (re.record !== '1-0-0') await fail(`Bilanz nach dem Neuladen ${re.record}`);
if (re.place !== before.place) await fail(`Platz ${re.place} statt ${before.place}`);
await page.screenshot({ path: `${out}/week-reload.png` });
if (errors.length) await fail('Konsolenfehler: ' + errors.join(' | '));
console.log('OK', JSON.stringify(re));
await browser.close();
