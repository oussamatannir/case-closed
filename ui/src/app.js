// The game interface. All rules live in the engine; this file shows its state
// and sends it commands. The host is the Windows app or the browser demo.
import './app.css';
import * as audio from './audio.js';
import { createCampus } from './campus.js';
import { createDemoHost } from './demo-host.js';
import { centreCrime, paintDesk, polaroid, renderDesk, setRain, showSheet } from './desk.js';
import { $, el, face, plain, readStore, shortName, time, writeStore } from './dom.js';
import { addResult, renderRecord, summary } from './record.js';

const { sfx } = audio;
const host = window.chrome?.webview ?? createDemoHost();
const SCREENS = ['menu', 'scene', 'board', 'verdict'], LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const narrow = matchMedia('(max-width: 900px)');
let screen = 'menu', catalog = [], state, busy = true, hasSave = false, view = 'map', fileTab = 'people', selected, inside = false, marks = {}, message = '', fresh = 0, noticeTimer, focusId, accused;

let campus;
try {
  campus = createCampus($('gl'), { onPick: id => id ? enter(id) : inside && leave(), onHover: id => { for (const pin of document.querySelectorAll('.room')) pin.classList.toggle('lit', pin.id === 'room-' + id); if (id) sfx.tick(); }, onThunder: () => sfx.thunder() });
} catch { // no graphics card: a still picture and the room list do the same job
  document.body.classList.add('flat');
  campus = { pins: {}, setCase() {}, focus() {}, hover() {}, flash() {}, stopOpening() {}, setInset() {}, setActive() {}, startOpening(onBeat) { onBeat(3); } };
}

const place = id => state?.places.find(p => p.id === id), person = id => state?.people.find(p => p.id === id);
const suspects = () => state.people.filter(p => p.suspect);
const seen = text => text.replace(/, \d\d:\d\d$/, '');

function notify(text, error = false) {
  clearTimeout(noticeTimer); $('toast').textContent = text; $('toast').classList.toggle('error', error); $('toast').hidden = !text;
  if (text) noticeTimer = setTimeout(() => { $('toast').hidden = true; }, error ? 7000 : 4400);
}
function send(kind, fields = {}) {
  if (busy) return;
  busy = true; focusId = document.activeElement?.id; host.postMessage({ kind, ...fields }); refresh();
}
const command = text => send('command', { command: text });

function show(next, focus = true) {
  const changed = screen !== next; screen = next; document.body.dataset.screen = next;
  for (const id of SCREENS) $(id).hidden = id !== next;
  if (next !== 'scene') campus.stopOpening();
  frameCampus();
  if (changed && focus) $({ menu: 'open', scene: 'skip', board: 'investigate', verdict: 'new-case' }[next])?.focus({ preventScroll: true });
  if (changed) $(next).scrollTop = 0;
  refresh();
}
function frameCampus() {
  const onDesk = screen === 'verdict' || screen === 'board' && view !== 'map', small = narrow.matches;
  campus.setInset(screen === 'board' ? small ? { top: 104, right: 0, bottom: innerHeight * .5 - 40 } : { top: 128, right: 410, bottom: 190 } : { right: 0, bottom: small ? innerHeight * .42 : 0 });
  campus.setActive(!onDesk); setRain(onDesk && !document.body.classList.contains('flat')); if (onDesk) paintDesk();
}
function refresh() {
  const canAct = !busy && state?.phase === 'investigating';
  $('top-code').hidden = !state || !['board', 'verdict'].includes(screen); $('top-code').textContent = state?.code ?? ''; $('top-code').disabled = busy;
  $('top-save').hidden = screen !== 'board'; $('top-save').disabled = !canAct;
  $('hint').disabled = !canAct || !state?.hints; $('brand').disabled = busy;
  $('open').disabled = $('play-code').disabled = busy || !catalog.length; $('resume').disabled = busy || !hasSave; $('resume').hidden = !hasSave;
  $('new-case').disabled = $('replay-case').disabled = busy;
  for (const control of document.querySelectorAll('[data-game-action]')) control.disabled = !canAct || control.dataset.unavailable === 'true';
}
function scenarioLevels() {
  const chosen = catalog.find(s => s.id === $('scenario').value);
  for (const option of $('level').options) option.disabled = !!chosen && !chosen.levels.includes(option.value);
  if ($('level').selectedOptions[0]?.disabled) $('level').value = chosen.levels[0];
}
function menuRecord() {
  const { all, won, rank } = summary();
  $('show-record').textContent = all.length ? `Detective record: ${won} of ${all.length} closed${rank ? ', best rank ' + rank : ''}` : 'Detective record';
}

