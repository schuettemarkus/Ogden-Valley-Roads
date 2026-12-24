// Renders the app icons and the link-preview image with headless Chromium.
//   npx tsx scripts/make-icons.ts   → static/icons/*.png, static/og.png, src/lib/assets/favicon.svg
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';

// The UT Roads mark: a snowy peak against a back range, and a golden canyon road
// winding up into the pass — mountains + roads, the two things the app watches.
// No text, so it still reads at 16 px. `inner` shrinks the artwork about the centre
// (maskable icons keep it inside the 80% safe zone).
const ROAD = 'M21 66c1-7 12-7 13-13s-4-7-1.5-12c1.2-2.4 3-3.6 4.5-5.5';
const art = `
  <path d="M30 50 45 23l17 27Z" fill="#c9d9fa"/>
  <path d="M45 23l17 27H52Z" fill="#b3c9f5"/>
  <path d="M3 50 26 14l17 36Z" fill="#fff"/>
  <path d="M26 14l17 36H31Z" fill="#e3ecfc"/>
  <path d="${ROAD}" fill="none" stroke="#0b1c3d" stroke-width="7.6" stroke-linecap="round" opacity=".22"/>
  <path d="${ROAD}" fill="none" stroke="#ffc94a" stroke-width="5.6" stroke-linecap="round"/>
  <path d="${ROAD}" fill="none" stroke="#0b1c3d" stroke-width="1.1" stroke-dasharray="2.4 2.8" stroke-linecap="round"/>`;
const glyph = (rx: number, inner = 1) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2=".6" y2="1">
      <stop offset="0" stop-color="#0b1c3d"/><stop offset=".6" stop-color="#1b4fcf"/><stop offset="1" stop-color="#3f86f5"/>
    </linearGradient>
    <clipPath id="c"><rect width="64" height="64" rx="${rx}"/></clipPath>
  </defs>
  <g clip-path="url(#c)">
    <rect width="64" height="64" fill="url(#g)"/>
    <circle cx="50" cy="13" r="3" fill="#fff" opacity=".85"/>
    <!-- back range runs edge to edge so masked / scaled icons never show its end -->
    <path d="M-2 46l12-12 8 6 14-16 10 11 9-7 20 18V66H-2Z" transform="translate(0 ${(1 - inner) * 14})" fill="#7aa4f8" opacity=".32"/>
    <g transform="translate(${32 - 32 * inner} ${32 - 32 * inner}) scale(${inner})">${art}</g>
  </g>
</svg>`;
/** Notification badge: one-colour silhouette on transparent (Android tints it). */
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M4 52 27 14l7 10 5-6 22 34Z" fill="#fff"/>
  <path d="M20 64c1-7 13-7 14-13s-5-7-2-12" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/>
</svg>`;

const og = `<!doctype html><html><body style="margin:0">
<div style="width:1200px;height:630px;box-sizing:border-box;padding:72px 80px;color:#fff;font-family:-apple-system,'SF Pro Display','Inter Tight',Helvetica,Arial,sans-serif;
  background:linear-gradient(155deg,#0e2a5c 0%,#1f4fbf 55%,#3f86f5 100%);position:relative;overflow:hidden">
  <svg viewBox="0 0 1200 300" style="position:absolute;left:0;bottom:0;width:1200px;opacity:.18"><path d="M0 300 180 120l120 110 160-190 200 180 140-110 200 160 200-170v200Z" fill="#fff"/></svg>
  <div style="display:flex;align-items:center;gap:28px">
    <div style="width:120px;height:120px">${glyph(16)}</div>
    <div style="font-size:96px;font-weight:800;letter-spacing:-3px">UT <span style="font-weight:600">Roads</span></div>
  </div>
  <div style="margin-top:44px;font-size:46px;font-weight:700;line-height:1.15;max-width:960px">Live canyon &amp; ski-area road status for Utah</div>
  <div style="margin-top:22px;font-size:30px;opacity:.85">Ogden Valley · Salt Lake · Park City · Provo &amp; Sundance · Logan</div>
  <div style="position:absolute;left:80px;bottom:56px;font-size:24px;opacity:.75">UDOT Traffic · NWS · Utah Avalanche Center · NRCS SNOTEL — independent app</div>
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
