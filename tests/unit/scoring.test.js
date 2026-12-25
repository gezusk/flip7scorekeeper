import { test } from 'node:test';
import { deepStrictEqual as eq } from 'node:assert/strict';
import {
  CARD_SETS, scoreCards, effectiveScore, totals, standings, winners, reachedTarget, firstPlayer, checkRound,
} from '../../js/scoring.js';

const s = (v, numbers, mods = [], o = {}) => scoreCards(v, { numbers, mods }, o);
const hand48 = [13, 11, 9, 6, 4, 3, 2];
const brutal = { brutal: true };

const entry = (score, more = {}) => ({ score, bust: false, flip7: false, cards: null, ...more });
const round = (scores, attackOn = null) => ({
  entries: Object.fromEntries(Object.entries(scores).map(([id, x]) => [id, typeof x === 'number' ? entry(x) : x])),
  attackOn,
});
const game = (playerIds, rounds, more = {}) => ({
  id: 'g', version: 'classic', brutal: false, target: 200, playerIds, startedAt: '', finishedAt: null, rounds, ...more,
});

test('card sets match the two decks', () => {
  eq(CARD_SETS.classic, { numbers: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], mods: ['+2', '+4', '+6', '+8', '+10', 'x2'] });
  eq(CARD_SETS.vengeance, { numbers: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], mods: ['-2', '-4', '-6', '-8', '-10', '/2'] });
});

test('classic: plus cards add to the numbers', () => eq(s('classic', [11, 5, 12], ['+4']), { score: 32, flip7: false }));
test('classic: x2 doubles the numbers', () => eq(s('classic', [12, 11, 9, 4], ['x2']).score, 72));
test('classic: x2 leaves plus cards alone', () => eq(s('classic', [10], ['+10', 'x2']).score, 30));
test('classic: seven numbers, the zero included, is a Flip 7', () => eq(s('classic', [0, 1, 2, 3, 4, 5, 6]), { score: 36, flip7: true }));
test('classic: x2 leaves the 15 alone', () => eq(s('classic', [0, 1, 2, 3, 4, 5, 6], ['x2']).score, 57));
test('classic: a plus card scores without any numbers', () => eq(s('classic', [], ['+4', 'x2']).score, 4));
test('classic: the zero does not wipe out the hand', () => eq(s('classic', [0, 12]).score, 12));
test('classic: a bust scores nothing', () => eq(s('classic', [12, 11], ['+4'], { bust: true }), { score: 0, flip7: false }));

test('vengeance: halve, subtract, then add 15', () => eq(s('vengeance', hand48, ['/2', '-4']), { score: 35, flip7: true }));
test('vengeance: halving rounds down', () => eq(s('vengeance', [13, 12], ['/2', '-4']).score, 8));
test('vengeance: a round stops at zero', () => eq(s('vengeance', [3], ['-10']).score, 0));
test('vengeance: the floor applies before the 15', () => eq(s('vengeance', [0, 1, 2, 3, 4, 5, 6], ['-10', '-8', '-6']).score, 15));
test('vengeance: the Zero scores nothing without a Flip 7', () => eq(s('vengeance', [0, 13, 12, 11, 10, 9]).score, 0));
test('vengeance: the Zero and a second 13 both count toward seven', () => eq(s('vengeance', [0, 13, 13, 1, 2, 3, 4]), { score: 51, flip7: true }));

test('brutal: a round can go below zero', () => eq(s('vengeance', [3], ['-10'], brutal).score, -7));
test('brutal: only minus cards count after a bust', () => eq(s('vengeance', [12], ['-6', '-4', '/2'], { ...brutal, bust: true }), { score: -10, flip7: false }));
test('brutal: a bust with nothing given to it is zero', () => eq(s('vengeance', [], [], { ...brutal, bust: true }).score, 0));
test('brutal: giving the 15 away leaves it off your own score', () => eq(s('vengeance', hand48, ['/2', '-4'], { ...brutal, keepBonus: false }), { score: 20, flip7: true }));
test('brutal: the Zero is exactly zero, minus cards or not', () => eq(s('vengeance', [0, 5], ['-4'], brutal).score, 0));

