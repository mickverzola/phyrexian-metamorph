import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const config = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'wrangler.jsonc'), 'utf8');
const host = /"pattern"\s*:\s*"([^"]+)"/.exec(config)?.[1];
if (!host) { console.error('check-access: no route pattern in wrangler.jsonc'); process.exit(1); }

let failed = false;
for (const path of ['/', '/index.html', '/js/main.js']) {
  const url = `https://${host}${path}`;
  let res;
  try {
    res = await fetch(url, { redirect: 'manual' });
  } catch (e) {
    console.error(`check-access: couldn't reach ${url}: ${e.message}`);
    process.exit(1);
  }
  const to = res.headers.get('location') ?? '';
  const ok = res.status >= 300 && res.status < 400 && /\.cloudflareaccess\.com\//.test(to);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${url} -> ${res.status} ${to.slice(0, 60)}`);
  if (!ok) failed = true;
}
if (failed) {
  console.error('\ncheck-access: the site is NOT behind the Access login. Fix Access (the Worker\'s Access tab) before deploying.');
  process.exit(1);
}
console.log('check-access: every path asks for the Access login.');
