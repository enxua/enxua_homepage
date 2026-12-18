/* Builds dist/: the exact files to upload. Minifies css/js and stamps every local
   css/js/image URL with a content hash, because the server caches them for a year. */
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { transform } from 'esbuild';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'dist');
const pages = ['index.html', 'products.html', 'privacy.html', 'terms.html', 'about.html', 'en.html'];
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
for (const d of ['assets', 'css', 'js']) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true, filter: (s) => !/product\d\.png$/.test(s) });
for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt', 'indexnow.txt']) if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
await Promise.all(['css', 'js'].flatMap((d) => fs.readdirSync(path.join(OUT, d)).filter((f) => f !== 'world.js').map(async (f) => {
  const p = path.join(OUT, d, f); fs.writeFileSync(p, (await transform(fs.readFileSync(p, 'utf8'), { loader: d, minify: true, charset: 'utf8' })).code);
})));
const hash = (u) => createHash('sha256').update(fs.readFileSync(path.join(OUT, u))).digest('hex').slice(0, 8);
for (const f of pages) fs.writeFileSync(path.join(OUT, f), fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/(src|href)="((?:assets|css|js)\/[^"?]+)"/g, (_, a, u) => `${a}="${u}?v=${hash(u)}"`));
console.log('dist ready');
