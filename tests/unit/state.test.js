import { test } from 'node:test';
import { deepStrictEqual as eq, throws, ok } from 'node:assert/strict';
import * as raw from '../../js/state.js';
import { totals, winners } from '../../js/scoring.js';

// Every call goes through a deep-frozen input, so any function that changes the state it was given throws.
const freeze = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
const S = Object.fromEntries(Object.entries(raw).map(([k, f]) => [k, typeof f === 'function' ? (...a) => freeze(f(...a.map(freeze))) : f]));
const refuses = (code, fn) => throws(fn, e => e.message === code || (ok(false, `expected ${code}, got ${e.message}`)));

const withPlayers = (...names) => names.reduce((s, n) => S.addPlayer(s, n), S.emptyState());
const idOf = (s, name) => s.players.find(p => p.name === name).id;
const start = (names, more = {}) => {
  const s = withPlayers(...names);
  return S.startGame(s, { version: 'vengeance', brutal: false, target: 200, playerIds: s.players.map(p => p.id), ...more });
};
const typed = (s, i, scores) => scores.reduce((st, x, seat) => S.updateDraft(st, i, st.current.playerIds[seat], x === 'bust' ? { bust: true } : { score: x }), s);
const play = (s, ...rounds) => rounds.reduce((st, scores) => { const i = st.current.rounds.length; return S.saveDraft(typed(st, i, scores), i); }, s);
const ent = (s, i, seat) => s.drafts[i].entries[s.current.playerIds[seat]];
const visible = ({ score, bust, flip7, cards }) => ({ score, bust, flip7, cards });
const cards = (numbers, mods = []) => ({ cards: { numbers, mods } });
const seven = cards([1, 2, 3, 4, 5, 6, 8]); // 29, or 44 with the bonus

// ---- players
test('names are trimmed and inner spaces collapsed', () => eq(withPlayers('  Ana   Lee ').players.map(p => [p.name, p.hidden]), [['Ana Lee', false]]));
test('a name in use is refused whatever its capitals and spaces', () => refuses('name-taken', () => S.addPlayer(withPlayers('Ana'), ' ana ')));
test('a blank name is refused', () => refuses('name-empty', () => S.addPlayer(S.emptyState(), '   ')));
test('markup, accents and emoji are kept exactly', () => eq(withPlayers('<b>Zoë</b> 🎲').players[0].name, '<b>Zoë</b> 🎲'));
test('two ways of typing the same accent are the same name', () => refuses('name-taken', () => S.addPlayer(withPlayers('Zo\u00eb'), 'Zoe\u0308')));
test('a hidden player still owns their name', () => {
  const s = withPlayers('Ana');
  refuses('name-taken', () => S.addPlayer(S.setHidden(s, idOf(s, 'Ana'), true), 'Ana'));
});
test('renaming keeps the ID and allows a change of capitals', () => {
  const s = withPlayers('Ana', 'Ben'), id = idOf(s, 'Ana');
  eq(S.renamePlayer(s, id, 'ANA').players.find(p => p.id === id).name, 'ANA');
  refuses('name-taken', () => S.renamePlayer(s, id, 'ben'));
  refuses('unknown-player', () => S.renamePlayer(s, 'nobody', 'Cal'));
});
test('a player in the current game or a finished one cannot be deleted', () => {
  const s = start(['Ana', 'Ben'], { target: 10 });
  const id = idOf(s, 'Ana');
  refuses('has-games', () => S.deletePlayer(s, id));
  refuses('has-games', () => S.deletePlayer(S.finishGame(play(s, [10, 0])), id));
});
test('a player with no games can be deleted', () => {
  const s = withPlayers('Ana', 'Ben');
  eq(S.deletePlayer(s, idOf(s, 'Ana')).players.map(p => p.name), ['Ben']);
});
test('the picker lists most-played first, then by name, without hidden players', () => {
  let s = start(['Dee', 'cal', 'Ben', 'Ana'], { target: 10 });
  s = S.discardCurrent(s);
  s = S.startGame(s, { version: 'classic', brutal: false, target: 10, playerIds: [idOf(s, 'Dee'), idOf(s, 'cal')] });
  s = S.finishGame(play(s, [10, 0]));
  eq(S.pickerPlayers(s).map(p => p.name), ['cal', 'Dee', 'Ana', 'Ben']);
  eq(S.pickerPlayers(S.setHidden(s, idOf(s, 'cal'), true)).map(p => p.name), ['Dee', 'Ana', 'Ben']);
});
test('same as last game gives the latest seating order, without hidden players', () => {
  let s = withPlayers('Ana', 'Ben', 'Cal');
  eq(S.lastGamePlayerIds(s), []);
  const [a, b, c] = s.players.map(p => p.id);
  s = S.finishGame(play(S.startGame(s, { version: 'classic', brutal: false, target: 10, playerIds: [c, a, b] }), [10, 0, 0]));
  eq(S.lastGamePlayerIds(s), [c, a, b]);
  eq(S.lastGamePlayerIds(S.setHidden(s, a, true)), [c, b]);
});

