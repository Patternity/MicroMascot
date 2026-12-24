import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => readFile(path.join(root, 'site', file), 'utf8');
const build = url => execFileSync(process.execPath, ['scripts/build-site.mjs'], { cwd: root, env: { ...process.env, SITE_URL: url } });
const pages = { 'index.html': '', 'demo/index.html': 'demo/' };

for (const [given, address] of [['', 'https://ebiks.day/'], ['http://example.org/project', 'https://example.org/project/']]) {
  test(`the site is self-contained and describes itself at ${address}`, async () => {
    build(given);
    for (const [page, location] of Object.entries(pages)) {
      const html = await read(page);
      assert.match(html, new RegExp(`<link rel="canonical" href="${address}${location}">`));
      assert.match(html, new RegExp(`<meta property="og:url" content="${address}${location}">`));
      assert.match(html, new RegExp(`<meta property="og:image" content="${address}brand/og.png">`));
      assert.match(html, new RegExp(`<meta name="twitter:image" content="${address}brand/og.png">`));
      if (given) assert.ok(!html.includes('ebiks.day'));
      for (const [, link] of html.matchAll(/(?:href|src)="([^"#][^"]*)"/g)) {
        if (/^[a-z]+:/.test(link)) continue;
        assert.ok(!link.startsWith('/'), `${link} must be relative`);
        const file = path.join(root, 'site', path.dirname(page), link);
        await access(link.endsWith('/') ? path.join(file, 'index.html') : file);
      }
    }
    assert.match(await read('robots.txt'), new RegExp(`Sitemap: ${address}sitemap.xml`));
    assert.match(await read('sitemap.xml'), new RegExp(`<loc>${address}demo/</loc>`));
  });
}

test('the link preview image is 1200 by 630', async () => {
  const png = await readFile(path.join(root, 'brand/og.png'));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});
