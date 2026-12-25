import { test, expect } from '@playwright/test';
import { openWith, openApp, saved, people, player, game, round, e, bust, noSideways, smallTargets } from './helpers.js';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const row = (page, name) => page.getByRole('region', { name, exact: true });
const open = (page, name) => row(page, name).getByRole('button').first().click();
const tap = async (page, name, ...cards) => { for (const c of cards) await row(page, name).getByRole('button', { name: c, exact: true }).click(); };
const score = (page, name) => row(page, name).locator('.pts');
const order = page => page.getByRole('region').evaluateAll(all => all.map(x => x.getAttribute('aria-label')));
const board = page => page.getByRole('list', { name: 'Total scores' }).getByRole('listitem').evaluateAll(all => all.map(x => `${x.dataset.name} ${x.querySelector('.tot').textContent}`));
const four = people('Ana', 'Ben', 'Cal', 'Dee'), ids = four.map(p => p.id);
const scores = (...all) => round(Object.fromEntries(ids.map((id, i) => [id, all[i] === 'bust' ? bust() : e(all[i])])));
const playing = (rounds = [], more = {}) => ({ players: four, current: game('now', ids, rounds, more) });

test('cards add up as they are tapped, and a Flip 7 turns itself on', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  await tap(page, 'Ana', '13', '11', '9', '6', '4', '3', '÷2', '−4');
  await expect(score(page, 'Ana')).toHaveText('19');
  await tap(page, 'Ana', '2');
  await expect(score(page, 'Ana')).toContainText('35');
  await expect(row(page, 'Ana').getByText('Flip 7!')).toBeVisible();
  await expect(row(page, 'Ana').getByRole('button', { name: '12', exact: true })).toBeDisabled();
  await tap(page, 'Ana', '2');
  await expect(score(page, 'Ana')).toHaveText('19');
});

test('the LUCKY 13 appears only once 13 is picked, and only in Vengeance', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  const lucky = button(page, 'Lucky 13');
  await expect(lucky).toHaveCount(0);
  await tap(page, 'Ana', '13');
  await expect(lucky).toContainText('LUCKY');
  await lucky.click();
  await expect(score(page, 'Ana')).toHaveText('26');
  await tap(page, 'Ana', '13');
  await expect(score(page, 'Ana')).toHaveText('–');
  await openWith(page, playing([], { version: 'classic' }), '/round/1');
  await page.reload();
  await expect(button(page, '13')).toHaveCount(0);
  await tap(page, 'Ana', '11', '5', '12', '+4', '×2');
  await expect(score(page, 'Ana')).toHaveText('60');
});

test('lines set the modifiers apart from the numbers and the buttons', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  const parts = await page.locator('.pad').evaluate(pad => [...pad.children].map(x => (x.tagName === 'HR' ? 'line' : x.className)));
  expect(parts).toEqual(['keys', 'line', 'keys six', 'line', 'acts']);
});

test('players are listed in turn order, and Next follows it', async ({ page }) => {
  await openWith(page, playing([scores(1, 2, 3, 4)]), '/round/2');
  expect(await order(page)).toEqual(['Ben', 'Cal', 'Dee', 'Ana']);
  await expect(page.getByText('Ben goes first')).toBeVisible();
  await expect(row(page, 'Ben').getByText('First')).toBeVisible();
  await tap(page, 'Ben', '5');
  await button(page, 'Next').click();
  await expect(row(page, 'Cal').getByRole('button', { name: '5', exact: true })).toBeVisible();
  await tap(page, 'Cal', 'Bust');
  await button(page, 'Next').click();
  await button(page, 'Next').click();
  await expect(row(page, 'Ana').getByRole('button', { name: '5', exact: true })).toBeVisible();
  await button(page, 'Next').click();
  await expect(row(page, 'Dee').getByRole('button', { name: '5', exact: true })).toBeVisible();
});

