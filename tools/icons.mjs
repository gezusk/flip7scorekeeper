// Draws the icons: the 4, 7 and 5 from the game, in our own drawing with the colors the real cards use.
// Run by hand when the drawing changes: node tools/icons.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const folder = fileURLToPath(new URL('../icons/', import.meta.url));
// Each number is drawn as strokes around its own middle, so the picture needs no font.
const NUMBERS = {
  4: ['#12827B', 'M20 72V-70L-54 30H54'],
  5: ['#3E8424', 'M44 -68H-30L-37 -8C10 -34 52 -8 50 28C48 74 -14 86 -46 54'],
  7: ['#CF4527', 'M-48 -66H48L-10 72'],
};
const card = (n, x, y, turn, size) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">
<rect x="-95" y="-141" width="208" height="302" rx="32" fill="#07313B" fill-opacity=".55"/>
<rect x="-104" y="-151" width="208" height="302" rx="32" fill="#3B2368"/>
<rect x="-90" y="-137" width="180" height="274" rx="20" fill="#FFF5D3"/>
<path d="${NUMBERS[n][1]}" fill="none" stroke="${NUMBERS[n][0]}" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>
</g>`;
const cards = [card(4, 108, 278, -11, 0.84), card(5, 404, 278, 11, 0.84), card(7, 256, 250, 0, 0.98)].join('\n');
// scale shrinks the cards to keep them inside the circle that Android may cut; round gives the plain icon its corners.
const draw = ({ scale = 0.94, round = 0 }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="${round}" fill="#0E5A6B"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -260)">
${cards}
</g></svg>\n`;

writeFileSync(folder + 'icon.svg', draw({ round: 112 }));
// The cards alone, for the top of Home.
writeFileSync(folder + 'cards.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 98 526 324">\n${cards}\n</svg>\n`);

const browser = await chromium.launch();
const page = await browser.newPage();
const png = async (name, size, options) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${draw(options)}`);
  await page.screenshot({ path: folder + name, omitBackground: true });
};
await png('icon-192.png', 192, { round: 112 });
await png('icon-512.png', 512, { round: 112 });
await png('icon-maskable-512.png', 512, { scale: 0.73 });
await png('apple-touch-icon.png', 180, {});
await browser.close();
