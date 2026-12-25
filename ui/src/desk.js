// The evidence board: photos, red string, a plan of the campus and a notebook on a desk.
import { $, el, face, plain, shortName, time } from './dom.js';

const SVG = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 11;
const random = () => {
  seed = Math.imul(seed ^ seed >>> 15, seed | 1); seed ^= seed + Math.imul(seed ^ seed >>> 7, seed | 61);
  return ((seed ^ seed >>> 14) >>> 0) / 4294967296;
};
const svg = (tag, attributes) => { const node = document.createElementNS(SVG, tag); for (const k in attributes) node.setAttribute(k, attributes[k]); return node; };

// ---- wood and paper, painted once ------------------------------------------
const grid = Float32Array.from({ length: 65536 }, random), smooth = t => t * t * (3 - 2 * t);
function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), a = smooth(x - X), b = smooth(y - Y), at = (i, j) => grid[(X + i & 255) | ((Y + j & 255) << 8)];
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}
function paint(w, h, shade, type = 'image/png') {
  const canvas = el('canvas', { width: w, height: h }), c = canvas.getContext('2d'), image = c.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const p = shade(x, y); image.data[i] = p[0]; image.data[i + 1] = p[1]; image.data[i + 2] = p[2]; image.data[i + 3] = p[3] ?? 255; }
  c.putImageData(image, 0, 0); return `url(${canvas.toDataURL(type, .88)})`;
}
const wood = () => paint(1200, 750, (x, y) => {
  const board = Math.floor(y / 150), edge = y % 150, o = board * 37.7, n = noise(x * .0042 + o, y * .026 + o) * 3 + noise(x * .013 + o, y * .07) * .8;
  const ring = Math.sin((n + y * .02) * 9) * .5 + .5, fibre = noise(x * .024, y * 1.3 + o) * .6 + noise(x * .1, y * 2.7) * .4;
  const v = (.42 + ring * .24 + fibre * .3 + (grid[board * 7 + 3] - .5) * .18) * (edge < 2 ? .25 : edge < 4 ? .7 : edge > 147 ? .6 : 1) * (1.12 - Math.hypot(x - 540, y - 300) / 1300);
  return [132 * v + 12, 78 * v + 7, 44 * v + 4];
}, 'image/jpeg');
const paper = (w, h, tint, stain) => paint(w, h, (x, y) => {
  const grain = noise(x * .013, y * .013) * .55 + noise(x * .05, y * .05) * .25 + noise(x * .4, y * .4) * .2, d = Math.min(x, y, w - x, h - y);
  if (d < noise(x * .05, y * .05) * 4 - 1.6) return [0, 0, 0, 0];
  let v = .92 + grain * .15 - Math.exp(-d / 26) * .16;
  const cup = Math.abs(Math.hypot(x - w * .86, y - h * .84) - 52); if (stain && cup < 4) v -= .09 * (1 - cup / 4) * noise(x * .04, y * .04) * 1.8;
  return [tint[0] * v, tint[1] * v, tint[2] * v * (1 - Math.exp(-d / 40) * .09)];
});
let painted = false;
export function paintDesk() {
  if (painted) return; painted = true;
  const style = document.documentElement.style;
  style.setProperty('--wood', wood()); style.setProperty('--plan-paper', paper(720, 560, [236, 221, 186], true)); style.setProperty('--note-paper', paper(508, 392, [243, 236, 212]));
  for (const reel of document.querySelectorAll('.reel')) {
    reel.append(svg('circle', { cx: 42, cy: 42, r: 41, fill: '#0b0a09', stroke: '#a8a294', 'stroke-width': 2 }), svg('circle', { cx: 42, cy: 42, r: 31, fill: '#3a2317' }),
      ...[0, 120, 240].map(a => svg('path', { d: 'M42 42 L38 6 A37 37 0 0 1 46 6Z', fill: '#b9b3a4', transform: `rotate(${a} 42 42)` })), svg('circle', { cx: 42, cy: 42, r: 13, fill: '#c9c3b4' }), svg('circle', { cx: 42, cy: 42, r: 5, fill: '#1b1a18' }));
  }
}

