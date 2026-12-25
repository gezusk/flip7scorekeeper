import { test } from 'node:test';
import { deepStrictEqual as eq, ok } from 'node:assert/strict';
import { writeBackup, readBackup, addBackup, leavesOutCurrent, replaceWithBackup } from '../../js/backup.js';
import { emptyState } from '../../js/state.js';

const e = (score, more = {}) => ({ score, bust: false, flip7: false, cards: null, ...more });
const player = (id, name, hidden = false) => ({ id, name, hidden });
const game = (id, playerIds, rounds, more = {}) => ({
  id, version: 'vengeance', brutal: true, target: 10, playerIds,
  startedAt: '2026-01-01T10:00:00.000Z', finishedAt: '2026-01-03T11:00:00.000Z', rounds, ...more,
});
const round = (entries, attackOn = null) => ({ entries, attackOn });
const seven = { numbers: [1, 2, 3, 4, 5, 6, 8], mods: ['-2'] };

const full = () => ({
  ...emptyState(),
  players: [player('a', 'Ana'), player('b', '<b>Zoë</b> 🎲', true), player('c', 'Cal')],
  games: [
    game('g1', ['a', 'b'], [round({ a: e(27, { flip7: true, cards: seven }), b: e(8) }, 'b')]),
    game('g2', ['b', 'a'], [round({ a: e(0, { bust: null, flip7: null }), b: e(12, { bust: null, flip7: null }) })], { brutal: false, startedAt: '2026-02-01T10:00:00.000Z', finishedAt: '2026-02-01T11:00:00.000Z' }),
  ],
  current: game('g3', ['a', 'c'], [round({ a: e(4), c: e(0, { bust: true }) })], { finishedAt: null, target: 200 }),
  drafts: {
    0: { entries: { a: { ...e(5), beforeBust: null }, c: { ...e(0, { bust: true }), beforeBust: null } }, attackOn: null },
    1: { entries: { a: { ...e(0, { bust: true }), beforeBust: e(13, { cards: { numbers: [13], mods: [] } }) }, c: { ...e(null), beforeBust: null } }, attackOn: null },
  },
  settings: { lastVersion: 'vengeance', lastBrutal: true, finishedSinceBackup: 3 },
});
const edited = change => { const file = JSON.parse(writeBackup(full())); change(file.state, file); return readBackup(JSON.stringify(file)); };
const data = s => readBackup(writeBackup(s)).data;

test('writing, reading and replacing gives back the same state', () => {
  const read = readBackup(writeBackup(full()));
  eq([read.ok, read.reason], [true, undefined]);
  eq(replaceWithBackup(read.data), full());
});
test('the summary says what is inside', () => {
  eq(readBackup(writeBackup(full())).summary, { players: 3, games: 2, from: '2026-01-03T11:00:00.000Z', to: '2026-02-01T11:00:00.000Z' });
  eq(readBackup(writeBackup(emptyState())).summary, { players: 0, games: 0, from: null, to: null });
});

test('adding a file twice adds nothing the second time', () => {
  const first = addBackup(emptyState(), data(full()));
  eq([first.added, first.skipped, first.state.players.length], [2, 0, 3]);
  const second = addBackup(first.state, data(full()));
  eq([second.added, second.skipped], [0, 2]);
  eq(second.state, first.state);
});
test('players who match by name join up, whatever their ID', () => {
  const mine = { ...emptyState(), players: [player('x', 'Ana')] };
  const theirs = { ...emptyState(), players: [player('a', 'ANA'), player('b', 'Ben')], games: [
    game('g1', ['b', 'a'], [round({ a: e(8), b: e(30, { flip7: true }) }, 'a')]),
  ] };
  const { state } = addBackup(mine, data(theirs));
  eq(state.players, [player('x', 'Ana'), player('b', 'Ben')]);
  eq(state.games[0].playerIds, ['b', 'x']);
  eq(state.games[0].rounds, [round({ x: e(8), b: e(30, { flip7: true }) }, 'x')]);
});
test('two players in a file never merge into one', () => {
  // "a" has since been renamed Ben here, and the file also has a different Ben.
  const mine = { ...emptyState(), players: [player('a', 'Ben')] };
  const theirs = { ...emptyState(), players: [player('a', 'Ana'), player('b', 'Ben')], games: [game('g1', ['a', 'b'], [round({ a: e(8), b: e(12) })])] };
  const { state } = addBackup(mine, data(theirs));
  eq(state.players, [player('a', 'Ben'), player('b', 'Ben (2)')]);
  eq(state.games[0].playerIds, ['a', 'b']);
});
test('adding leaves the game in progress and the settings alone', () => {
  const mine = full();
  const { state } = addBackup(mine, data({ ...emptyState(), players: [player('z', 'Zed'), player('c', 'Cal')], games: [game('new', ['z', 'c'], [round({ z: e(12), c: e(1) })])], current: null }));
  eq([state.current, state.drafts, state.settings], [mine.current, mine.drafts, mine.settings]);
  eq(state.games.length, 3);
  eq(addBackup(emptyState(), data(full())).state.current, null);
});