test('an attack takes 15 off that player only', () => {
  const r = round({ a: 8, b: 20 }, 'a');
  eq([effectiveScore(r, 'a'), effectiveScore(r, 'b')], [-7, 20]);
});
test('a player with no score yet has no effective score', () => eq(effectiveScore(round({ a: entry(null) }, 'a'), 'a'), null));

test('totals add every round, attacks included', () => {
  eq(totals(game(['a', 'b'], [round({ a: 10, b: 20 }), round({ a: 5, b: 1 }, 'b')])), { a: 15, b: 6 });
});
test('totals are zero before the first round', () => eq(totals(game(['a', 'b'], [])), { a: 0, b: 0 }));

test('standings run highest first and ties share a place', () => {
  eq(standings(game(['a', 'b', 'c', 'd'], [round({ a: 10, b: 50, c: 60, d: 50 })])), [
    { playerId: 'c', total: 60, place: 1 },
    { playerId: 'b', total: 50, place: 2 },
    { playerId: 'd', total: 50, place: 2 },
    { playerId: 'a', total: 10, place: 4 },
  ]);
});
test('tied leaders both win', () => eq(winners(game(['a', 'b', 'c'], [round({ a: 205, b: 100, c: 205 })])), ['a', 'c']));
test('the game is over once someone reaches the target', () => {
  eq(reachedTarget(game(['a', 'b'], [round({ a: 199, b: 3 })])), false);
  eq(reachedTarget(game(['a', 'b'], [round({ a: 200, b: 3 })])), true);
});
test('an attack can hold a player under the target', () => {
  const g = game(['a', 'b'], [round({ a: 190, b: 0 }), round({ a: 20, b: entry(5, { flip7: true }) }, 'a')], { version: 'vengeance', brutal: true });
  eq(totals(g).a, 195);
  eq(reachedTarget(g), false);
});

test('the first player moves one seat each round and wraps round', () => {
  const g = game(['a', 'b', 'c', 'd'], []);
  eq([0, 3, 4, 5].map(i => firstPlayer(g, i)), ['a', 'd', 'a', 'b']);
});

const plain = game(['a', 'b'], []);
const cruel = game(['a', 'b'], [], { version: 'vengeance', brutal: true });
const f7 = { flip7: true };

test('a complete round has no problems', () => {
  eq(checkRound(plain, round({ a: entry(40, f7), b: entry(0, { bust: true }) })), []);
  eq(checkRound(cruel, round({ a: entry(2, f7), b: -7 }, 'b')), []);
  eq(checkRound(plain, round({ a: entry(0, { bust: null, flip7: null }), b: 12 })), []);
});
test('check: missing covers a blank score and an absent player', () => {
  eq(checkRound(plain, round({ a: entry(null) })), [{ code: 'missing', playerId: 'a' }, { code: 'missing', playerId: 'b' }]);
});
test('check: two Flip 7s names both players', () => {
  eq(checkRound(plain, round({ a: entry(40, f7), b: entry(30, f7) })), [{ code: 'two-flip7', playerId: 'a' }, { code: 'two-flip7', playerId: 'b' }]);
});
test('check: nobody can bust and Flip 7', () => {
  eq(checkRound(cruel, round({ a: entry(0, { bust: true, flip7: true }), b: 1 })), [{ code: 'bust-and-flip7', playerId: 'a' }]);
});
test('check: an attack needs a Flip 7', () => eq(checkRound(cruel, round({ a: 5, b: 1 }, 'b')), [{ code: 'attack-needs-flip7', playerId: 'b' }]));
test('check: nobody attacks themselves', () => eq(checkRound(cruel, round({ a: entry(30, f7), b: 1 }, 'a')), [{ code: 'attack-self', playerId: 'a' }]));
test('check: below zero is only allowed in Brutal', () => {
  eq(checkRound(plain, round({ a: -1, b: 1 })), [{ code: 'negative', playerId: 'a' }]);
  eq(checkRound(cruel, round({ a: -1, b: 1 })), []);
});
test('check: a Flip 7 is worth at least 15 outside Brutal', () => {
  eq(checkRound(plain, round({ a: entry(14, f7), b: 1 })), [{ code: 'flip7-too-low', playerId: 'a' }]);
  eq(checkRound(plain, round({ a: entry(15, f7), b: 1 })), []);
  eq(checkRound(cruel, round({ a: entry(14, f7), b: 1 })), []);
});
