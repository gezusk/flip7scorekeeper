import { test, expect } from '@playwright/test';
import { openApp, openWith, people, noSideways, smallTargets } from './helpers.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const offer = page => page.evaluate(() => {
  const e = new Event('beforeinstallprompt', { cancelable: true });
  Object.assign(e, { prompt: async () => { window.asked = true; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  dispatchEvent(e);
});

test('the manifest is complete and every icon is the size it says', async ({ page, request }) => {
  await openApp(page);
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect([m.name, m.short_name, m.display, m.start_url, m.scope, m.theme_color, m.background_color]).toEqual(['Scorebook for Flip 7', 'Scorebook', 'standalone', './', './', '#0E5A6B', '#0E5A6B']);
  expect(m.icons.map(i => [i.sizes, i.purpose ?? 'any'])).toEqual([['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]);
  const size = src => page.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); return `${i.naturalWidth}x${i.naturalHeight}`; }, src);
  for (const i of m.icons) expect(await size(i.src)).toBe(i.sizes);
  const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
  expect(await size(apple)).toBe('180x180');
  // An iPhone shows see-through corners as black, so there must not be any.
  expect(await page.evaluate(async src => {
    const i = new Image(); i.src = src; await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 180, height: 180 }).getContext('2d');
    c.drawImage(i, 0, 0);
    return c.getImageData(0, 0, 180, 180).data.every((v, n) => n % 4 !== 3 || v === 255);
  }, apple)).toBe(true);
  await expect(page.locator('meta[name=apple-mobile-web-app-title]')).toHaveAttribute('content', 'Scorebook');
});

test('Android: Install appears when the browser offers it, and opens its prompt', async ({ page }) => {
  await openApp(page);
  await expect(button(page, 'Install')).toHaveCount(0);
  await offer(page);
  await button(page, 'Install').click();
  await expect.poll(() => page.evaluate(() => window.asked)).toBe(true);
  await expect(button(page, 'Install')).toHaveCount(0);
});

test('nothing about installing shows once it is installed', async ({ page }) => {
  await page.addInitScript(() => { const real = window.matchMedia; window.matchMedia = q => (q.includes('standalone') ? { matches: true, addEventListener() {} } : real.call(window, q)); });
  await openApp(page);
  await offer(page);
  await expect(button(page, 'Install')).toHaveCount(0);
  await expect(page.getByText('Add to Home Screen')).toHaveCount(0);
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: IPHONE });
  test('it shows the steps, and says to install before adding players', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openApp(page);
    await expect(page.getByText('Add to Home Screen')).toBeVisible();
    await expect(page.getByText('Install before you add players')).toBeVisible();
    expect([await noSideways(page), await smallTargets(page)]).toEqual([true, []]);
    await openWith(page, { players: people('Ana', 'Ben') });
    await expect(page.getByText('save a backup here first')).toBeVisible();
  });
  test('the steps are gone in the installed app', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
    await openApp(page);
    await expect(page.getByText('Add to Home Screen')).toHaveCount(0);
  });
});