// ---- opening ---------------------------------------------------------------
function startScene() {
  const trace = state.clues.find(c => c.type === 'trace');
  const captions = ['A quiet room, moments before.', 'Someone comes in. Nobody sees a face.', seen(plain(trace.text)).replace(' ' + place(state.location).name, ''), `${state.client} asks for your help. ${state.story}`];
  $('scene-title').textContent = state.title; $('scene-location').textContent = `${place(state.location).name}, ${time(state.slot)}`;
  inside = false; campus.setCase(state.places, state.location); show('scene');
  campus.startOpening(beat => { $('scene-caption').textContent = captions[beat]; if (beat === 1) sfx.move(); if (beat === 2) sfx.clue(); });
}

// ---- investigation ---------------------------------------------------------
function startBoard() {
  campus.stopOpening(); selected = state.location; inside = false; view = 'map'; fileTab = narrow.matches || document.body.classList.contains('flat') ? 'rooms' : 'people'; message = ''; fresh = 0;
  marks = readStore('marks:' + state.code, {}); campus.setCase(state.places, state.location);
  $('map').replaceChildren(...state.places.map(p => {
    const pin = el('button', { id: 'room-' + p.id, class: 'room' + (p.id === state.location ? ' crime' : '') }, el('span', {}, shortName(p.name)));
    pin.onclick = () => enter(p.id); pin.onmouseenter = () => campus.hover(p.id); pin.onmouseleave = () => campus.hover(null); return pin;
  }));
  for (const id in campus.pins) delete campus.pins[id];
  for (const p of state.places) campus.pins[p.id] = $('room-' + p.id);
  campus.focus(null); renderBoard(); switchView('map'); show('board');
}
function enter(id) { selected = id; inside = true; message = ''; campus.focus(id); sfx.move(); renderRoom(); refresh(); if (view !== 'map') switchView('map'); $('investigate').focus({ preventScroll: true }); }
function leave() { inside = false; campus.focus(null); sfx.move(); renderRoom(); refresh(); }
function switchView(next) {
  if (view !== next) notify(''); view = next; const desk = next !== 'map';
  $('map-view').inert = desk; $('map-view').classList.toggle('covered', desk); $('desk-view').hidden = !desk;
  for (const [id, name] of [['show-map', 'map'], ['show-board', 'plan'], ['show-time', 'time']]) $(id).setAttribute('aria-pressed', name === next);
  frameCampus(); if (desk) { showSheet(next); $('desk-view').scrollTop = 0; } refresh();
}

