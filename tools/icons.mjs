// Draws the icons: the 3, 7 and 11 from the game, in our own drawing. The 3 and 11 use the exact colors of the real cards.
// Run by hand when the drawing changes: node tools/icons.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const folder = fileURLToPath(new URL('../icons/', import.meta.url));
// Each number is drawn as strokes around its own middle, so the picture needs no font.
const NUMBERS = {
  3: ['#E84E61', 'M-54 -40C-46 -78 24 -78 24 -36C24 -12 4 -4 -20 -4C8 -4 30 8 30 34C30 80 -46 82 -58 42', 32],
  7: ['#CF4527', 'M-48 -66H48L-10 72', 38],
  11: ['#8B9EC8', 'M-40 -44L-16 -66V70M28 -44L52 -66V70', 27],
};
const card = (n, x, y, turn, size) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">
<rect x="-95" y="-141" width="208" height="302" rx="32" fill="#07313B" fill-opacity=".55"/>
<rect x="-104" y="-151" width="208" height="302" rx="32" fill="#402D71"/>
<rect x="-90" y="-137" width="180" height="274" rx="20" fill="#FFF5D3"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">${n === 7 ? '' : `<path d="${NUMBERS[n][1]}" stroke="#402D71" stroke-width="${NUMBERS[n][2] + 14}"/>`}<path d="${NUMBERS[n][1]}" stroke="${NUMBERS[n][0]}" stroke-width="${NUMBERS[n][2]}"/></g>
</g>`;
const cards = [card(3, 108, 278, -11, 0.84), card(11, 404, 278, 11, 0.84), card(7, 256, 250, 0, 0.98)].join('\n');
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