// ---- the plan --------------------------------------------------------------
const wobble = (x1, y1, x2, y2) => Array.from({ length: 2 }, () => { const j = () => (random() - .5) * 3; return `M${x1 + j()} ${y1 + j()}Q${(x1 + x2) / 2 + j()} ${(y1 + y2) / 2 + j()} ${x2 + j()} ${y2 + j()}`; }).join('');
function furniture(id, x, y, w, h) {
  const f = y + h - 8, r = x + w - 16; let d = '';
  if (id.includes('caf')) for (let i = 0; i < 3; i++) d += `M${r - 24 - i * 34} ${f - 20}h24m-12 0v20`;
  else if (id.includes('lab')) for (let i = 0; i < (w > 300 ? 6 : 3); i++) d += `M${r - 28 - i * 36} ${f - 18}h28m-24 0v18m20-18v18m-20-22h16v-15h-16z`;
  else if (id.includes('entrance')) d += `M${r - 52} ${f}v-48h26v48m0-48h26v48m-29-24v4m6-4v4`;
  else if (id.includes('office')) d += `M${r - 60} ${f - 22}h60m-54 0v22m48-22v22m-12-22v-14l-8-7m-46 43`;
  else for (let i = 0; i < 3; i++) d += `M${r - 24 - i * 32} ${f - 17}h24m-20 0v17m16-17v17`;
  return d;
}
const BUILDINGS = [['Blackwood', 42, 416, [5, 4, 0], 126], ['Main', 534, 222, [3, 0], 258]], ROW = 132;
function drawPlan(state, onRoom) {
  let walls = '', thin = '', ground = '';
  const cells = [];
  for (const [building, left, width, floors, top] of BUILDINGS) floors.forEach((floor, row) => {
    const rooms = state.places.filter(p => p.building === building && p.floor === floor), w = width / Math.max(1, rooms.length), y = top + row * ROW;
    if (!rooms.length) walls += wobble(left, y, left + width, y) + wobble(left, y, left, y + ROW) + wobble(left + width, y, left + width, y + ROW) + wobble(left, y + ROW, left + width, y + ROW);
    rooms.forEach((p, i) => {
      const x = left + i * w; walls += wobble(x, y, x + w, y) + wobble(x, y, x, y + ROW) + wobble(x + w, y, x + w, y + ROW) + wobble(x, y + ROW, x + w, y + ROW);
      thin += furniture(p.id, x, y, w, ROW);
      const crime = p.id === state.location, cell = el('button', { class: 'cell' + (crime ? ' crime' : ''), data: { cell: p.id }, title: 'Go to this room' }, shortName(p.name),
        crime && el('small', {}, 'crime, ' + time(state.slot)), p.visited && el('span', { class: 'searched' }, state.clues.some(c => c.source === p.id && c.type !== 'trace') ? 'Searched' : 'Nothing'));
      Object.assign(cell.style, { left: x / 8 + '%', top: y / 6.24 + '%', width: w / 8 + '%', height: ROW / 6.24 + '%' });
      cell.onclick = () => onRoom(p.id); cells.push(cell);
    });
  });
  for (let i = 0; i < 56; i++) ground += `M${30 + i * 13.3} 540l-9 12`;
  const art = svg('svg', { viewBox: '0 0 800 624' }), text = (value, x, y, size, family, fill) => { const t = svg('text', { x, y, 'font-size': size, 'font-family': family, fill }); t.textContent = value; return t; };
  const line = (d, width, extra = {}) => svg('path', { d, fill: 'none', stroke: '#33291d', 'stroke-width': width, ...extra });
  art.append(line(walls, 2), line(thin, 1.5, { 'stroke-opacity': .55 }), line('M20 540L780 538', 2.4), line(ground, 1, { 'stroke-opacity': .6 }), line('M462 508Q496 486 530 508', 1.4, { 'stroke-dasharray': '7 6' }),
    text('Blackwood', 44, 112, 24, 'Special Elite', '#33291d'), text('Main', 536, 244, 24, 'Special Elite', '#33291d'), text('20 min', 464, 478, 28, 'Reenie Beanie', '#28457a'), text('10 min inside a building. Seen too far away to walk it? Not them.', 42, 594, 32, 'Reenie Beanie', '#28457a')); art.lastChild.setAttribute('class', 'plan-note');
  $('plan').replaceChildren(art, ...cells);
}

