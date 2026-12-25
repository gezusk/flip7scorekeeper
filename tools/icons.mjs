// Draws the icons: a card with a seven in tally marks. Run by hand when the drawing changes: node tools/icons.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const folder = fileURLToPath(new URL('../icons/', import.meta.url));
const mark = x => `<path d="M${x} 194V318"/>`;
// scale shrinks the card to keep it inside the circle that Android may cut; round gives the plain icon its corners.
const draw = ({ scale = 1, round = 0 }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="${round}" fill="#0E5A6B"/>
<g transform="translate(256 256) rotate(-7) scale(${scale}) translate(-256 -256)">
<rect x="112" y="72" width="288" height="368" rx="36" fill="#083E4A" transform="translate(12 14)"/>
<rect x="112" y="72" width="288" height="368" rx="36" fill="#fff"/>
<g fill="none" stroke="#0A2A33" stroke-width="19" stroke-linecap="round">${[158, 192, 226, 260, 322, 356].map(mark).join('')}</g>
<path d="M138 292L282 220" fill="none" stroke="#FFB300" stroke-width="23" stroke-linecap="round"/>
</g></svg>\n`;

// The card alone, for the top of Home. The box is cropped to the tilted card and its shadow.
const card = draw({}).replace('viewBox="0 0 512 512"', 'viewBox="92 58 340 408"').replace(/<rect width="512"[^>]*>\n/, '');
writeFileSync(folder + 'card.svg', card);

const browser = await chromium.launch();
const page = await browser.newPage();
const png = async (name, size, options) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${draw(options)}`);
  await page.screenshot({ path: folder + name, omitBackground: true });
};
writeFileSync(folder + 'icon.svg', draw({ round: 112 }));
await png('icon-192.png', 192, { round: 112 });
await png('icon-512.png', 512, { round: 112 });
await png('icon-maskable-512.png', 512, { scale: 0.82 });
await png('apple-touch-icon.png', 180, {});
await browser.close();
