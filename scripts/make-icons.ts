// Renders the app icons and the link-preview image with headless Chromium.
//   npx tsx scripts/make-icons.ts   → static/icons/*.png, static/og.png, src/lib/assets/favicon.svg
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';

// The mark: the Resorts tab's mountain (two peaks, a ridge notch), in white on the
// brand blue. Same 24-unit path as the tab icon, scaled up. No text, so it reads at 16 px.
// `inner` shrinks it about the centre (maskable icons keep it inside the 80% safe zone).
export const MOUNTAIN = 'M2 20 9 8l4 6 3-4 6 10H2ZM9 8l2 3';
const glyph = (rx: number, inner = 1) => {
	const k = 2.3 * inner; // 24-unit path → 64-unit tile
	const tx = 32 - 12 * k;
	const ty = 32 - 14.4 * k; // path spans y 8–20; its visual centre sits a touch low
	return `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2=".7" y2="1">
      <stop offset="0" stop-color="#3f86f5"/><stop offset="1" stop-color="#1b4fcf"/>
    </linearGradient>
    <clipPath id="c"><rect width="64" height="64" rx="${rx}"/></clipPath>
  </defs>
  <g clip-path="url(#c)">
    <rect width="64" height="64" fill="url(#g)"/>
    <path d="${MOUNTAIN}" transform="translate(${tx} ${ty}) scale(${k})" fill="none" stroke="#fff"
      stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  </g>
</svg>`;
};
/** Notification badge: one-colour silhouette on transparent (Android tints it). */
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="${MOUNTAIN}" transform="translate(4.4 -5.6) scale(2.3)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`;

// Link preview: just the mark, the name and one line, on flat navy.
const og = `<!doctype html><html><body style="margin:0">
<div style="width:1200px;height:630px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:36px;background:#0e1b33;color:#fff;font-family:-apple-system,'SF Pro Display','Inter Tight',Helvetica,Arial,sans-serif">
  <div style="width:176px;height:176px">${glyph(16)}</div>
  <div style="font-size:120px;font-weight:800;letter-spacing:-4px;line-height:1">Snowfield</div>
  <div style="font-size:38px;font-weight:500;opacity:.75">Mountain roads, snow &amp; avalanche danger, live</div>
</div></body></html>`;

const b = await chromium.launch();
const p = await b.newPage();
async function png(html: string, w: number, h: number, path: string) {
	await p.setViewportSize({ width: w, height: h });
	await p.setContent(html);
	await p.screenshot({ path, clip: { x: 0, y: 0, width: w, height: h }, omitBackground: true });
}
const square = (size: number, rx: number, pad = 0, inner = 1) =>
	`<!doctype html><body style="margin:0;background:${rx ? 'transparent' : '#0e2a5c'}"><div style="width:${size}px;height:${size}px;padding:${pad}px;box-sizing:border-box">${glyph(rx, inner)}</div></body>`;
await png(square(180, 0), 180, 180, 'static/icons/apple-touch-icon.png'); // iOS rounds corners itself
await png(square(192, 14), 192, 192, 'static/icons/icon-192.png');
await png(square(512, 14), 512, 512, 'static/icons/icon-512.png');
await png(square(512, 0, 0, 0.72), 512, 512, 'static/icons/icon-maskable-512.png');
await png(square(192, 0, 0, 0.72), 192, 192, 'static/icons/icon-maskable-192.png');
await png(og, 1200, 630, 'static/og.png');
await png(`<!doctype html><body style="margin:0;background:transparent"><div style="width:96px;height:96px">${badge}</div></body>`, 96, 96, 'static/icons/badge-96.png');
await b.close();
writeFileSync('src/lib/assets/favicon.svg', glyph(14).trim() + '\n');
console.log('icons written');
