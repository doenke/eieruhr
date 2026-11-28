// Renders the PNG icons from icons/icon.svg with the preinstalled Playwright.
// Usage: node scripts/make-icons.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = fileURLToPath(new URL('../icons/', import.meta.url));
const svg = readFileSync(dir + 'icon.svg', 'utf8');
const dataUrl = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

// Maskable: full-bleed background, artwork shrunk into the 80 % safe zone.
const targets = [
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'apple-touch-icon.png', size: 180, maskable: true },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  const img = t.maskable
    ? `<div style="width:100%;height:100%;background:#f2a516;display:flex;align-items:center;justify-content:center"><img src="${dataUrl}" style="width:80%;height:80%"></div>`
    : `<img src="${dataUrl}" style="width:100%;height:100%">`;
  await page.setContent(`<html><body style="margin:0;width:${t.size}px;height:${t.size}px;background:transparent">${img}</body></html>`);
  await page.screenshot({ path: dir + t.file, omitBackground: true });
  console.log('icons/' + t.file);
}
await browser.close();
