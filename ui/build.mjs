// Builds one interface into two places: the Windows app and the browser demo.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path => fileURLToPath(new URL(path, import.meta.url));
for (const out of [here('../visual/web'), here('../demo')]) {
  rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/fonts', { recursive: true });
  await build({
    entryPoints: [here('src/app.js')], outdir: out, bundle: true, minify: true, format: 'iife', target: 'es2022', legalComments: 'linked',
    external: ['fonts/*', 'assets/*'], logLevel: 'warning'
  });
  for (const name of ['index.html', 'icon.svg']) cpSync(here('src/' + name), out + '/' + name);
  for (const folder of ['fonts', 'assets']) cpSync(here(folder), `${out}/${folder}`, { recursive: true });
  writeFileSync(out + '/THIRD-PARTY-NOTICES.txt', readFileSync(here('THIRD-PARTY-NOTICES.txt')));
  console.log(out, Math.round(statSync(out + '/app.js').size / 1024) + ' KB script');
}
