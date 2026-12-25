import { test, expect } from '@playwright/test';
import { openWith, openApp, saved, people, player, game, round, e, noSideways, smallTargets } from './helpers.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const seats = page => page.getByRole('list', { name: 'Seating order' }).getByRole('listitem').evaluateAll(all => all.map(li => li.dataset.name));
const finished = (order, more = {}) => game('g1', order, [round(Object.fromEntries(order.map((id, i) => [id, e(210 - i)])))], { finishedAt: '2026-01-02T10:00:00.000Z', ...more });

test('a first visit is welcoming and empty', async ({ page }) => {
  await openApp(page);
  await expect(page.getByText('stays on this device')).toBeVisible();
  await expect(page.getByText('unofficial')).toBeVisible();
  await button(page, 'New game').click();
  await expect(page.getByText('Add the people you play with')).toBeVisible();
  expect((await saved(page)).players).toEqual([]);
});

test('adding players picks them and lets the game start', async ({ page }) => {
  await openApp(page, '/new');
  for (const name of ['Ana', 'Ben']) {
    await button(page, 'Add player').click();
    await page.getByLabel('New player’s name').fill(name);
    await page.keyboard.press('Enter');
  }
  expect(await seats(page)).toEqual(['Ana', 'Ben']);
  await button(page, 'Start with 2 players').click();
  await expect(page).toHaveURL(/#\/round\/1$/);
  const s = await saved(page);
  expect([s.players.map(p => p.name), s.current.playerIds.length, s.current.target]).toEqual([['Ana', 'Ben'], 2, 200]);
});

test('a name already on the list is refused with a reason', async ({ page }) => {
  await openWith(page, { players: [player('Ana'), player('Ben', true)] }, '/new');
  for (const [typed, message] of [[' ana ', 'Ana is already on the list'], ['ben', 'Ben is hidden. Bring them back from Players.']]) {
    if (await button(page, 'Add player').isVisible()) await button(page, 'Add player').click();
    await page.getByLabel('New player’s name').fill(typed);
    await page.keyboard.press('Enter');
    await expect(page.getByText(message)).toBeVisible();
  }
});

test('one player is not enough', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben') }, '/new');
  await button(page, 'Ana').click();
  await button(page, 'Pick at least 2 players').click({ force: true });
  await expect(page).toHaveURL(/#\/new$/);
  expect((await saved(page)).current).toBe(null);
});

test('Brutal Mode shows only for Vengeance, starts off and is remembered', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben') }, '/new');
  const brutal = page.getByRole('switch', { name: /Brutal Mode/ });
  await expect(brutal).not.toBeChecked();
  await button(page, 'Flip 7').click();
  await expect(brutal).toHaveCount(0);
  await button(page, 'Vengeance').click();
  await brutal.click();
  for (const name of ['Ana', 'Ben']) await button(page, name).click();
  await button(page, 'Start with 2 players').click();
  const s = await saved(page);
  expect([s.current.brutal, s.settings.lastBrutal]).toEqual([true, true]);
  await openWith(page, { current: null, drafts: {} }, '/new');
  await expect(brutal).toBeChecked();
});

test('same as last game picks those players in that order', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben', 'Cal') }, '/new');
  await expect(page.getByRole('button', { name: /as last game/ })).toHaveCount(0);
  await openWith(page, { games: [finished(['cal', 'ana'])] }, '/new');
  await page.reload();
  await button(page, 'Same 2 as last game').click();
  expect(await seats(page)).toEqual(['Cal', 'Ana']);
});

test('arrows change the order, keep focus, and the game keeps the order', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben', 'Cal') }, '/new');
  for (const name of ['Ana', 'Ben', 'Cal']) await button(page, name).click();
  await button(page, 'Move Cal up').click();
  await button(page, 'Move Cal up').focus(); // Safari doesn't focus a button that is tapped
  await page.keyboard.press('Enter');
  expect(await seats(page)).toEqual(['Cal', 'Ana', 'Ben']);
  await expect(button(page, 'Move Cal up')).toBeFocused();
  await button(page, 'Start with 3 players').click();
  expect((await saved(page)).current.playerIds).toEqual(['cal', 'ana', 'ben']);
});