test('something else entirely is not a backup', () => {
  for (const text of ['hello', '', '{}', '[]', 'null', '7', '{"app":"other","state":{}}']) eq(readBackup(text), { ok: false, reason: 'not-a-backup' });
});
test('a backup cut short is damaged', () => eq(readBackup(writeBackup(full()).slice(0, -40)), { ok: false, reason: 'damaged' }));
test('a file from a newer version says so', () => eq(edited(s => { s.schema = 2; s.players = 'changed'; }), { ok: false, reason: 'newer-version' }));

const damage = {
  'an unknown player in a game': s => { s.games[0].playerIds = ['a', 'ghost']; },
  'an unknown player in a round': s => { s.games[0].rounds[0].entries.ghost = e(1); },
  'a missing entry': s => { delete s.games[0].rounds[0].entries.a; },
  'a score that is not whole': s => { s.games[0].rounds[0].entries.a.score = 2.5; },
  'a score that is text': s => { s.games[0].rounds[0].entries.a.score = '27'; },
  'a blank score in a saved round': s => { s.games[0].rounds[0].entries.a.score = null; },
  'an attack on someone outside the game': s => { s.games[0].rounds[0].attackOn = 'c'; },
  'an attack outside Brutal': s => { s.games[0].brutal = false; },
  'a negative score outside Brutal': s => { s.games[1].rounds[0].entries.a.score = -3; },
  'a card that does not exist': s => { s.games[0].rounds[0].entries.a.cards = { numbers: [14], mods: [] }; },
  'the same card twice': s => { s.games[0].rounds[0].entries.a.cards = { numbers: [5, 5], mods: [] }; },
  'three 13s': s => { s.games[0].rounds[0].entries.a.cards = { numbers: [13, 13, 13], mods: [] }; },
  'an unknown bust value': s => { s.games[0].rounds[0].entries.a.bust = 'no'; },
  'an unknown version': s => { s.games[0].version = 'deluxe'; },
  'an unfinished game among the finished': s => { s.games[0].finishedAt = null; },
  'a date that is not a date': s => { s.games[0].startedAt = 'yesterday'; },
  'two games with one ID': s => { s.games[1].id = 'g1'; },
  'two players with one ID': s => { s.players[1].id = 'a'; },
  'two players with one name': s => { s.players[1].name = 'ana'; },
  'a nameless player': s => { s.players[0].name = ' '; },
  'a player listed twice in a game': s => { s.games[0].playerIds = ['a', 'a']; },
  'an ID that is not plain text': s => { s.players[2].id = '__proto__'; s.current = null; s.drafts = {}; },
  'a draft for a round that cannot exist': s => { s.drafts[5] = s.drafts[1]; },
  'drafts without a game': s => { s.current = null; },
  'missing settings': s => { delete s.settings; },
  'missing players': s => { delete s.players; },
};
for (const [name, change] of Object.entries(damage)) {
  test(`damaged: ${name}`, () => eq(edited(change), { ok: false, reason: 'damaged' }));
}
test('two 13s are allowed in Vengeance', () => ok(edited(s => { s.games[0].rounds[0].entries.a.cards = { numbers: [13, 13], mods: [] }; }).ok));

test('adding leaves out a game in progress, unless that game is already here', () => {
  const file = data(full());
  eq(leavesOutCurrent(emptyState(), file), true);
  eq(leavesOutCurrent(full(), file), false);
  eq(leavesOutCurrent({ ...full(), current: null, drafts: {}, games: [{ ...full().current, finishedAt: '2026-03-01T11:00:00.000Z' }] }, file), false);
  eq(leavesOutCurrent(emptyState(), data({ ...full(), current: null, drafts: {} })), false);
});