// ---- games
test('starting a game is refused when something is wrong', () => {
  const s = withPlayers('Ana', 'Ben'), ids = s.players.map(p => p.id);
  const opts = { version: 'classic', brutal: false, target: 200, playerIds: ids };
  refuses('need-two-players', () => S.startGame(s, { ...opts, playerIds: [ids[0]] }));
  refuses('need-two-players', () => S.startGame(s, { ...opts, playerIds: [ids[0], ids[0]] }));
  refuses('unknown-player', () => S.startGame(s, { ...opts, playerIds: [ids[0], 'nobody'] }));
  refuses('bad-target', () => S.startGame(s, { ...opts, target: 9 }));
  refuses('bad-target', () => S.startGame(s, { ...opts, target: 50.5 }));
  refuses('game-in-progress', () => S.startGame(S.startGame(s, opts), opts));
});
test('a new game keeps the seating order and remembers its settings', () => {
  const s = withPlayers('Ana', 'Ben'), ids = s.players.map(p => p.id).reverse();
  const v = S.startGame(s, { version: 'vengeance', brutal: true, target: 10, playerIds: ids });
  eq([v.current.playerIds, v.current.brutal, v.current.target, v.current.rounds, v.current.finishedAt], [ids, true, 10, [], null]);
  eq([v.settings.lastVersion, v.settings.lastBrutal], ['vengeance', true]);
  const c = S.startGame(S.discardCurrent(v), { version: 'classic', brutal: true, target: 200, playerIds: ids });
  eq([c.current.brutal, c.settings.lastVersion, c.settings.lastBrutal], [false, 'classic', true]);
});
test('discarding a game clears its drafts and keeps finished games', () => {
  const s = S.discardCurrent(typed(start(['Ana', 'Ben']), 0, [5]));
  eq([s.current, s.drafts, s.games], [null, {}, []]);
});
test('a game can only finish once the target is reached', () => {
  const s = play(start(['Ana', 'Ben'], { target: 20 }), [19, 3]);
  refuses('target-not-reached', () => S.finishGame(s));
  const done = S.finishGame(play(s, [1, 0]));
  eq([done.current, done.drafts, done.games.length, done.settings.finishedSinceBackup], [null, {}, 1, 1]);
  ok(!Number.isNaN(Date.parse(done.games[0].finishedAt)));
});
test('deleting a finished game removes only that one', () => {
  const s = S.finishGame(play(start(['Ana', 'Ben'], { target: 10 }), [10, 0]));
  eq(S.deleteGame(s, s.games[0].id).games, []);
  refuses('unknown-game', () => S.deleteGame(s, 'nope'));
});