test('saving goes to total scores, highest first, with the next starter marked', async ({ page }) => {
  await openWith(page, playing([scores(10, 20, 30, 'bust')]), '/game');
  await expect(page.getByRole('listitem').filter({ hasText: 'Starts round 2' })).toHaveAttribute('data-name', 'Ben');
  await button(page, 'Enter round 2').click();
  await tap(page, 'Ben', 'Bust');
  await open(page, 'Dee');
  await tap(page, 'Dee', '12', '11', '10');
  await button(page, 'Other 2 busted').click();
  await button(page, 'Save round').click();
  await expect(page).toHaveURL(/#\/game$/);
  expect(await board(page)).toEqual(['Dee 33', 'Cal 30', 'Ben 20', 'Ana 10']);
  await expect(page.getByRole('listitem').filter({ hasText: 'Starts round 3' })).toHaveAttribute('data-name', 'Cal');
  await expect(page.getByRole('listitem').first()).toContainText('+33 last round, 167 to go');
  await expect(page.getByRole('listitem').last()).toContainText('Busted last round');
  await page.goBack();
  await expect(page).not.toHaveURL(/#\/round/);
});

test('a round can’t be saved until everyone is scored, and it says who is missing', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  await tap(page, 'Ana', '5');
  await expect(page.getByText('Ben, Cal and Dee still need a score')).toBeVisible();
  await expect(button(page, 'Save round')).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Save round').click({ force: true });
  await expect(page.getByText('Ben needs a score first')).toBeVisible();
  expect((await saved(page)).current.rounds).toEqual([]);
  await button(page, 'Other 3 busted').click();
  await expect(score(page, 'Ana')).toHaveText('5');
  await expect(score(page, 'Dee')).toHaveText('Bust');
  await button(page, 'Undo').click();
  await expect(page.getByText('Ben, Cal and Dee still need a score')).toBeVisible();
});

test('two Flip 7s name both players and block saving', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  const seven = ['1', '2', '3', '4', '5', '6', '8'];
  await tap(page, 'Ana', ...seven);
  await button(page, 'Next').click();
  await tap(page, 'Ben', ...seven);
  await button(page, 'Other 2 busted').click();
  await expect(page.getByText('Ana and Ben are both marked as Flip 7')).toBeVisible();
  await expect(button(page, 'Save round')).toHaveAttribute('aria-disabled', 'true');
});

test('bust is one tap, and tapping it again brings the cards back', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  await tap(page, 'Ana', '12', '9', 'Bust');
  await expect(score(page, 'Ana')).toHaveText('Bust');
  await tap(page, 'Ana', 'Busted');
  await expect(score(page, 'Ana')).toHaveText('21');
});

test('clear empties one player and can be undone', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  await tap(page, 'Ana', '12', '9', 'Clear');
  await expect(score(page, 'Ana')).toHaveText('–');
  await button(page, 'Undo').click();
  await expect(score(page, 'Ana')).toHaveText('21');
});

test('a total can be typed instead, and going back to cards keeps them', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  await tap(page, 'Ana', '12', 'Type total', '3', '1');
  await expect(score(page, 'Ana')).toHaveText('31');
  await page.getByRole('switch', { name: /This was a Flip 7/ }).click();
  await expect(score(page, 'Ana')).toContainText('Flip 7');
  await tap(page, 'Ana', 'Use cards');
  await expect(score(page, 'Ana')).toHaveText('12');
  await tap(page, 'Ana', 'Type total', '0');
  await expect(score(page, 'Ana')).toHaveText('0');
  await button(page, 'Other 3 busted').click();
  await button(page, 'Save round').click();
  expect((await saved(page)).current.rounds[0].entries.ana).toEqual(e(0));
});

test('a typed Flip 7 under 15 is questioned', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  await tap(page, 'Ana', 'Type total', '9');
  await page.getByRole('switch', { name: /This was a Flip 7/ }).click();
  await button(page, 'Other 3 busted').click();
  await expect(page.getByText('A Flip 7 is worth at least 15. Check Ana’s total.')).toBeVisible();
  await expect(button(page, 'Save round')).toHaveAttribute('aria-disabled', 'true');
});

