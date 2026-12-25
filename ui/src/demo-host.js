// Browser stand-in for the Windows host. It replays cases recorded from the
// Mercury engine, and speaks the same message protocol as visual/Program.cs.
import data from './cases.json';

const RANKS = [[90, 'Sherlock'], [75, 'Detective'], [60, 'Inspector'], [40, 'Constable'], [0, 'Rookie']];
const SAVE = 'case-closed:save';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const event = (type, message) => ({type, message});

export class DemoEngine {
  constructor(record) {
    this.record = record;
    this.state = structuredClone(record.state);
    this.used = {actions: 0, hints: 0, wrong: 0};
    this.history = [];
    this.pending = null;
  }
  score() {
    const {actions, hints, wrong} = this.used, s = this.state, first = this.record.state;
    s.actions = first.actions - actions; s.hints = first.hints - hints; s.tries = first.tries - wrong;
    s.points = Math.max(0, 100 - 2 * actions - 15 * hints - 30 * wrong);
    s.rank = RANKS.find(([least]) => s.points >= least)[1];
    return event('status', `Actions ${s.actions} | Hints ${s.hints} | Tries ${s.tries} | ${s.points} pts | ${s.rank}`);
  }
  learn(clue) { if (clue && !this.state.clues.some(c => same(c, clue))) this.state.clues.push(clue); }
  finish(phase) {
    const {culprit, truth, events} = this.record.ending;
    Object.assign(this.state, {phase, culprit, truth});
    return [events[0], this.score(), ...events.slice(1)];
  }
  step(command) {
    const s = this.state, [verb, id] = command.split(' ');
    if (this.pending) {
      if (command === 'no') { this.pending = null; return [event('message', 'Accusation cancelled.')]; }
      if (command !== 'yes') return [event('message', 'Type yes or no to finish the accusation.')];
      const suspect = this.pending; this.pending = null;
      if (suspect === this.record.ending.culprit) return [event('verdict', 'CASE CLOSED'), ...this.finish('solved')];
      const {text, clue} = this.record.wrong[suspect];
      this.used.wrong++; this.learn(clue); this.history.push('accuse ' + suspect, 'yes');
      return s.tries === 1 ? [event('wrong', text), event('verdict', 'CASE COLD'), ...this.finish('failed')] : [event('wrong', text), this.score()];
    }
    if (s.phase !== 'investigating') return [event('message', 'This case has ended.')];
    if (command === 'hint') {
      const hint = this.record.hints[this.used.hints];
      if (!hint) return [event('message', 'No more proof steps are available as hints.')];
      this.used.hints++; this.learn(hint.clue); this.history.push(command);
      return [event('hint', hint.text), this.score()];
    }
    const target = verb === 'go' ? s.places.find(p => p.id === id) : ['ask', 'accuse'].includes(verb) ? s.people.find(p => p.id === id) : null;
    if (!target || verb === 'accuse' && !target.suspect) return [event('error', 'Unknown command or ID. Use help, map, or look.')];
    if (verb === 'accuse') { this.pending = id; return [event('confirm', `Accuse ${target.name}? Type yes or no.`)]; }
    if (target.visited) return [event('message', 'Already checked. Nothing new.')];
    if (s.actions < 1) return [event('message', 'No actions left. Try the notebook, a hint, or an accusation.')];
    const found = this.record.sources[command].filter(c => !s.clues.some(k => same(k, c)));
    target.visited = true; this.used.actions++; found.forEach(c => this.learn(c)); this.history.push(command);
    return [...(found.length ? found.map(c => event('clue', c.text)) : [event('message', 'No useful records or testimony here.')]), this.score()];
  }
}

export function createDemoHost(store = globalThis.localStorage) {
  let engine, listener;
  const byCode = code => data.cases.find(c => c.state.code === code.toUpperCase());
  const saved = () => { try { return JSON.parse(store.getItem(SAVE)); } catch { return null; } };
  const reply = message => setTimeout(() => listener({data: structuredClone({hasSave: !!saved(), ...message})}));
  const frame = (events, entrance) => reply({kind: 'frame', entrance, frame: {state: engine.state, events}});
  return {
    demo: true,
    addEventListener: (_, callback) => { listener = callback; },
    postMessage(m) {
      if (m.kind === 'ready') return reply({kind: 'catalog', scenarios: data.catalog, example: data.cases.find(c => c.state.level === 'medium').state.code});
      if (m.kind === 'menu') { engine = null; return reply({kind: 'menu'}); }
      if (m.kind === 'copy') { navigator.clipboard?.writeText(m.code).catch(() => {}); return reply({kind: 'notice', message: 'Case code copied.'}); }
      if (m.kind === 'open') {
        const choices = m.code ? [byCode(m.code)].filter(Boolean) : data.cases.filter(c => c.state.level === m.level && (!m.scenario || c.state.scenario === m.scenario));
        if (!choices.length) return reply({kind: 'error', message: 'That code is not in the browser demo. Try CC-M-' + data.cases.find(c => c.state.level === 'medium').state.code.slice(5) + ', or build the full game to play any code.'});
        engine = new DemoEngine(choices[Math.floor(Math.random() * choices.length)]);
        return frame([], 'scene');
      }
      if (m.kind === 'resume') {
        const save = saved(), record = save && byCode(save.code);
        if (!record) return reply({kind: 'error', message: 'There is no saved investigation yet.'});
        engine = new DemoEngine(record); save.history.forEach(c => engine.step(c));
        return frame([event('load', 'Saved case restored.')], 'board');
      }
      if (m.kind === 'command' && engine) {
        if (m.command !== 'save') return frame(engine.step(m.command));
        try { store.setItem(SAVE, JSON.stringify({code: engine.state.code, history: engine.history})); }
        catch { return reply({kind: 'error', message: 'This browser blocked saving. Allow site data and try again.'}); }
        return frame([event('save', 'Case saved.')]);
      }
    }
  };
}