// ---- photos and string -----------------------------------------------------
const drawn = new Set();
let view = null;
function drawStrings() {
  const layer = $('strings'), desk = $('desk'); layer.replaceChildren();
  if (!view || $('desk-view').hidden || $('plan-sheet').hidden) return;
  const { state, marks } = view, origin = desk.getBoundingClientRect(), used = {};
  layer.setAttribute('viewBox', `0 0 ${desk.scrollWidth} ${desk.scrollHeight}`); layer.style.height = desk.scrollHeight + 'px';
  const spots = Object.fromEntries([...document.querySelectorAll('[data-cell]')].map(c => [c.dataset.cell, c.getBoundingClientRect()]));
  const sightings = state.clues.filter(c => state.people.some(p => p.id === c.person && p.suspect) && spots[c.place]);
  sightings.forEach((clue, index) => {
    const photo = document.querySelector(`[data-photo="${clue.person}"]`).getBoundingClientRect(), room = spots[clue.place], n = used[clue.place] = (used[clue.place] ?? -1) + 1;
    const x1 = photo.left + photo.width / 2 - origin.left, y1 = photo.top + 7 - origin.top, x2 = room.left - origin.left + room.width * (.5 + (n % 4) * .13), y2 = room.top - origin.top + room.height * (.56 + (n % 2) * .16);
    const sag = Math.min(60, 24 + index * 5), d = `M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.max(y1, y2) * .55 + Math.min(y1, y2) * .45 + sag} ${x2} ${y2}`;
    const group = svg('g', { class: 'strand' + (marks[clue.person] === 'Cleared' ? ' cleared' : ''), 'data-strand': clue.person }), shade = svg('path', { d, class: 'shade' }), thread = svg('path', { d, class: 'thread' });
    group.append(shade, thread); layer.append(group);
    const length = thread.getTotalLength(), tag = thread.getPointAtLength(length * (.84 - n % 3 * .13)), key = state.code + clue.text;
    const label = svg('g', { transform: `translate(${tag.x} ${tag.y}) rotate(${(index % 3 - 1) * 5})` }), text = svg('text', { 'text-anchor': 'middle', y: 5 }); text.textContent = time(clue.slot);
    label.append(svg('rect', { x: -26, y: -12, width: 52, height: 23, rx: 2 }), text); group.append(label, svg('circle', { cx: x2, cy: y2, r: 6, class: 'pin' }), svg('circle', { cx: x1, cy: y1, r: 7, class: 'pin' }));
    if (!drawn.has(key) && !calm) for (const p of [shade, thread]) { p.style.strokeDasharray = length; p.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: 1200, delay: index * 90, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'backwards' }).finished.then(() => { p.style.strokeDasharray = ''; }).catch(() => {}); }
    drawn.add(key);
  });
}
function highlight(id) { for (const strand of document.querySelectorAll('.strand')) strand.classList.toggle('faded', !!id && strand.dataset.strand !== id); }

