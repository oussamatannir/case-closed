// The browser demo must behave exactly like the Mercury engine:
// play random investigations through both and compare every snapshot and event.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {play, pool} from '../tools/engine.mjs';
const source = path.resolve(import.meta.dirname, '../src');
const data = JSON.parse(fs.readFileSync(path.join(source, 'cases.json'), 'utf8'));
const code = fs.readFileSync(path.join(source, 'demo-host.js'), 'utf8').replace("import data from './cases.json';", 'const data = {catalog: [], cases: []};');
const {DemoEngine} = await import('data:text/javascript,' + encodeURIComponent(code));
let seed = 20261225, frames = 0, endings = {solved: 0, failed: 0, investigating: 0};
const pick = list => list[(seed = Math.imul(seed, 1103515245) + 12345 >>> 0) % 65521 % list.length];
await pool(data.cases.flatMap(record => [1, 2, 3].map(() => async () => {
  const {places, people} = record.state, suspects = people.filter(p => p.suspect);
  const moves = [...places.map(p => 'go ' + p.id), ...people.map(p => 'ask ' + p.id), 'hint', 'hint', 'go nowhere', ...suspects.map(p => 'accuse ' + p.id)];
  const commands = Array.from({length: 22}, () => pick(moves)).flatMap(c => c.startsWith('accuse') ? [c, pick(['yes', 'no', 'hint', 'yes'])] : [c]);
  const demo = new DemoEngine(record), [start, ...real] = await play(['--code', record.state.code], commands);
  assert.deepEqual(demo.state, start.state, 'initial state of ' + record.state.code);
  real.forEach((frame, i) => {
    const events = demo.step(commands[i]);
    assert.deepEqual(events, frame.events, `${record.state.code} events after "${commands[i]}"`);
    assert.deepEqual(demo.state, frame.state, `${record.state.code} state after "${commands[i]}"`);
    frames++;
  });
  endings[demo.state.phase]++;
})));
console.log(`PASS: ${data.cases.length} cases, ${frames} moves identical to the Mercury engine.`, endings);
