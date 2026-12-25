// Small helpers shared by the screens.
import { portrait } from './portrait.js';

export const $ = id => document.getElementById(id);
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'data') Object.assign(node.dataset, value);
    else if (key.startsWith('aria-')) node.setAttribute(key, value);
    else if (value !== undefined) node[key] = value;
  }
  node.append(...children.filter(child => child !== null && child !== undefined && child !== false));
  return node;
}
export const time = slot => String(Math.floor(slot / 6)).padStart(2, '0') + ':' + String(slot % 6 * 10).padStart(2, '0');
export const shortName = name => name.replace(/^(Main Building|Blackwood|\d\w\w-floor) /, '').replace(/^./, c => c.toUpperCase());
// The engine counts in ten-minute slots; people think in minutes.
export const plain = text => text.split(' | ').at(-1).replace(/The gap is (\d+) slot\(s\); walking there takes (\d+)\./g, (_, gap, walk) => `That is ${gap * 10} minutes from the crime, and the walk takes ${walk * 10}.`);

const faces = new Map();
export function face(person, tone = 'cool') {
  const key = person.name + tone + person.look;
  if (!faces.has(key)) faces.set(key, portrait(person.name, 220, 240, tone, person.look));
  const source = faces.get(key), copy = el('canvas', { width: source.width, height: source.height });
  copy.getContext('2d').drawImage(source, 0, 0);
  return copy;
}
export function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window: play on without saving */ }
}
