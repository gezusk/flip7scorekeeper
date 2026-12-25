import { test, expect } from '@playwright/test';
import { openWith, openApp, people, game, noSideways, smallTargets } from './helpers.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const sheet = page => page.getByRole('dialog', { name: /rules/i });
const headings = page => sheet(page).getByRole('heading', { level: 3 }).evaluateAll(all => all.map(x => x.firstChild.textContent));
const playing = more => ({ players: people('Ana', 'Ben'), current: game('now', ['ana', 'ben'], [], more) });

test('rules open on the game being played, and entries are still there after', async ({ page }) => {
  await openWith(page, playing({ brutal: true }), '/round/1');
  await page.getByRole('region', { name: 'Ana' }).getByRole('button', { name: '12', exact: true }).click();
  await button(page, 'Rules').click();
  await expect(sheet(page).getByRole('button', { name: 'Brutal' })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet(page).getByText('Scores can go below zero')).toBeVisible();
  await button(page, 'Close').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Ana' }).locator('.pts')).toHaveText('12');
});

test('it opens on the cards, and one button shows the complete rules', async ({ page }) => {
  await openWith(page, playing(), '/game');
  await button(page, 'Rules').click();
  const cards = await headings(page);
  for (const name of ['1 to 13', 'The Zero', 'Unlucky 7', 'Lucky 13', 'Just One More', 'Swap', 'Steal', 'Discard', 'Flip Four', '÷2']) expect(cards).toContain(name);
  expect(cards).not.toContain('Winning');
  await button(page, 'See the complete rules').click();
  const full = await headings(page);
  for (const name of ['Setting up', 'Your turn: hit or stay', 'Winning', 'Ties', ...cards]) expect(full).toContain(name);
  await button(page, 'Show just the cards').click();
  expect(await headings(page)).toEqual(cards);
});

test('search covers all the rules, whichever view is open', async ({ page }) => {
  await openWith(page, playing({ version: 'classic' }), '/game');
  await button(page, 'Rules').click();
  await page.getByLabel('Search the rules').fill('tie');
  expect((await headings(page))[0]).toBe('Ties');
  await expect(sheet(page).getByText('Not in the rulebook')).toBeVisible();
  await page.getByLabel('Search the rules').fill('freeze');
  expect((await headings(page))[0]).toBe('Freeze');
  await page.getByLabel('Search the rules').fill('zzz');
  await expect(sheet(page).getByText('No rule matches that')).toBeVisible();
});

test('rules open from Home and fit a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openApp(page, '/');
  await button(page, 'Rules').click();
  await sheet(page).getByRole('button', { name: 'Flip 7' }).click();
  await expect(sheet(page).getByRole('heading', { name: /^Second Chance/ })).toBeVisible();
  await button(page, 'See the complete rules').click();
  expect(await sheet(page).evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true);
  expect([await noSideways(page), await smallTargets(page)]).toEqual([true, []]);
});