test('brutal: totals below zero, minus cards after a bust, and taking 15', async ({ page }) => {
  await openWith(page, playing([], { brutal: true }), '/round/1');
  await tap(page, 'Ana', 'Type total', 'Plus or minus', '7');
  await expect(score(page, 'Ana')).toHaveText('−7');
  await button(page, 'Next').click();
  await tap(page, 'Ben', 'Bust');
  await expect(row(page, 'Ben').getByRole('button', { name: '÷2' })).toHaveCount(0);
  await expect(row(page, 'Ben').getByRole('button', { name: '9', exact: true })).toHaveCount(0);
  await tap(page, 'Ben', '−6', '−4');
  await expect(score(page, 'Ben')).toContainText('−10');
  await button(page, 'Next').click();
  await tap(page, 'Cal', '1', '2', '3', '4', '5', '6', '8');
  await expect(score(page, 'Cal')).toContainText('44');
  await button(page, 'Take 15 from…').click();
  await tap(page, 'Cal', 'Dee');
  await expect(score(page, 'Cal')).toContainText('29');
  await expect(row(page, 'Dee')).toContainText('−15 from Cal');
  await button(page, 'Dee busted').click();
  await expect(score(page, 'Dee')).toContainText('−15');
  await button(page, 'Save round').click();
  expect(await board(page)).toEqual(['Cal 29', 'Ana −7', 'Ben −10', 'Dee −15']);
});