test('dragging a name changes the order', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben', 'Cal') }, '/new');
  for (const name of ['Ana', 'Ben', 'Cal']) await button(page, name).click();
  const item = name => page.locator(`[data-name="${name}"]`);
  await item('Cal').scrollIntoViewIfNeeded();
  const from = await item('Ana').locator('.grip').boundingBox(), to = await item('Cal').boundingBox();
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 20, to.y + to.height - 4, { steps: 8 });
  await page.mouse.up();
  expect(await seats(page)).toEqual(['Ben', 'Cal', 'Ana']);
});

test('dragging works by touch', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium can send real touches in a test');
  await openWith(page, { players: people('Ana', 'Ben', 'Cal') }, '/new');
  for (const name of ['Ana', 'Ben', 'Cal']) await button(page, name).click();
  await page.locator('[data-name="Cal"]').scrollIntoViewIfNeeded();
  const from = await page.locator('[data-name="Ana"] .grip').boundingBox(), to = await page.locator('[data-name="Cal"]').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: from.x + 20, y }] });
  await touch('touchStart', from.y + 20);
  for (let i = 1; i <= 8; i++) await touch('touchMove', from.y + 20 + (to.y + to.height - 24 - from.y) * i / 8);
  await touch('touchEnd');
  expect(await seats(page)).toEqual(['Ben', 'Cal', 'Ana']);
});

test('the target can be changed but not below 10', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben') }, '/new');
  const target = page.getByLabel('Play to');
  await target.fill('5');
  await target.blur();
  await expect(page.getByText('The target needs to be at least 10')).toBeVisible();
  await expect(target).toHaveValue('200');
  await target.fill('100');
  for (const name of ['Ana', 'Ben']) await button(page, name).click();
  await button(page, 'Start with 2 players').click();
  expect((await saved(page)).current.target).toBe(100);
});

test('starting over a game in progress asks first', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben'), current: game('now', ['ana', 'ben'], [round({ ana: e(12), ben: e(3) })]) }, '/new');
  for (const name of ['Ana', 'Ben']) await button(page, name).click();
  await button(page, 'Start with 2 players').click();
  await button(page, 'Keep that game').click();
  expect((await saved(page)).current.id).toBe('now');
  await button(page, 'Start with 2 players').click();
  await button(page, 'Discard it and start').click();
  await expect(page).toHaveURL(/#\/round\/1$/);
  expect((await saved(page)).current.rounds).toEqual([]);
});

test('home offers the game in progress', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben'), current: game('now', ['ana', 'ben'], [round({ ana: e(12), ben: e(3) })]) });
  await expect(page.getByText('Ana leads with 12')).toBeVisible();
  await button(page, 'Continue').click();
  await expect(page).toHaveURL(/#\/game$/);
});

