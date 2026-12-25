// Talks to the compiled Mercury engine through its JSON-lines protocol.
// CASE_ENGINE: path of the executable. CASE_ENGINE_CWD: folder with data/ and scenarios/.
import {spawn} from 'node:child_process';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
const binary = process.env.CASE_ENGINE ?? path.join(root, process.platform === 'win32' ? 'CaseClosed.exe' : 'bin/caseclosed');
const cwd = process.env.CASE_ENGINE_CWD ?? root;
const rename = process.env.CASE_ENGINE_RENAME?.split('=');   // optional "Old=New" label swap

export function run(args, commands = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, {cwd});
    let out = '', err = '';
    child.stdout.setEncoding('utf8').on('data', d => out += d);
    child.stderr.setEncoding('utf8').on('data', d => err += d);
    child.on('error', reject).on('close', () => {
      if (rename) out = out.replaceAll(rename[0], rename[1]);
      const frames = [], other = [];
      let events = [];
      for (const line of out.split(/\r?\n/).filter(Boolean)) {
        const event = JSON.parse(line);
        if (event.type === 'snapshot') { frames.push({state: JSON.parse(event.message), events}); events = []; }
        else { events.push(event); other.push(event); }
      }
      err ? reject(new Error(err)) : resolve({frames, events: other});
    });
    child.stdin.on('error', () => {});
    child.stdin.end(commands.map(c => c + '\n').join(''));
  });
}
export const play = (args, commands) => run(['--visual-protocol', ...args], commands).then(r => r.frames);
export async function pool(jobs, size = 6) {
  const results = [], queue = jobs.entries();
  await Promise.all(Array.from({length: size}, async () => { for (const [i, job] of queue) results[i] = await job(); }));
  return results;
}