export function polaroid(person, props = {}) { return el('button', { class: 'polaroid', ...props }, face(person, 'warm'), el('span', {}, person.name)); }
export function renderDesk({ state, marks, onMark, onRoom, onAccuse, table }) {
  view = { state, marks }; const shared = $('known').dataset.code === state.code, before = shared ? Number($('known').dataset.count) : state.clues.length;
  drawPlan(state, onRoom);
  const suspects = state.people.filter(p => p.suspect); $('photos').dataset.count = suspects.length;
  $('photos').replaceChildren(...suspects.map(p => {
    const mark = marks[p.id] || '', photo = polaroid(p, { data: { photo: p.id, mark }, title: 'Click to mark: cleared, lead, no mark', 'aria-label': `${p.name}. ${mark || 'Not marked'}. Change mark` });
    photo.onclick = () => onMark(p.id); photo.onmouseenter = photo.onfocus = () => highlight(p.id); photo.onmouseleave = photo.onblur = () => highlight(null);
    const accuse = el('button', { class: 'accuse-tag', disabled: state.tries === 0, data: { gameAction: '', unavailable: state.tries === 0 }, 'aria-label': 'Accuse ' + p.name }, 'Accuse'); accuse.onclick = () => onAccuse(p.id);
    return el('div', { class: 'photo' }, photo, accuse);
  }));
  $('known').replaceChildren(...[...state.clues].reverse().map((c, i) => el('li', { class: i < state.clues.length - before ? 'new' : '' }, el('b', {}, time(c.slot)), ' ' + plain(c.text).replace(/, \d\d:\d\d$/, ''))));
  Object.assign($('known').dataset, { code: state.code, count: state.clues.length });
  $('matches').replaceChildren(...Array.from({ length: state.actionLimit }, (_, i) => el('i', { class: i < state.actions ? '' : 'burnt' })), el('p', {}, `${state.actions} ${state.actions === 1 ? 'match' : 'matches'} left, one for each search. ${state.points} points.`));
  $('time-view').replaceChildren(el('h2', {}, 'Who was seen where'), table, el('p', { class: 'hand' }, 'Red column: the time of the crime.'));
  drawStrings();
}
export function showSheet(sheet) { $('plan-sheet').hidden = sheet !== 'plan'; $('time-view').hidden = sheet !== 'time'; centreCrime($('time-view')); drawStrings(); }
// On a phone the table scrolls sideways: start on the column that matters.
export function centreCrime(root) { const box = root.querySelector('.table-scroll'), cell = root.querySelector('thead .crime-time'); if (box && cell) box.scrollLeft = cell.offsetLeft - (box.clientWidth + 92 - cell.offsetWidth) / 2; }
let settle; const redraw = () => { clearTimeout(settle); settle = setTimeout(drawStrings, 80); };
new ResizeObserver(redraw).observe($('desk')); document.fonts?.ready.then(redraw);

// ---- rain on the window, projected over the desk ---------------------------
const drops = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 6, v: 0 }));
let raining = false;
export function setRain(on) { if (on && !raining && !calm) requestAnimationFrame(rain); raining = on; }
function rain() {
  if (!raining) return; requestAnimationFrame(rain); if (document.hidden) return;
  const canvas = $('drops'), w = innerWidth >> 1, h = innerHeight >> 1, c = canvas.getContext('2d'); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  c.clearRect(0, 0, w, h);
  for (const d of drops) {
    if (Math.random() < .006) d.v = .002 + Math.random() * .004; d.y += d.v; if (Math.random() < .02) d.v *= .2; if (d.y > 1.05) { d.y = -.05; d.x = Math.random(); }
    const x = d.x * w, y = d.y * h, glow = c.createRadialGradient(x - d.r * .2, y - d.r * .3, 0, x, y, d.r * 1.6); glow.addColorStop(0, '#dbeaff66'); glow.addColorStop(.6, '#0004'); glow.addColorStop(1, '#0000');
    c.fillStyle = glow; c.beginPath(); c.ellipse(x, y, d.r * 1.3, d.r * (1.7 + d.v * 300), 0, 0, 7); c.fill();
  }
}