test('players can be renamed, hidden, brought back and deleted', async ({ page }) => {
  await openWith(page, { players: people('Ana', 'Ben', 'Cal'), games: [finished(['ana', 'ben'])] }, '/players');
  await page.getByRole('link', { name: /^Ana/ }).click();
  await button(page, 'Edit').click();
  await page.getByLabel('Name').fill('BEN');
  await button(page, 'Save name').click();
  await expect(page.getByText('Ben is already on the list')).toBeVisible();
  await page.getByLabel('Name').fill('Annie');
  await button(page, 'Save name').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Annie' })).toBeVisible();
  await expect(page.getByText('can’t be deleted')).toBeVisible();
  await button(page, 'Hide from New game').click();
  await openApp(page, '/new');
  await expect(button(page, 'Annie')).toHaveCount(0);
  await openApp(page, '/players');
  await page.getByRole('link', { name: /^Annie/ }).click();
  await button(page, 'Edit').click();
  await button(page, 'Bring back to New game').click();
  await openApp(page, '/players/cal');
  await button(page, 'Edit').click();
  await button(page, 'Delete Cal').click();
  await button(page, 'Delete').click();
  await expect(page).toHaveURL(/#\/players$/);
  expect((await saved(page)).players.map(p => [p.name, p.hidden])).toEqual([['Annie', false], ['Ben', false]]);
});

test('awkward names show exactly and fit a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const names = ['W'.repeat(40), '<b>x</b>', 'Zoë 🎲'];
  const players = names.map((name, i) => ({ id: 'p' + i, name, hidden: false }));
  await openWith(page, { players, games: [finished(['p0', 'p1', 'p2'])] }, '/new');
  for (const name of names) await button(page, name).click();
  expect(await seats(page)).toEqual(names);
  expect(await noSideways(page)).toBe(true);
  for (const path of ['/', '/players', '/players/p0']) {
    await openApp(page, path);
    expect([path, await noSideways(page), await smallTargets(page)]).toEqual([path, true, []]);
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(names[0]);
});

test('a failed save warns until one works', async ({ page }) => {
  await page.addInitScript(() => {
    const real = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...a) { if (window.broken) throw new DOMException('full', 'QuotaExceededError'); return real.apply(this, a); };
  });
  await openWith(page, { players: people('Ana', 'Ben') }, '/players/ana');
  await page.evaluate(() => { window.broken = true; });
  await button(page, 'Edit').click();
  await button(page, 'Hide from New game').click();
  const warning = page.getByRole('alert').getByText('Not saved');
  await expect(warning).toBeVisible();
  await button(page, 'Try again').click();
  await expect(page.getByText('Still can’t save')).toBeVisible();
  await expect(warning).toBeVisible();
  await page.evaluate(() => { window.broken = false; });
  await button(page, 'Try again').click();
  await expect(warning).toHaveCount(0);
  expect((await saved(page)).players[0].hidden).toBe(true);
});

test('an unknown address goes home', async ({ page }) => {
  await openApp(page, '/nowhere');
  await expect(button(page, 'New game')).toBeVisible();
});

test('a garbled address goes home', async ({ page }) => {
  await page.goto('/#/%E0%A4%A');
  await expect(button(page, 'New game')).toBeVisible();
});

test('leaving with a question open drops the question', async ({ page }) => {
  await openWith(page, { players: people('Ana'), games: [] }, '/players');
  await page.getByRole('link', { name: /^Ana/ }).click();
  await button(page, 'Edit').click();
  await button(page, 'Delete Ana').click();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Players' })).toBeVisible();
  await expect(page.locator('dialog')).toHaveCount(0);
  expect((await saved(page)).players.length).toBe(1);
});

test('home shows the icon at the top left, then Flip 7 with Score Keeper under it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openWith(page, { players: people('Ana', 'Ben') });
  await expect(page).toHaveTitle('Flip 7 Score Keeper');
  const box = l => l.boundingBox();
  const heading = page.getByRole('heading', { level: 1 });
  const icon = page.locator('.brand img');
  await expect.poll(() => icon.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
  const [i, title, under] = [await box(icon), await box(heading.getByText('Flip 7', { exact: true })), await box(heading.getByText('Score Keeper', { exact: true }))];
  expect(i.x).toBeLessThanOrEqual(16);
  expect(i.y).toBeLessThanOrEqual(32);
  expect(title.x).toBeGreaterThan(i.x + i.width);
  expect(under.y).toBeGreaterThanOrEqual(title.y + title.height - 4);
  expect(Math.abs(under.x - title.x)).toBeLessThan(4);
  await expect(page.getByText(/scorebook/i)).toHaveCount(0);
});
