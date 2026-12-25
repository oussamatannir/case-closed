// Records real cases from the Mercury engine for the browser demo.
// Every clue, hint, verdict and proof in the demo is engine output.
import fs from 'node:fs';
import path from 'node:path';
import {play, pool, run} from './engine.mjs';
const PER_LEVEL = 3, letter = {easy: 'E', medium: 'M', hard: 'H'};
const same = a => b => JSON.stringify(a) === JSON.stringify(b);
const catalog = JSON.parse((await run(['--visual-catalog'])).events[0].message);

async function record(scenario, level, seed) {
  const args = ['--scenario', scenario, '--code', `CC-${letter[level]}-${String(seed).padStart(6, '0')}`];
  const [first] = await play(args);
  const state = first.state, added = frame => frame.state.clues.filter(c => !state.clues.some(same(c)));
  const sources = {}, wrong = {}, hints = [];
  let ending;
  for (const {id} of state.places) sources['go ' + id] = added((await play(args, ['go ' + id]))[1]);
  for (const {id} of state.people) sources['ask ' + id] = added((await play(args, ['ask ' + id]))[1]);
  const hinted = await play(args, Array(state.hints).fill('hint'));
  for (let i = 1; i <= state.hints; i++) {
    const clue = hinted[i].state.clues.find(c => !hinted[i - 1].state.clues.some(same(c))) ?? null;
    hints.push({text: hinted[i].events[0].message, clue});
  }
  for (const {id} of state.people.filter(p => p.suspect)) {
    const result = (await play(args, ['accuse ' + id, 'yes'])).at(-1);
    if (result.state.phase === 'solved') ending = {culprit: result.state.culprit, truth: result.state.truth, events: result.events.filter(e => !['verdict', 'status'].includes(e.type))};
    else wrong[id] = {text: result.events[0].message, clue: added(result)[0] ?? null};
  }
  return {state, sources, hints, wrong, ending};
}
const jobs = catalog.flatMap(s => s.levels.flatMap(level => Array.from({length: PER_LEVEL}, (_, i) => () => record(s.id, level, 101 + i * 37))));
const cases = await pool(jobs);
const file = path.resolve(import.meta.dirname, '../src/cases.json');
fs.writeFileSync(file, JSON.stringify({catalog, cases}));
console.log(`${cases.length} cases, ${new Set(cases.map(c => c.state.code)).size} unique codes, ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
