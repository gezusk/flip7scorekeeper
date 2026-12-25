import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { openWith, openApp, saved, people, player, game, round, e, bust, noSideways, smallTargets } from './helpers.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const u = score => e(score, { bust: null, flip7: null });
const games = [
  game('g1', ['ana', 'ben', 'cal'], [
    round({ ana: e(20), ben: bust(), cal: e(30) }),
    round({ ana: e(40, { flip7: true }), ben: e(10), cal: e(20) }),
  ], { version: 'classic', target: 50, finishedAt: '2026-01-05T11:00:00.000Z' }),
  game('g2', ['ana', 'ben'], [round({ ana: u(10), ben: u(0) }), round({ ana: u(40), ben: u(50) })], { target: 50, finishedAt: '2026-01-06T11:00:00.000Z' }),
  game('g3', ['ben', 'cal'], [round({ ben: e(60, { flip7: true }), cal: e(8) }, 'cal')], { brutal: true, target: 50, finishedAt: '2026-01-07T11:00:00.000Z' }),
];
const all = { players: people('Ana', 'Ben', 'Cal', 'Dee'), games };
const rows = page => page.getByRole('list', { name: 'Finished games' }).getByRole('link');

test('history is newest first and says who won', async ({ page }) => {
  await openWith(page, all, '/history');
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).nth(0)).toContainText('Ben won');
  await expect(rows(page).nth(0)).toContainText('Brutal Mode');
  await expect(rows(page).nth(1)).toContainText('Ana and Ben shared the win');
  await expect(rows(page).nth(2)).toContainText('Ana won');
});

test('history filters by game and by player', async ({ page }) => {
  await openWith(page, all, '/history');
  await button(page, 'Vengeance').click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('shared');
  await button(page, 'All').click();
  await page.getByLabel('Player').selectOption({ label: 'Cal' });
  await expect(rows(page)).toHaveCount(2);
  await button(page, 'Vengeance').click();
  await expect(page.getByText('No games match')).toBeVisible();
});

test('empty history explains itself', async ({ page }) => {
  await openApp(page, '/history');
  await expect(page.getByText('Finished games show up here')).toBeVisible();
});

test('a game shows standings, a chart and every round', async ({ page }) => {
  await openWith(page, all, '/history/g1');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana won');
  expect(await page.getByRole('list', { name: 'Final scores' }).getByRole('listitem').evaluateAll(x => x.map(li => `${li.querySelector('.pl').textContent} ${li.dataset.name} ${li.querySelector('.tot').textContent}`)))
    .toEqual(['1 Ana 60', '2 Cal 50', '3 Ben 10']);
  const table = page.getByRole('table');
  await expect(table.getByRole('row').nth(1)).toContainText('Bust');
  await expect(table.getByRole('row').nth(2)).toContainText('Flip 7');
  await openApp(page, '/history/g3');
  await expect(page.getByRole('table')).toContainText('−15');
});

test('tapping a name highlights that player’s line', async ({ page }) => {
  await openWith(page, all, '/history/g1');
  const lit = page.locator('svg .line.lit');
  await expect(lit).toHaveAttribute('data-player', 'ana');
  await page.getByRole('group', { name: 'Highlight a player' }).getByRole('button', { name: 'Ben' }).click();
  await expect(lit).toHaveCount(1);
  await expect(lit).toHaveAttribute('data-player', 'ben');
  await expect(page.locator('.readout')).toContainText('Ben finished on 10');
});

test('totals below zero stay inside the chart', async ({ page }) => {
  await openWith(page, { ...all, games: [game('low', ['ana', 'ben'], [round({ ana: e(-40), ben: e(30) }), round({ ana: e(-30), ben: e(30) })], { brutal: true, target: 50, finishedAt: '2026-01-07T11:00:00.000Z' })] }, '/history/low');
  const inside = await page.locator('svg.chart').evaluate(svg => {
    const box = svg.viewBox.baseVal;
    return [...svg.querySelectorAll('.line')].every(l => { const b = l.getBBox(); return b.x >= 0 && b.y >= 0 && b.x + b.width <= box.width && b.y + b.height <= box.height; });
  });
  expect(inside).toBe(true);
});

