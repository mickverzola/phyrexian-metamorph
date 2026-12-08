import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const nm = (p) => join(root, 'node_modules', p);

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'vendor'), { recursive: true });
mkdirSync(join(dist, 'fonts'), { recursive: true });

const tsc = spawnSync(process.execPath, [nm('typescript/bin/tsc'), '-p', join(root, 'tsconfig.json')], { stdio: 'inherit' });
if (tsc.status !== 0) process.exit(tsc.status ?? 1);

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
for (const file of walk(join(dist, 'js')).filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(file, 'utf8');
  const out = src.replace(/from\s*(['"])mediabunny\1/g, "from '/vendor/mediabunny.min.mjs'");
  if (out !== src) writeFileSync(file, out);
}
cpSync(nm('mediabunny/dist/bundles/mediabunny.min.mjs'), join(dist, 'vendor/mediabunny.min.mjs'));
cpSync(nm('mediabunny/LICENSE'), join(dist, 'vendor/mediabunny-LICENSE.txt'));

const fonts = {
  'inter/files/inter-latin-400-normal.woff2': 'inter-400.woff2',
  'inter/files/inter-latin-500-normal.woff2': 'inter-500.woff2',
  'inter/files/inter-latin-600-normal.woff2': 'inter-600.woff2',
  'space-grotesk/files/space-grotesk-latin-500-normal.woff2': 'space-grotesk-500.woff2',
  'space-grotesk/files/space-grotesk-latin-600-normal.woff2': 'space-grotesk-600.woff2',
};
for (const [from, to] of Object.entries(fonts)) cpSync(nm(`@fontsource/${from}`), join(dist, 'fonts', to));
cpSync(nm('@fontsource/inter/LICENSE'), join(dist, 'fonts/inter-LICENSE.txt'));
cpSync(nm('@fontsource/space-grotesk/LICENSE'), join(dist, 'fonts/space-grotesk-LICENSE.txt'));

cpSync(join(root, 'index.html'), join(dist, 'index.html'));
cpSync(join(root, 'src/styles.css'), join(dist, 'styles.css'));
cpSync(join(root, 'public/_headers'), join(dist, '_headers'));

console.log('Built dist/');
