// The detective record: the first result of every case counts once.
import { el, readStore, writeStore } from './dom.js';

const KEY = 'case-closed:record', RANKS = ['Rookie', 'Constable', 'Inspector', 'Detective', 'Sherlock'];
const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export function addResult(state) {
  const all = readStore(KEY, []);
  if (all.some(r => r.code === state.code)) return false;
  all.push({ code: state.code, title: state.title, level: state.level, won: state.phase === 'solved', points: state.points, rank: state.rank });
  writeStore(KEY, all);
  return true;
}
export function summary() {
  const all = readStore(KEY, []), won = all.filter(r => r.won);
  let streak = 0, best = 0;
  for (const r of all) { streak = r.won ? streak + 1 : 0; best = Math.max(best, streak); }
  return { all, won: won.length, streak, best, rank: RANKS[Math.max(-1, ...won.map(r => RANKS.indexOf(r.rank)))] };
}
export function renderRecord(root) {
  const { all, won, streak, best, rank } = summary();
  if (!all.length) { root.replaceChildren(el('p', {}, 'No finished cases yet. Close one and it will be filed here.')); return; }
  const cell = (tag, text) => el(tag, tag === 'th' ? { scope: 'col' } : {}, String(text));
  root.replaceChildren(
    el('p', {}, `${won} of ${all.length} cases closed. ${won ? `Best rank ${rank}. ` : ''}Current streak ${streak}, longest ${best}.`),
    el('div', { class: 'table-scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ...['Case', 'Result', 'Points', 'Rank'].map(t => cell('th', t)))),
      el('tbody', {}, ...[...all].reverse().slice(0, 40).map(r => el('tr', {}, el('th', { scope: 'row' }, `${r.title}, ${LEVELS[r.level].toLowerCase()}`), cell('td', r.won ? 'Closed' : 'Cold'), cell('td', r.points), cell('td', r.rank)))))));
}