test('correcting a finished game changes its winner and the stats', async ({ page }) => {
  await openWith(page, all, '/history/g1');
  await page.getByRole('button', { name: 'Fix round 2' }).click();
  await page.getByRole('region', { name: 'Cal' }).getByRole('button').first().click();
  for (const key of ['Delete', 'Delete', '9', '0']) await page.getByRole('region', { name: 'Cal' }).getByRole('button', { name: key, exact: true }).click();
  await button(page, 'Save changes').click();
  await expect(page).toHaveURL(/#\/history\/g1$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Cal won');
  await openApp(page, '/players/cal');
  await expect(page.getByText('1 of 2', { exact: true })).toBeVisible();
  expect((await saved(page)).games.length).toBe(3);
});

test('deleting a game asks first', async ({ page }) => {
  await openWith(page, all, '/history/g2');
  await button(page, 'Delete this game').click();
  await button(page, 'Keep it').click();
  await expect(page).toHaveURL(/g2$/);
  await button(page, 'Delete this game').click();
  await button(page, 'Delete').click();
  await expect(page).toHaveURL(/#\/history$/);
  expect((await saved(page)).games.map(g => g.id)).toEqual(['g1', 'g3']);
});

test('a player page shows their numbers, and says what older games didn’t record', async ({ page }) => {
  await openWith(page, all, '/players/ana');
  const stat = name => page.locator('dl > div').filter({ has: page.getByText(name, { exact: true }) });
  await expect(stat('Wins')).toContainText('2 of 2');
  await expect(stat('Wins')).toContainText('1 of them shared');
  await expect(stat('Average finish')).toContainText('1.0 of 2.5');
  await expect(stat('Average round')).toContainText('27.5');
  await expect(stat('Rounds scoring zero')).toContainText('0 of 4');
  await expect(stat('Busts')).toContainText('0 of 2');
  await expect(stat('Busts')).toContainText('didn’t record');
  await expect(stat('Flip 7s')).toContainText('1 of 2');
  await expect(page.getByText('Ahead 1, behind 0, tied 1')).toBeVisible();
  await button(page, 'Vengeance').click();
  await expect(stat('Busts')).toContainText('No data yet');
  await button(page, 'Brutal').click();
  await expect(page.getByText('Ana hasn’t finished a Brutal game yet')).toBeVisible();
  await button(page, 'All').click();
  await stat('Best round').getByRole('button').click();
  await expect(page).toHaveURL(/#\/history\/g1$/);
});

test('a backup downloads, and loading it shows what is inside before adding', async ({ page }) => {
  await openWith(page, { ...all, settings: { finishedSinceBackup: 5 } });
  await expect(page.getByText('5 games finished since your last backup')).toBeVisible();
  await button(page, 'Back up now').click();
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a backup').click()]);
  await expect(page.getByText('Backup saved')).toBeVisible(); // before anything slow: the message goes after a few seconds
  expect(file.suggestedFilename()).toMatch(/^flip7-score-keeper-\d{4}-\d\d-\d\d\.backup\.json$/);
  const text = await readFile(await file.path(), 'utf8');
  await openApp(page, '/');
  await expect(page.getByText('since your last backup')).toHaveCount(0);

  await openWith(page, { players: people('Ana'), games: [] }, '/backup');
  await page.reload();
  const load = body => page.getByLabel('Choose a backup file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(body) });
  await load('hello');
  await expect(page.getByText('isn’t a Flip 7 Score Keeper backup')).toBeVisible();
  await load(text.slice(0, -50));
  await expect(page.getByText('damaged')).toBeVisible();
  expect((await saved(page)).games).toEqual([]);
  await load(text);
  await expect(page.getByText('4 players and 3 finished games')).toBeVisible();
  await button(page, 'Add to what’s here').click();
  await expect(page.getByText('3 games added')).toBeVisible();
  const s = await saved(page);
  expect([s.players.length, s.games.length]).toEqual([4, 3]);
});

test('replacing everything asks first', async ({ page }) => {
  await openWith(page, all, '/backup');
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a backup').click()]);
  await expect(page.getByText('Backup saved')).toBeVisible();
  const path = await file.path();
  await openWith(page, { players: people('Zed'), games: [] }, '/backup');
  await page.reload();
  await page.getByLabel('Choose a backup file').setInputFiles(path);
  await button(page, 'Replace everything').click();
  await button(page, 'Cancel').click();
  expect((await saved(page)).players.map(p => p.name)).toEqual(['Zed']);
  await button(page, 'Replace everything').click();
  await button(page, 'Replace').click();
  await expect(page.getByText('Everything was replaced')).toBeVisible();
  expect((await saved(page)).games.length).toBe(3);
});

test('records fit a narrow phone with nine long names', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const nine = Array.from({ length: 9 }, (_, i) => player(`Bartholomew${i} Featherstone`)).map((p, i) => ({ ...p, id: 'p' + i }));
  const many = game('big', nine.map(p => p.id), Array.from({ length: 14 }, (_, r) => round(Object.fromEntries(nine.map((p, i) => [p.id, e((r * 7 + i * 5) % 31)])))), { finishedAt: '2026-01-07T11:00:00.000Z' });
  await openWith(page, { players: nine, games: [many] }, '/history');
  for (const path of ['/history', '/history/big', '/players', '/players/p0', '/backup']) {
    await openApp(page, path);
    expect([path, await noSideways(page), await smallTargets(page)]).toEqual([path, true, []]);
  }
});

test('undo while fixing a finished game keeps what was changed since', async ({ page }) => {
  await openWith(page, all, '/history/g1/round/1');
  const who = name => page.getByRole('region', { name, exact: true });
  await who('Ana').getByRole('button').first().click();
  await who('Ana').getByRole('button', { name: 'Clear', exact: true }).click();
  await who('Cal').getByRole('button').first().click();
  await who('Cal').getByRole('button', { name: 'Bust', exact: true }).click();
  await button(page, 'Undo').click();
  await expect(who('Ana').locator('.pts')).toHaveText('20');
  await expect(who('Cal').locator('.pts')).toHaveText('Bust');
});

test('undoing “busted” while fixing a finished game takes it back', async ({ page }) => {
  await openWith(page, all, '/history/g1/round/1');
  const ana = page.getByRole('region', { name: 'Ana', exact: true });
  await ana.getByRole('button').first().click();
  await ana.getByRole('button', { name: 'Clear', exact: true }).click();
  await button(page, 'Ana busted').click();
  await expect(ana.locator('.pts')).toHaveText('Bust');
  await button(page, 'Undo').click();
  await expect(ana.locator('.pts')).toHaveText('–');
});

test('a backup can be chosen whatever type the phone thinks it is', async ({ page }) => {
  await openWith(page, all, '/backup');
  await expect(page.getByLabel('Choose a backup file')).not.toHaveAttribute('accept');
});

test('deleting the only game of the chosen player goes back to showing everyone', async ({ page }) => {
  const eve = game('g4', ['ana', 'eve'], [round({ ana: e(60), eve: e(5) })], { target: 50, finishedAt: '2026-01-08T11:00:00.000Z' });
  await openWith(page, { players: people('Ana', 'Ben', 'Cal', 'Eve'), games: [...games, eve] }, '/history');
  await page.getByLabel('Player').selectOption('Eve');
  await rows(page).click();
  await button(page, 'Delete this game').click();
  await button(page, 'Delete').click();
  await expect(rows(page)).toHaveCount(3);
  await expect(page.getByLabel('Player')).toHaveValue('');
});

test('the player dropdown can be read in every browser', async ({ page }) => {
  await openWith(page, all, '/history');
  const picture = (await page.getByLabel('Player').screenshot()).toString('base64');
  // How bright the box is behind its white text, from the picture itself: browsers can ignore the colors asked for.
  const brightness = await page.evaluate(async src => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + src;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const pen = canvas.getContext('2d');
    pen.drawImage(image, 0, 0);
    return Math.max(...pen.getImageData(image.width / 2, image.height / 2, 1, 1).data.slice(0, 3));
  }, picture);
  expect(brightness).toBeLessThan(120);
});

test('adding a backup says when it leaves out a game in progress', async ({ page }) => {
  const load = async state => {
    await openWith(page, state, '/backup');
    await page.reload();
    const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a backup').click()]);
    const path = await file.path();
    await openWith(page, { players: people('Zed'), games: [], current: null }, '/backup');
    await page.reload();
    await page.getByLabel('Choose a backup file').setInputFiles(path);
    await expect(button(page, 'Add to what’s here')).toBeVisible();
  };
  await load({ ...all, current: game('now', ['ana', 'ben'], [round({ ana: e(5), ben: e(6) })]) });
  await expect(page.getByText('It also has a game in progress. Adding leaves that game out. Replacing brings it in.')).toBeVisible();
  await button(page, 'Add to what’s here').click();
  await expect(page.getByText('3 games added. The game in progress was left out')).toBeVisible();
  expect((await saved(page)).current).toBe(null);

  await load({ ...all, current: null });
  await expect(page.getByText('game in progress')).toHaveCount(0);
});
