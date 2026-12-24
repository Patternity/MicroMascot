// Assembles the static site into site/ from the committed pages and the built engine.
// Usage: npm run site   (SITE_URL sets another address, for example a GitHub Pages project path)
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The address written in the committed pages. Links between pages and assets are relative, so only
// canonical, Open Graph and sitemap URLs depend on it.
const CANONICAL = 'https://ebiks.day/';
const target = new URL(process.env.SITE_URL || CANONICAL);
if (target.protocol !== 'https:') target.protocol = 'https:';
const siteUrl = target.href.replace(/\/*$/, '/');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'site');
await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, 'brand'), { recursive: true });
for (const directory of ['demo', 'dist', 'landing']) await cp(path.join(root, directory), path.join(out, directory), { recursive: true });
for (const file of ['mark.svg', 'og.png', 'favicon-32.png', 'apple-touch-icon.png', 'fredoka-latin-wght-normal.woff2', 'OFL-fredoka.txt']) {
  await cp(path.join(root, 'brand', file), path.join(out, 'brand', file));
}
const pages = ['index.html', 'demo/index.html'];
for (const page of pages) {
  const source = await readFile(path.join(root, page), 'utf8');
  await writeFile(path.join(out, page), source.replaceAll(CANONICAL, siteUrl));
}
const locations = pages.map(page => `  <url><loc>${siteUrl}${page.replace(/index\.html$/, '')}</loc></url>`).join('\n');
await writeFile(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations}\n</urlset>\n`);
await writeFile(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`);
await writeFile(path.join(out, '.nojekyll'), '');
console.log(`site/ built for ${siteUrl}`);
