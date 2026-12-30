// `npm run brand` puts Playwright in the front row.
// Chromium captures the icons and a card for the show.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer(async (request, response) => {
  const file = path.join(root, path.normalize(new URL(request.url, 'http://localhost').pathname));
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(`${origin}/brand/og-source.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, 'brand/og.png') });
  const mark = await readFile(path.join(root, 'brand/mark.svg'), 'utf8');
  // Leave every corner square and wide.
  // The system cuts the curve outside.
  const square = mark.replace('rx="15"', '').replace(/<path d="M0 48[^>]*>/, '<path d="M0 48h64v16H0Z" fill="#1f2421"/>');
  for (const [name, size, svg] of [['favicon-32.png', 32, mark], ['apple-touch-icon.png', 180, square]]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: path.join(root, 'brand', name), omitBackground: true });
  }
} finally {
  await browser.close();
  server.close();
}