// ---- entering a round
test('tapped cards score themselves', () => {
  const s = start(['Ana', 'Ben']), a = s.current.playerIds[0];
  eq(visible(ent(S.updateDraft(s, 0, a, cards([13, 9], ['-4'])), 0, 0)), { score: 18, bust: false, flip7: false, cards: { numbers: [13, 9], mods: ['-4'] } });
  eq([ent(S.updateDraft(s, 0, a, seven), 0, 0)].map(e => [e.score, e.flip7]), [[44, true]]);
});
test('removing the last card means no score yet, not zero', () => {
  let s = start(['Ana', 'Ben']); const a = s.current.playerIds[0];
  s = S.updateDraft(S.updateDraft(s, 0, a, cards([13])), 0, a, cards([]));
  eq(visible(ent(s, 0, 0)), { score: null, bust: false, flip7: false, cards: null });
});
test('a typed total replaces the cards', () => {
  let s = start(['Ana', 'Ben']); const a = s.current.playerIds[0];
  s = S.updateDraft(S.updateDraft(s, 0, a, cards([13])), 0, a, { score: 27 });
  eq(visible(ent(s, 0, 0)), { score: 27, bust: false, flip7: false, cards: null });
  refuses('bad-score', () => S.updateDraft(s, 0, a, { score: 2.5 }));
  refuses('bad-score', () => S.updateDraft(s, 0, a, { score: '27' }));
});
test('typing zero is a score, not a bust', () => {
  const s = typed(start(['Ana', 'Ben']), 0, [0]);
  eq([ent(s, 0, 0).score, ent(s, 0, 0).bust], [0, false]);
});
test('bust sets zero and drops the Flip 7', () => {
  let s = start(['Ana', 'Ben']); const a = s.current.playerIds[0];
  s = S.updateDraft(S.updateDraft(s, 0, a, seven), 0, a, { bust: true });
  eq(visible(ent(s, 0, 0)), { score: 0, bust: true, flip7: false, cards: null });
});
test('undoing a bust brings back exactly what was there', () => {
  const s = start(['Ana', 'Ben']), a = s.current.playerIds[0];
  for (const before of [seven, cards([13], ['/2']), { score: 31 }, { score: 40, flip7: true }]) {
    const entered = S.updateDraft(s, 0, a, before);
    const back = S.updateDraft(S.updateDraft(entered, 0, a, { bust: true }), 0, a, { bust: false });
    eq(back.drafts, entered.drafts);
  }
});
test('busting twice in a row still remembers the cards', () => {
  let s = start(['Ana', 'Ben']); const a = s.current.playerIds[0];
  s = S.updateDraft(s, 0, a, cards([13]));
  for (const bust of [true, true, false]) s = S.updateDraft(s, 0, a, { bust });
  eq(ent(s, 0, 0).score, 13);
});
test('marking a Flip 7 clears a bust', () => {
  let s = start(['Ana', 'Ben']); const a = s.current.playerIds[0];
  s = S.updateDraft(S.updateDraft(s, 0, a, { bust: true }), 0, a, { flip7: true });
  eq([ent(s, 0, 0).bust, ent(s, 0, 0).flip7], [false, true]);
});
test('a busted player cannot be given points', () => {
  const s = start(['Ana', 'Ben']), a = s.current.playerIds[0];
  eq(ent(S.updateDraft(S.updateDraft(s, 0, a, { bust: true }), 0, a, { score: 12 }), 0, 0).score, 0);
});
test('brutal: minus cards given after a bust count', () => {
  let s = start(['Ana', 'Ben'], { brutal: true }); const a = s.current.playerIds[0];
  s = S.updateDraft(S.updateDraft(S.updateDraft(s, 0, a, cards([12], ['-8'])), 0, a, { bust: true }), 0, a, cards([], ['-6', '-4']));
  eq([ent(s, 0, 0).score, ent(s, 0, 0).bust], [-10, true]);
  eq(ent(S.updateDraft(s, 0, a, cards([])), 0, 0).score, 0);
});
test('clear empties one player and leaves the rest', () => {
  let s = typed(start(['Ana', 'Ben']), 0, [12, 'bust']);
  const ben = ent(s, 0, 1);
  s = S.clearEntry(s, 0, s.current.playerIds[0]);
  eq([visible(ent(s, 0, 0)), ent(s, 0, 1)], [{ score: null, bust: false, flip7: false, cards: null }, ben]);
});
test('bust the rest fills only the blanks', () => {
  const s = typed(start(['Ana', 'Ben', 'Cal']), 0, [12, 0]);
  const t = S.bustTheRest(s, 0);
  eq([ent(t, 0, 0), ent(t, 0, 1)], [ent(s, 0, 0), ent(s, 0, 1)]);
  eq([ent(t, 0, 2).score, ent(t, 0, 2).bust], [0, true]);
});
test('someone outside the game cannot be scored', () => refuses('unknown-player', () => S.updateDraft(start(['Ana', 'Ben']), 0, 'nobody', { score: 1 })));

