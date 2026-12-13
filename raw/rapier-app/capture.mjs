// Raw capture: serve the built app, screenshot it for ~6 real seconds while
// Rapier physics runs in the browser, save PNG frames for ffmpeg.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';

const root = path.dirname(new URL(import.meta.url).pathname);
const dist = path.join(root, 'dist');
const framesDir = path.join(root, 'raw-out', 'frames');
fs.mkdirSync(framesDir, { recursive: true });

const server = spawn('python3', ['-m', 'http.server', '4173', '--directory', dist], { stdio: 'ignore' });
try {
  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
      '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
      '--hide-scrollbars', '--mute-audio',
    ],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('page:', m.text()); });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle0', timeout: 120000 });
  await new Promise((r) => setTimeout(r, 800));
  const end = Date.now() + 14000;
  let n = 0;
  while (Date.now() < end) {
    await page.screenshot({ path: path.join(framesDir, `f_${String(n).padStart(4, '0')}.png`) });
    n++;
  }
  console.log(`captured ${n} frames`);
  await browser.close();
} finally {
  server.kill('SIGKILL');
}
