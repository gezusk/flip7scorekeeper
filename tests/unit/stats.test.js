import { test } from 'node:test';
import { deepStrictEqual as eq } from 'node:assert/strict';
import { playerStats, headToHead, finishes } from '../../js/stats.js';
import { emptyState } from '../../js/state.js';

const e = (score, bust = false, flip7 = false) => ({ score, bust, flip7, cards: null });
const u = score => e(score, null, null);
const r = (entries, attackOn = null) => ({ entries, attackOn });
const g = (id, more) => ({ id, version: 'classic', brutal: false, target: 50, startedAt: '2026-01-01T10:00:00.000Z', finishedAt: '2026-01-01T11:00:00.000Z', ...more });

const game1 = g('g1', { playerIds: ['ana', 'ben', 'cal'], rounds: [
  r({ ana: e(20), ben: e(0, true), cal: e(30) }),
  r({ ana: e(40, false, true), ben: e(10), cal: e(20) }),
] });
const game2 = g('g2', { version: 'vengeance', finishedAt: '2026-01-02T11:00:00.000Z', playerIds: ['ana', 'ben'], rounds: [
  r({ ana: u(10), ben: u(0) }),
  r({ ana: u(40), ben: u(50) }),
] });
const players = ['Ana', 'Ben', 'Cal', 'Dee'].map(name => ({ id: name.toLowerCase(), name, hidden: false }));
const inProgress = g('now', { finishedAt: null, playerIds: ['ana', 'ben'], rounds: [r({ ana: e(99), ben: e(0, true) })] });
// Stored newest first, so "earlier" can't come from storage order.
const state = { ...emptyState(), players, games: [game2, game1], current: inProgress };

test('Ana across every game', () => eq(playerStats(state, 'ana', 'all'), {
  games: 2, wins: 2, sharedWins: 1, winRate: 1, avgFinish: 1, avgGroup: 2.5, avgRound: 27.5,
  bestRound: { score: 40, gameId: 'g1' }, zeroRounds: 0, rounds: 4, busts: 0, bustKnown: 2, flip7s: 1, flip7Known: 2,
}));
test('Ben across every game', () => eq(playerStats(state, 'ben', 'all'), {
  games: 2, wins: 1, sharedWins: 1, winRate: 0.5, avgFinish: 2, avgGroup: 2.5, avgRound: 15,
  bestRound: { score: 50, gameId: 'g2' }, zeroRounds: 2, rounds: 4, busts: 1, bustKnown: 2, flip7s: 0, flip7Known: 2,
}));

const nothing = {
  games: 0, wins: 0, sharedWins: 0, winRate: null, avgFinish: null, avgGroup: null, avgRound: null,
  bestRound: null, zeroRounds: 0, rounds: 0, busts: 0, bustKnown: 0, flip7s: 0, flip7Known: 0,
};
test('no games gives no rates rather than zeros', () => {
  eq(playerStats(state, 'ana', 'brutal'), nothing);
  eq(playerStats(state, 'dee', 'all'), nothing);
});

const brutal = g('g3', { version: 'vengeance', brutal: true, playerIds: ['ana', 'ben'], rounds: [
  r({ ana: e(8), ben: e(60, false, true) }, 'ana'),
] });
const withBrutal = { ...state, games: [game2, game1, brutal] };
test('filters keep Brutal apart from standard Vengeance', () => {
  eq(['all', 'classic', 'vengeance', 'brutal'].map(f => playerStats(withBrutal, 'ana', f).games), [3, 1, 1, 1]);
});
test('average and best rounds count an attack against the player', () => {
  const s = playerStats(withBrutal, 'ana', 'brutal');
  eq([s.avgRound, s.bestRound, s.zeroRounds], [-7, { score: -7, gameId: 'g3' }, 0]);
});

test('head to head compares places, most games together first', () => eq(headToHead(state, 'ana', 'all'), [
  { opponentId: 'ben', games: 2, ahead: 1, behind: 0, tied: 1 },
  { opponentId: 'cal', games: 1, ahead: 1, behind: 0, tied: 0 },
]));
test('head to head counts finishing behind', () => {
  eq(headToHead(state, 'ben', 'classic').map(h => [h.opponentId, h.ahead, h.behind, h.tied]), [['ana', 0, 1, 0], ['cal', 0, 1, 0]]);
  eq(headToHead(state, 'ana', 'brutal'), []);
});

test('finishes run newest first', () => {
  eq(finishes(state, 'ben', 'all'), [{ gameId: 'g2', place: 1 }, { gameId: 'g1', place: 3 }]);
  eq(finishes(state, 'ben', 'brutal'), []);
});
