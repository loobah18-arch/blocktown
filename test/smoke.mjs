import path from 'node:path';
import puppeteer from 'puppeteer';
import { startServer } from '../src/render.mjs';

const root = path.resolve(import.meta.dirname, '..');
const { server, port } = await startServer(root, {});
const browser = await puppeteer.launch({
  headless: true,
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
});
const page = await browser.newPage();
page.on('console', (m) => console.log('page:', m.text()));
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.setViewport({ width: 540, height: 960 });
await page.goto(`http://127.0.0.1:${port}/test/smoke.html`, { waitUntil: 'load' });
await page.waitForFunction('window.done', { timeout: 30000 });
console.log(JSON.stringify(await page.evaluate(() => window.done)));
await page.screenshot({ path: path.join(root, 'out', 'smoke.png') });
await browser.close();
server.close();