// ---- Brutal attack
const attackSetup = () => {
  const s = start(['Ana', 'Ben', 'Cal'], { brutal: true }), [a, b] = s.current.playerIds;
  return { a, b, s: S.updateDraft(S.updateDraft(s, 0, a, seven), 0, b, { score: 8 }) };
};
test('an attack moves the 15 from the attacker to the other player', () => {
  const { s, a, b } = attackSetup();
  const hit = S.setAttack(s, 0, b);
  eq([hit.drafts[0].attackOn, ent(hit, 0, 0).score], [b, 29]);
  eq(ent(S.setAttack(hit, 0, null), 0, 0).score, 44);
  eq(totals(S.saveDraft(S.bustTheRest(hit, 0), 0).current)[a], 29);
  eq(totals(S.saveDraft(S.bustTheRest(hit, 0), 0).current)[b], -7);
});
test('losing the Flip 7 calls the attack off', () => {
  const { s, a, b } = attackSetup(), hit = S.setAttack(s, 0, b);
  eq(S.updateDraft(hit, 0, a, cards([1, 2, 3])).drafts[0].attackOn, null);
  eq(S.clearEntry(hit, 0, a).drafts[0].attackOn, null);
  const busted = S.updateDraft(hit, 0, a, { bust: true });
  eq(busted.drafts[0].attackOn, null);
  eq(ent(S.updateDraft(busted, 0, a, { bust: false }), 0, 0).score, 44);
});
test('attacks are refused where they make no sense', () => {
  const { s, a, b } = attackSetup();
  refuses('attack-self', () => S.setAttack(s, 0, a));
  refuses('attack-needs-flip7', () => S.setAttack(S.clearEntry(s, 0, a), 0, b));
  refuses('unknown-player', () => S.setAttack(s, 0, 'nobody'));
  const v = start(['Ana', 'Ben']);
  refuses('not-brutal', () => S.setAttack(S.updateDraft(v, 0, v.current.playerIds[0], seven), 0, v.current.playerIds[1]));
});

// ---- saving, fixing and undoing rounds
test('opening a draft again leaves it as it was', () => {
  const s = typed(start(['Ana', 'Ben']), 0, [12]);
  eq(S.openDraft(s, 0), s);
  refuses('unknown-round', () => S.openDraft(s, 1));
  refuses('unknown-round', () => S.openDraft(s, -1));
});
test('a round with problems is not saved', () => {
  refuses('round-has-problems', () => S.saveDraft(typed(start(['Ana', 'Ben']), 0, [12]), 0));
  refuses('no-draft', () => S.saveDraft(start(['Ana', 'Ben']), 0));
});
test('saving adds the round and clears its draft', () => {
  const s = play(start(['Ana', 'Ben']), [12, 'bust']), [a, b] = s.current.playerIds;
  eq(s.drafts, {});
  eq(s.current.rounds, [{ entries: { [a]: { score: 12, bust: false, flip7: false, cards: null }, [b]: { score: 0, bust: true, flip7: false, cards: null } }, attackOn: null }]);
});
test('fixing an earlier round leaves the round being entered alone', () => {
  let s = play(start(['Ana', 'Ben']), [1, 2], [3, 4], [5, 6], [7, 8], [9, 10]);
  const [a, b] = s.current.playerIds;
  s = S.updateDraft(S.updateDraft(s, 5, a, seven), 5, b, { bust: true });
  const six = s.drafts[5];
  s = S.updateDraft(S.openDraft(s, 1), 1, a, { score: 33 });
  eq([s.drafts[5], totals(s.current)[a]], [six, 25]);
  s = S.saveDraft(s, 1);
  eq([s.drafts, totals(s.current)[a], s.current.rounds.length], [{ 5: six }, 55, 5]);
});
test('a fix can be dropped', () => {
  let s = play(start(['Ana', 'Ben']), [1, 2]);
  s = S.discardDraft(S.updateDraft(s, 0, s.current.playerIds[0], { score: 33 }), 0);
  eq([s.drafts, totals(s.current)[s.current.playerIds[0]]], [{}, 1]);
});
test('undoing the last round reopens it with everything still there', () => {
  const { s, b } = attackSetup();
  const before = S.bustTheRest(S.setAttack(s, 0, b), 0);
  const undone = S.undoLastRound(S.saveDraft(before, 0));
  eq(undone.current.rounds, []);
  eq(undone.drafts[0].attackOn, b);
  for (const seat of [0, 1, 2]) eq(visible(ent(undone, 0, seat)), visible(ent(before, 0, seat)));
});
test('undo is refused once the next round has an entry, and allowed while it is only open', () => {
  const s = play(start(['Ana', 'Ben']), [1, 2]);
  refuses('next-round-started', () => S.undoLastRound(typed(s, 1, [4])));
  eq(Object.keys(S.undoLastRound(S.openDraft(s, 1)).drafts), ['0']);
  refuses('no-rounds', () => S.undoLastRound(start(['Ana', 'Ben'])));
});
test('undo keeps a fix that was already under way for that round', () => {
  const s = play(start(['Ana', 'Ben']), [1, 2]);
  eq(ent(S.undoLastRound(S.updateDraft(s, 0, s.current.playerIds[0], { score: 33 })), 0, 0).score, 33);
});

