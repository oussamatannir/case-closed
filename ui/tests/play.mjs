// Plays the built browser demo like a person would and checks what it shows.
// Usage: node tests/play.mjs [desktop|phone|scenarios|everything] [folder for screenshots]
// NO_GPU=1 tests the still-picture version that PCs without a graphics card get.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import data from '../src/cases.json' with { type: 'json' };

const part = process.argv[2] ?? 'everything', shots = process.argv[3], wants = name => part === 'everything' || part === name; if (shots) mkdirSync(shots, { recursive: true });
const page_url = pathToFileURL(fileURLToPath(new URL('../../demo/index.html', import.meta.url))).href;
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge', args: process.env.NO_GPU || process.platform !== 'win32' ? ['--disable-gpu'] : ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] });
const failures = []; let checks = 0;
const check = (ok, what) => { checks++; if (!ok) { failures.push(what); console.log('  FAILED:', what); } };

async function session(name, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: viewport.width < 700 }), page = await context.newPage();
  page.on('pageerror', e => failures.push(`${name}: ${e.message}`)); page.on('console', m => m.type() === 'error' && failures.push(`${name}: ${m.text()}`));
  await page.goto(page_url); await page.waitForFunction(() => !document.querySelector('#open').disabled); await page.waitForTimeout(1200);
  const shot = async label => { if (shots) await page.screenshot({ path: `${shots}/${name}-${label}.png` }); };
  const click = id => page.locator('#' + id).click(), meter = n => page.locator(`#meters .meter:nth-child(${n}) b`).textContent();
  const fits = async where => check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: ${where} fits the width`);
  return { page, shot, click, meter, fits, close: () => context.close() };
}
const start = async (s, code) => { await s.page.fill('#replay', code); await s.click('play-code'); await s.page.locator('#scene').waitFor(); };

async function fullGame(name, viewport) {
  const s = await session(name, viewport), { page, click, meter, shot, fits } = s, list = viewport.width < 900 || await page.evaluate(() => document.body.classList.contains('flat')); // choose rooms from the list
  await shot('1-menu'); await fits('menu');
  const game = data.cases.find(c => c.state.scenario === 'leaked_final' && c.state.level === 'medium'), { culprit } = game.ending, code = game.state.code;
  await start(s, code); await page.waitForTimeout(2600); await shot('2-opening'); await fits('opening');
  await click('skip'); await page.waitForTimeout(2200); await shot('3-campus'); await fits('campus');
  check(await meter(1) === '8/8', `${name}: starts with 8 actions`);
  check(await page.locator('.room').count() === game.state.places.length, `${name}: every room has a pin`);
  if (list) { await click('show-rooms'); await page.locator('.room-row').nth(3).click(); } else await page.locator('.room:not(.crime)').first().click();
  await page.waitForTimeout(1800); await shot('4-room'); await click('investigate'); await page.waitForTimeout(900);
  check(await meter(1) === '7/8', `${name}: searching costs one action`);
  const rich = Object.entries(game.sources).filter(([k, v]) => v.length && !k.includes(culprit)).map(([k]) => k);
  for (const source of rich.slice(0, 4)) {
    const [verb, id] = source.split(' ');
    if (verb === 'ask') { await click('show-people'); if (!await page.locator('#ask-' + id).isDisabled()) await click('ask-' + id); }
    else { if (list) { await click('show-rooms'); await page.locator('.room-row', { hasText: game.state.places.find(p => p.id === id).name }).click(); } else { await page.keyboard.press('Escape'); await page.waitForTimeout(700); await page.locator('#room-' + id).click(); } if (!await page.locator('#investigate').isDisabled()) await click('investigate'); }
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(900); await shot('5-notebook'); const notes = await page.locator('.note').count(); check(notes > 2, `${name}: clues reach the notebook`);
  await click('hint'); await page.waitForTimeout(300); check(await meter(2) === String(game.state.hints - 1), `${name}: hint is spent`);
  await click('show-people'); const clear = game.state.people.find(p => p.suspect && p.id !== culprit).id; await click('mark-' + clear); check(await page.locator('#mark-' + clear).textContent() === 'Cleared', `${name}: marks work`);
  await shot('6-people'); await click('show-board'); await page.waitForTimeout(2300); await shot('7-evidence'); await fits('evidence board');
  check(await page.locator('.strand').count() > 0, `${name}: string is on the board`); check(await page.locator(`[data-photo="${clear}"][data-mark=Cleared]`).count() === 1, `${name}: marks reach the photos`);
  await click('show-time'); await page.waitForTimeout(500); await shot('8-timeline'); await fits('timeline'); check(await page.locator('#time-view thead th').count() === 6, `${name}: timeline has five times`);
  await click('top-save'); await page.waitForTimeout(200); const points = await meter(4); await click('brand'); await page.locator('#menu').waitFor(); await click('resume'); await page.locator('#board').waitFor(); check(await meter(4) === points, `${name}: a saved case resumes`);
  await click('show-people'); await click('accuse-' + culprit); await page.waitForTimeout(600); await shot('9-accuse'); await click('confirm-no'); await page.waitForTimeout(200); await click('accuse-' + culprit); await click('confirm-yes');
  await page.locator('#verdict').waitFor(); await page.waitForTimeout(1200); await shot('10-verdict'); await fits('verdict');
  check(await page.locator('#stamp').textContent() === 'CASE CLOSED', `${name}: the right name wins`); check(viewport.width < 900 || await page.evaluate(() => { const box = document.querySelector('#true-timeline .table-scroll'); return box.scrollWidth <= box.clientWidth; }), `${name}: the true timeline fits its sheet`); check(await page.locator('#proof li').count() >= 2, `${name}: proof is shown`);
  await click('new-case'); await click('show-record'); await page.waitForTimeout(500); await shot('11-record'); check(await page.locator('#record-body tbody tr').count() === 1, `${name}: result is on record`); await page.locator('#record [data-close]').click();
  await click('help'); await page.waitForTimeout(600); await shot('12-guide'); await page.locator('#guide [data-close]').click();
  await start(s, code); await click('skip'); const wrong = game.state.people.filter(p => p.suspect && p.id !== culprit);
  for (const p of wrong.slice(0, 2)) { await click('show-people'); await click('accuse-' + p.id); await click('confirm-yes'); await page.waitForTimeout(250); }
  await page.locator('#verdict').waitFor(); check(await page.locator('#stamp').textContent() === 'CASE COLD', `${name}: two wrong names lose`);
  await click('new-case'); await click('show-record'); check(await page.locator('#record-body tbody tr').count() === 1, `${name}: a replay is not counted twice`);
  await s.close();
}
async function everyScenario() {
  const s = await session('all', { width: 1280, height: 800 });
  for (const { id, title } of data.catalog) {
    await s.page.selectOption('#scenario', id); await s.click('open'); await s.page.locator('#scene').waitFor(); check(await s.page.locator('#scene-title').textContent() === title, `${id} opens`);
    await s.click('skip'); await s.page.waitForTimeout(2300); await s.shot(id);
    if (await s.page.evaluate(() => document.body.classList.contains('flat'))) { await s.click('show-rooms'); check(await s.page.locator('.room-row').count() > 3, `${id}: rooms are listed`); await s.click('brand'); await s.page.locator('#menu').waitFor(); continue; }
    const pins = await s.page.evaluate(() => [...document.querySelectorAll('.room')].map(p => { const r = p.getBoundingClientRect(); return { id: p.id, l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
    pins.forEach((a, i) => { check(a.l >= 0 && a.r <= 890 && a.t >= 60, `${id}: ${a.id} is on screen`); pins.slice(i + 1).forEach(b => check(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, `${id}: ${a.id} and ${b.id} do not overlap`)); });
    await s.click('brand'); await s.page.locator('#menu').waitFor();
  }
  await s.page.fill('#replay', 'CC-E-ZZZZZZ'); await s.click('play-code'); await s.page.locator('#toast.error').waitFor(); await s.close();
}
if (wants('desktop')) await fullGame('desktop', { width: 1440, height: 900 });
if (wants('phone')) await fullGame('phone', { width: 390, height: 844 });
if (wants('scenarios')) await everyScenario();
await browser.close();
console.log(failures.length ? `${failures.length} problems:\n- ${[...new Set(failures)].join('\n- ')}` : `Browser demo, ${part}: ${checks} checks passed.`);
process.exit(failures.length ? 1 : 0);
