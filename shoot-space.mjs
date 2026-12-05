// Slingshot Drift — take the four screenshots with Playwright.
// Run: node shoot-space.mjs  (from ~/workspace/makefun/space-game)
// Serves game/ over a tiny http server (file:// blocks ES modules),
// stages each ?shot= scene, and writes JPEGs into screenshots/.
// Shot 2 is the comet close-up: low fuel, a scan pulse blooming and the
// comet sampled in the same frame. Each shot must stay under the
// 256 KiB gate; quality steps down if one comes out too big.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '/home/hatch/workspace/makefun/pwtest/node_modules/playwright-core/index.mjs';

const GAME_DIR = new URL('./game/', import.meta.url).pathname;
const OUT_DIR = new URL('./screenshots/', import.meta.url).pathname;
const CHROME = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const MAX_BYTES = 262144;

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const data = await readFile(join(GAME_DIR, path));
    const ext = path.slice(path.lastIndexOf('.'));
    res.writeHead(200, { 'content-type': TYPES[ext] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}/index.html`;

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => {
  console.error('PAGEERROR', e.message);
  process.exitCode = 1;
});
page.on('console', (m) => {
  if (m.type() === 'error') console.error('CONSOLE', m.text());
});

async function shoot(shot, file) {
  const out = join(OUT_DIR, file);
  await page.goto(`${base}?shot=${shot}`);
  await page.waitForTimeout(600);
  for (const quality of [85, 70, 55, 40]) {
    await page.screenshot({ path: out, type: 'jpeg', quality });
    const size = (await stat(out)).size;
    console.log(`${file} (${shot}) quality=${quality} size=${size} bytes`);
    if (size <= MAX_BYTES) return size;
  }
  console.error(`${file} still over ${MAX_BYTES} bytes at quality 40`);
  process.exitCode = 1;
  return (await stat(out)).size;
}

await shoot('play', '1-play.jpg');
await shoot('comet', '2-slingshot.jpg');
await shoot('start', '3-start.jpg');
await shoot('end', '4-end.jpg');

await browser.close();
server.close();
console.log('done');