test('clearing an entry can be undone, attack included', () => {
  const { s, a, b } = attackSetup(), hit = S.setAttack(s, 0, b), old = hit.drafts[0];
  eq(S.restoreEntry(S.clearEntry(hit, 0, a), 0, a, old.entries[a], old.attackOn).drafts, hit.drafts);
});
test('undoing a clear leaves other players as they are now', () => {
  const s = typed(start(['Ana', 'Ben']), 0, [12]), [a, b] = s.current.playerIds;
  const later = S.updateDraft(S.clearEntry(s, 0, a), 0, b, { score: 5 });
  const back = S.restoreEntry(later, 0, a, s.drafts[0].entries[a], null);
  eq([ent(back, 0, 0).score, ent(back, 0, 1).score], [12, 5]);
});
test('a fix counts as changed only while it differs from the saved round', () => {
  const s = play(start(['Ana', 'Ben']), [1, 2]), a = s.current.playerIds[0];
  eq(S.draftChanged(s, 0), false);
  eq(S.draftChanged(S.openDraft(s, 0), 0), false);
  const changed = S.updateDraft(s, 0, a, { score: 9 });
  eq(S.draftChanged(changed, 0), true);
  eq(S.draftChanged(S.updateDraft(changed, 0, a, { score: 1 }), 0), false);
});
test('taking a card off and putting it back is not a change', () => {
  let s = start(['Ana', 'Ben']); const a = s.current.playerIds[0];
  s = S.saveDraft(S.bustTheRest(S.updateDraft(s, 0, a, cards([13, 9], ['-2', '-4'])), 0), 0);
  eq(S.draftChanged(S.updateDraft(s, 0, a, cards([9, 13], ['-4', '-2'])), 0), false);
});
test('a new round counts as changed once anyone has an entry', () => {
  const s = start(['Ana', 'Ben']);
  eq([S.draftChanged(s, 0), S.draftChanged(S.openDraft(s, 0), 0), S.draftChanged(typed(s, 0, [0]), 0)], [false, false, true]);
});
test('a backup resets the reminder count', () => {
  const s = S.finishGame(play(start(['Ana', 'Ben'], { target: 10 }), [10, 0]));
  eq(S.markBackedUp(s).settings, { ...s.settings, finishedSinceBackup: 0 });
});

// ---- finished games
test('correcting a finished game changes the winner and keeps it finished', () => {
  const s = S.finishGame(play(start(['Ana', 'Ben'], { target: 20 }), [20, 15])), g = s.games[0], [a, b] = g.playerIds;
  const round = { entries: { ...g.rounds[0].entries, [b]: { score: 25, bust: false, flip7: false, cards: null } }, attackOn: null };
  const t = S.replaceRound(s, g.id, 0, round);
  eq([winners(g), winners(t.games[0]), t.games[0].finishedAt], [[a], [b], g.finishedAt]);
  refuses('unknown-round', () => S.replaceRound(s, g.id, 1, round));
  refuses('unknown-game', () => S.replaceRound(s, 'nope', 0, round));
  refuses('round-has-problems', () => S.replaceRound(s, g.id, 0, { ...round, entries: {} }));
});
test('an imported round keeps "not recorded" until someone changes it', () => {
  let s = play(start(['Ana', 'Ben']), [1, 2]); const [a, b] = s.current.playerIds;
  const unknown = { score: 0, bust: null, flip7: null, cards: null };
  s = { ...s, current: { ...s.current, rounds: [{ entries: { [a]: unknown, [b]: unknown }, attackOn: null }] } };
  s = S.updateDraft(S.openDraft(s, 0), 0, a, { score: 7 });
  s = S.saveDraft(s, 0);
  eq(s.current.rounds[0].entries, { [a]: { ...unknown, score: 7 }, [b]: unknown });
});