test('entries survive Back, the phone’s Back button and closing the app', async ({ page }) => {
  await openWith(page, playing([scores(1, 2, 3, 4)]), '/game');
  await button(page, 'Enter round 2').click();
  await tap(page, 'Ben', '13', '9', '−4');
  await button(page, 'Next').click();
  await tap(page, 'Cal', 'Bust');
  const check = async () => {
    await expect(score(page, 'Ben')).toHaveText('18');
    await expect(score(page, 'Cal')).toHaveText('Bust');
    await open(page, 'Ben');
    for (const c of ['13', '9', '−4']) await expect(row(page, 'Ben').getByRole('button', { name: c, exact: true })).toHaveAttribute('aria-pressed', 'true');
  };
  await button(page, 'Back').click();
  await button(page, 'Continue round 2').click();
  await check();
  await page.goBack();
  await expect(page).toHaveURL(/#\/game$/);
  await button(page, 'Continue round 2').click();
  await check();
  await page.reload();
  await check();
});

test('fixing a saved round changes the totals and leaves the new round alone', async ({ page }) => {
  await openWith(page, playing([scores(1, 2, 3, 4), scores(5, 6, 7, 8)]), '/round/3');
  await tap(page, 'Cal', '12');
  await button(page, 'Back').click();
  await page.getByRole('button', { name: /^Round 1/ }).click();
  await expect(page.getByText('Fixing a saved round')).toBeVisible();
  await open(page, 'Ana');
  await tap(page, 'Ana', '5', '0');
  await expect(score(page, 'Ana')).toHaveText('150');
  await tap(page, 'Ana', 'Delete', 'Delete', 'Delete', '5', '0');
  await expect(score(page, 'Ana')).toHaveText('50');
  await button(page, 'Back').click();
  await expect(page.getByRole('button', { name: /^Round 1, changes not saved/ })).toBeVisible();
  expect(await board(page)).toEqual(['Dee 12', 'Cal 10', 'Ben 8', 'Ana 6']);
  await page.reload();
  await page.getByRole('button', { name: /^Round 1/ }).click();
  await expect(score(page, 'Ana')).toHaveText('50');
  await button(page, 'Save changes').click();
  expect(await board(page)).toEqual(['Ana 55', 'Dee 12', 'Cal 10', 'Ben 8']);
  await button(page, 'Continue round 3').click();
  await expect(score(page, 'Cal')).toHaveText('12');
});

test('changes to a saved round can be dropped', async ({ page }) => {
  await openWith(page, playing([scores(1, 2, 3, 4)]), '/round/1');
  await expect(button(page, 'Drop changes')).toHaveCount(0);
  await open(page, 'Ben');
  await tap(page, 'Ben', 'Bust');
  await button(page, 'Drop changes').click();
  await expect(page).toHaveURL(/#\/game$/);
  expect(await board(page)).toEqual(['Dee 4', 'Cal 3', 'Ben 2', 'Ana 1']);
});

test('undo last round reopens it with its cards, until the next round has scores', async ({ page }) => {
  await openWith(page, playing(), '/round/1');
  await tap(page, 'Ana', '12', '9');
  await button(page, 'Other 3 busted').click();
  await button(page, 'Save round').click();
  await button(page, 'Undo last round').click();
  await expect(page).toHaveURL(/#\/round\/1$/);
  await expect(score(page, 'Ana')).toHaveText('21');
  await button(page, 'Save round').click();
  await button(page, 'Enter round 2').click();
  await tap(page, 'Ben', '5');
  await button(page, 'Back').click();
  await expect(button(page, 'Undo last round')).toHaveCount(0);
});

test('reaching the target shows the winner, a fix can reopen play, and finishing files the game', async ({ page }) => {
  await openWith(page, playing([scores(190, 50, 60, 195)]), '/round/2');
  await tap(page, 'Ben', 'Bust');
  await open(page, 'Ana');
  await tap(page, 'Ana', '12');
  await open(page, 'Dee');
  await tap(page, 'Dee', '7');
  await button(page, 'Cal busted').click();
  await button(page, 'Save round').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ana and Dee win');
  await expect(page.getByText(/Starts round/)).toHaveCount(0);
  await page.getByRole('button', { name: /^Round 2/ }).click();
  await open(page, 'Ana');
  await tap(page, 'Ana', 'Bust');
  await open(page, 'Dee');
  await tap(page, 'Dee', 'Bust');
  await button(page, 'Save changes').click();
  await expect(button(page, 'Enter round 3')).toBeVisible();
  await page.getByRole('button', { name: /^Round 2/ }).click();
  await open(page, 'Dee');
  await tap(page, 'Dee', 'Busted', '7');
  await button(page, 'Save changes').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Dee wins');
  await button(page, 'Finish game').click();
  const s = await saved(page);
  expect([s.current, s.games.length, s.games[0].rounds.length, s.settings.finishedSinceBackup]).toEqual([null, 1, 2, 1]);
});

test('nine players with awkward names fit a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const nine = ['W'.repeat(40), '<b>x</b>', 'Cal', 'Dee', 'Eli', 'Finn', 'Gus', 'Hana', 'Ivy'].map((name, i) => ({ id: 'p' + i, name, hidden: false }));
  const nineIds = nine.map(p => p.id);
  await openWith(page, { players: nine, current: game('now', nineIds, [round(Object.fromEntries(nineIds.map(id => [id, e(12)])))], { brutal: true }) }, '/round/1');
  await openApp(page, '/round/2');
  await tap(page, '<b>x</b>', '13', '12', '11', '10', '9', '8', '7', '−10', '−8');
  await button(page, 'Take 15 from…').click();
  for (const path of ['/round/2', '/game']) {
    if (path === '/game') await openApp(page, path);
    expect([path, await noSideways(page), await smallTargets(page)]).toEqual([path, true, []]);
  }
});

test('game pages with no game go home', async ({ page }) => {
  for (const path of ['/game', '/round/1']) {
    await openApp(page, path);
    await expect(button(page, 'New game')).toBeVisible();
  }
  await openWith(page, playing(), '/round/7');
  await page.reload();
  await expect(button(page, 'Enter round 1')).toBeVisible();
});

test('finishing with entries that aren’t saved asks first', async ({ page }) => {
  await openWith(page, playing([scores(190, 50, 60, 195)]), '/round/2');
  await tap(page, 'Ben', '12');
  await button(page, 'Back').click();
  await page.getByRole('button', { name: /^Round 1/ }).click();
  await open(page, 'Dee');
  await tap(page, 'Dee', 'Delete', 'Delete', 'Delete', '2', '0', '1');
  await button(page, 'Save changes').click();
  await button(page, 'Finish game').click();
  await expect(page.getByText('aren’t saved in round 2')).toBeVisible();
  await button(page, 'Go back').click();
  expect((await saved(page)).current.id).toBe('now');
  await button(page, 'Finish game').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Finish game' }).click();
  await expect(page).toHaveURL(/#\/history\/now$/);
});

test('two windows on the same game keep each other’s scores after Undo', async ({ page, context }) => {
  await openWith(page, playing(), '/round/1');
  await tap(page, 'Ana', '12');
  await button(page, 'Other 3 busted').click();
  const other = await context.newPage();
  await openApp(other, '/round/1');
  await open(other, 'Ana');
  await tap(other, 'Ana', '5');
  await expect(score(page, 'Ana')).toHaveText('17');
  await button(page, 'Undo').click();
  await expect(score(page, 'Ben')).toHaveText('–');
  await expect(score(other, 'Ben')).toHaveText('–');
  await expect(score(other, 'Ana')).toHaveText('17');
});