function renderBoard() {
  $('case-title').textContent = state.title; $('case-story').textContent = `${state.story} ${place(state.location).name}, ${time(state.slot)}.`;
  const pips = el('span', { class: 'pips', 'aria-hidden': 'true' }, ...Array.from({ length: state.actionLimit }, (_, i) => el('i', { class: i < state.actions ? '' : 'used' })));
  $('meters').replaceChildren(...[['Actions', state.actions + '/' + state.actionLimit, pips], ['Hints', state.hints], ['Tries', state.tries], ['Points', state.points], ['Rank', state.rank]]
    .map(([label, value, extra]) => el('div', { class: 'meter' }, el('small', {}, label), el('b', {}, String(value)), extra)));
  $('hint-cost').textContent = state.hints ? `${state.hints} left, 15 points each` : 'No hints left';
  renderRoom(); renderFile();
  renderDesk({ state, marks, onMark: mark, onRoom: id => enter(id), onAccuse: accuse, table: timeline() });
  refresh();
}
function renderRoom() {
  const room = place(selected) ?? place(state.location), crime = room.id === state.location, found = state.clues.filter(c => c.source === room.id && c.type !== 'trace').length;
  for (const p of state.places) { const pin = $('room-' + p.id); pin.classList.toggle('done', p.visited); pin.classList.toggle('selected', p.id === room.id); pin.setAttribute('aria-pressed', p.id === room.id); pin.setAttribute('aria-label', p.name + (p.id === state.location ? ', crime scene' : '') + (p.visited ? ', searched' : '')); }
  $('map').classList.toggle('inside', inside); $('map-view').classList.toggle('inside', inside);
  const distance = crime ? 'The crime happened here.' : room.travel === 1 ? 'Same building as the crime, a 10 minute walk.' : `The other building, a ${room.travel * 10} minute walk from the crime.`;
  const search = el('button', { id: 'investigate', class: 'go', disabled: room.visited || state.actions === 0, data: { gameAction: '', unavailable: room.visited || state.actions === 0 } }, room.visited ? 'Already searched' : state.actions ? 'Search this room' : 'No actions left');
  search.onclick = () => { sfx.paper(); command('go ' + room.id); };
  const back = inside && el('button', { class: 'plain' }, 'Back to campus'); if (back) back.onclick = leave;
  $('location-info').replaceChildren(el('h2', {}, room.name), el('p', {}, room.visited ? found ? `${found} ${found === 1 ? 'clue' : 'clues'} found here. ${distance}` : `Nothing useful here. ${distance}` : distance), el('div', { class: 'buttons' }, search, back));
}
function mark(id) {
  marks[id] = { '': 'Cleared', Cleared: 'Lead', Lead: '' }[marks[id] || '']; writeStore('marks:' + state.code, marks); sfx.pencil(3);
  const from = document.activeElement?.dataset?.photo; fresh = 0; renderBoard();
  (from ? document.querySelector(`[data-photo="${id}"]`) : $('mark-' + id))?.focus({ preventScroll: true });
}
function accuse(id) { accused = id; command('accuse ' + id); }

function renderFile() {
  for (const tab of ['rooms', 'people', 'notes']) $('show-' + tab).setAttribute('aria-pressed', fileTab === tab);
  $('show-notes').textContent = 'Notebook ' + state.clues.length;
  const root = $('file-content'), scroll = root.dataset.tab === fileTab && !fresh ? root.scrollTop : 0; root.dataset.tab = fileTab;
  if (fileTab === 'notes') root.replaceChildren(...(message ? [el('p', { class: 'inspector' }, message)] : []), ...[...state.clues].reverse().map((c, i) => {
    const kind = { record: 'Record', testimony: 'Witness', trace: 'The crime', sound: 'Sound' }[c.type] ?? 'Evidence', note = el('article', { class: 'note' + (i < fresh ? ' new' : '') }, el('b', {}, `${time(c.slot)}, ${kind.toLowerCase()}`), seen(plain(c.text)));
    note.style.animationDelay = i * .12 + 's'; return note;
  }));
  else if (fileTab === 'rooms') root.replaceChildren(...state.places.map(p => {
    const row = el('button', { class: 'room-row' + (p.visited ? ' done' : ''), 'aria-pressed': p.id === selected }, el('strong', {}, p.name), el('small', {}, p.id === state.location ? 'Crime scene' : p.visited ? 'Searched' : p.travel * 10 + ' min walk'));
    row.onclick = () => { enter(p.id); renderFile(); refresh(); }; return row;
  }));
  else root.replaceChildren(el('h2', {}, 'Suspects'), ...suspects().map(personCard), el('h2', {}, 'Witnesses'), ...state.people.filter(p => !p.suspect).map(personCard));
  root.scrollTop = scroll;
}
function personCard(p) {
  const ask = el('button', { id: 'ask-' + p.id, disabled: p.visited || state.actions === 0, data: { gameAction: '', unavailable: p.visited || state.actions === 0 } }, p.visited ? 'Asked' : 'Ask'); ask.onclick = () => { sfx.tick(); command('ask ' + p.id); };
  const buttons = [ask];
  if (p.suspect) {
    const note = el('button', { id: 'mark-' + p.id, class: 'mark ' + (marks[p.id] || ''), title: 'Your own note: cleared, lead, or no mark' }, marks[p.id] || 'Mark'); note.onclick = () => mark(p.id);
    const name = el('button', { id: 'accuse-' + p.id, class: 'accuse', data: { gameAction: '', unavailable: state.tries === 0 } }, 'Accuse'); name.onclick = () => accuse(p.id);
    buttons.push(note, name);
  }
  return el('article', { class: 'person' }, face(p), el('div', {}, el('strong', {}, p.name), el('small', {}, p.name === state.client ? p.role + ', asked for your help' : p.role), el('div', { class: 'person-actions' }, ...buttons)));
}
function timeline(truth) {
  const slots = [-2, -1, 0, 1, 2].map(d => state.slot + d), crime = s => s === state.slot ? 'crime-time' : '';
  return el('div', { class: 'table-scroll', tabIndex: 0, 'aria-label': 'Timeline table' }, el('table', { class: 'timeline' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Suspect'), ...slots.map(s => el('th', { scope: 'col', class: crime(s) }, time(s))))),
    el('tbody', {}, ...suspects().map(p => el('tr', {}, el('th', { scope: 'row' }, p.name), ...slots.map(s => {
      const names = [...new Set((truth ?? state.clues).filter(c => c.person === p.id && c.slot === s).map(c => place(c.place)?.name ?? c.place))];
      return el('td', { class: truth && p.id === state.culprit && s === state.slot ? 'revealed' : crime(s) }, names.join(' / ') || '–');
    }))))));
}

// ---- verdict ---------------------------------------------------------------
function showVerdict(events) {
  const won = state.phase === 'solved', culprit = person(state.culprit), counted = addResult(state);
  notify(''); $('stamp').textContent = won ? 'CASE CLOSED' : 'CASE COLD'; $('stamp').classList.toggle('cold', !won);
  $('culprit').textContent = (culprit?.name ?? 'The culprit') + (won ? ' did it.' : ' got away.'); $('culprit-photo').replaceChildren(culprit ? polaroid(culprit, { tabIndex: -1 }) : '');
  $('result-title').textContent = won ? 'You named the only person without an alibi.' : 'You ran out of accusations. Here is what you missed.';
  $('result-score').textContent = `${state.points} points, ${state.rank}. ${LEVELS[state.level]}, ${state.code}.` + (counted ? '' : ' Already in your record, so this run does not count again.');
  $('proof').replaceChildren(...events.filter(e => e.type === 'proof' && e.message !== 'Deduction proof:').map(e => el('li', {}, plain(e.message))));
  $('true-timeline').replaceChildren(timeline(state.truth)); show('verdict'); centreCrime($('true-timeline')); setTimeout(sfx.thud, 520); setTimeout(won ? sfx.clue : sfx.empty, 900);
}
function openConfirm() {
  const suspect = person(accused); $('confirm-title').textContent = `Accuse ${suspect?.name ?? 'this suspect'}?`; $('confirm-photo').replaceChildren(suspect ? polaroid(suspect, { tabIndex: -1 }) : '');
  $('confirm-text').textContent = `${state.tries} ${state.tries === 1 ? 'try' : 'tries'} left. A wrong name costs 30 points.`;
  if (!$('confirmation').open) $('confirmation').showModal(); $('confirm-no').focus(); sfx.paper();
}

// ---- messages from the host ------------------------------------------------
host.addEventListener('message', ({ data }) => {
  busy = false; if (data.hasSave !== undefined) hasSave = data.hasSave;
  if (data.kind === 'catalog') { catalog = data.scenarios; $('scenario').append(...catalog.map(s => new Option(s.title, s.id))); scenarioLevels(); if (data.example) $('replay').placeholder = data.example; }
  else if (data.kind === 'menu') { state = undefined; campus.setCase([], null); menuRecord(); show('menu'); notify(''); }
  else if (data.kind === 'error') notify(data.message, true);
  else if (data.kind === 'notice') notify(data.message);
  else if (data.kind === 'frame') {
    const events = data.frame.events, known = state?.code === data.frame.state.code ? state.clues.length : 0; state = data.frame.state;
    [...suspects(), ...state.people.filter(p => !p.suspect)].forEach((p, i) => { p.look = i % 5; }); // tell neighbours apart
    if (data.entrance === 'scene') startScene();
    else if (data.entrance === 'board') { startBoard(); notify('Saved investigation restored.'); }
    else if (state.phase !== 'investigating') showVerdict(events);
    else {
      fresh = state.clues.length - known; const has = type => events.find(e => e.type === type), note = has('hint') ?? has('wrong') ?? has('clue') ?? has('message') ?? has('error') ?? has('save'), clues = events.filter(e => e.type === 'clue').length;
      if (note) {
        message = has('hint') || has('wrong') ? plain(note.message) : '';
        if (clues || message) fileTab = 'notes';
        if (clues) { sfx.clue(); sfx.pencil(10); campus.flash(selected); } else if (has('wrong')) sfx.thud(); else if (has('hint')) sfx.clue(); else if (has('message')) sfx.empty();
        notify(clues > 1 ? clues + ' new clues in the notebook.' : plain(note.message), note.type === 'error');
      }
      renderBoard(); fresh = 0;
      if (has('confirm')) openConfirm(); else $(focusId)?.focus({ preventScroll: true });
    }
  }
  refresh();
});

// ---- controls --------------------------------------------------------------
$('scenario').onchange = scenarioLevels;
$('open').onclick = () => { sfx.paper(); send('open', { level: $('level').value, scenario: $('scenario').value }); };
$('resume').onclick = () => send('resume');
$('replay-form').onsubmit = e => { e.preventDefault(); send('open', { code: $('replay').value.trim() }); };
$('skip').onclick = () => { sfx.paper(); startBoard(); };
$('brand').onclick = () => { if (screen !== 'menu') send('menu'); };
$('new-case').onclick = () => send('menu');
$('replay-case').onclick = () => send('open', { code: state.code });
$('top-code').onclick = () => send('copy', { code: state.code });
$('top-save').onclick = () => command('save');
$('hint').onclick = () => command('hint');
$('show-map').onclick = () => { sfx.tick(); switchView('map'); };
$('show-board').onclick = () => { sfx.paper(); switchView('plan'); };
$('show-time').onclick = () => { sfx.paper(); switchView('time'); };
for (const tab of ['rooms', 'people', 'notes']) $('show-' + tab).onclick = () => { sfx.tick(); fileTab = tab; message = ''; renderFile(); refresh(); };
const answer = yes => { $('confirmation').close(); command(yes ? 'yes' : 'no'); };
$('confirm-yes').onclick = () => answer(true); $('confirm-no').onclick = () => answer(false);
$('confirmation').addEventListener('cancel', e => { e.preventDefault(); answer(false); });
$('help').onclick = () => { sfx.paper(); $('guide').showModal(); };
$('show-record').onclick = () => { sfx.paper(); renderRecord($('record-body')); $('record').showModal(); };
for (const close of document.querySelectorAll('[data-close]')) close.onclick = () => close.closest('dialog').close();
for (const id of ['guide', 'record']) $(id).addEventListener('click', e => { if (e.target === $(id)) $(id).close(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && screen === 'board' && !document.querySelector('dialog[open]')) { if (view !== 'map') switchView('map'); else if (inside) leave(); } });
addEventListener('resize', frameCampus); narrow.addEventListener('change', () => { if (screen === 'board') { if (!narrow.matches && fileTab === 'rooms') fileTab = 'people'; renderFile(); refresh(); } });

// Browsers only allow sound after a click or key press.
function soundState() { $('sound').setAttribute('aria-pressed', audio.on); document.body.classList.toggle('sounding', audio.on); }
function toggleSound() { audio.toggle(); soundState(); setTimeout(soundState, 200); writeStore('case-closed:sound', audio.on); }
$('sound').onclick = $('recorder').onclick = toggleSound;
function firstGesture(e) {
  removeEventListener('pointerdown', firstGesture); removeEventListener('keydown', firstGesture);
  if (readStore('case-closed:sound', true) && !e.target.closest?.('#sound,#recorder')) audio.start().then(soundState).catch(() => {});
}
addEventListener('pointerdown', firstGesture); addEventListener('keydown', firstGesture);
document.addEventListener('visibilitychange', () => { if (audio.on) audio.pause(document.hidden); });

menuRecord(); frameCampus(); refresh(); host.postMessage({ kind: 'ready' });
