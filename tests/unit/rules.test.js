import { test } from 'node:test';
import { deepStrictEqual as eq, ok } from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { SECTIONS, topicsFor, searchRules } from '../../js/rules.js';

const shared = ['goal', 'deck', 'setup', 'turn', 'bust', 'active', 'flip-7-bonus', 'scoring', 'round-end', 'next-round', 'game-end', 'ties'];
const cards = {
  classic: ['number-cards', 'zero', 'freeze', 'flip-three', 'second-chance', 'plus-cards', 'times-two'],
  vengeance: ['number-cards', 'zero', 'unlucky-7', 'lucky-13', 'just-one-more', 'swap', 'steal', 'discard', 'flip-four', 'minus-cards', 'divide-two'],
};
const ids = (v, brutal) => topicsFor(v, brutal).map(t => t.id);

test('every card and every part of play has an entry', () => {
  for (const v of ['classic', 'vengeance']) for (const id of [...shared, ...cards[v]]) ok(ids(v, false).includes(id), `${v} ${id}`);
});
test('card counts add up to the decks', () => {
  const count = v => topicsFor(v, false).filter(t => t.copies).reduce((n, t) => n + (t.copies === '1 of each' ? 5 : parseInt(t.copies, 10)), 0);
  eq([count('classic'), count('vengeance')], [94, 108 + 2]); // 1 to 13 already counts the Unlucky 7 and the Lucky 13
});
test('Brutal is the Vengeance rules plus its own', () => {
  const extra = ids('vengeance', true).filter(id => !ids('vengeance', false).includes(id));
  eq(extra, ['brutal-negative', 'brutal-busted', 'brutal-attack', 'brutal-after-bust', 'brutal-zero']);
  eq(ids('vengeance', true).length, ids('vengeance', false).length + 5);
  const page = Object.fromEntries(topicsFor('vengeance', true).map(t => [t.id, t.page]));
  eq([page['brutal-negative'], page['brutal-busted'], page['brutal-attack'], page['brutal-after-bust'], page['brutal-zero']], [7, 7, 7, null, null]);
});
test('ties are marked as the app’s own choice', () => {
  for (const v of ['classic', 'vengeance']) eq(topicsFor(v, false).find(t => t.id === 'ties').page, null);
});
test('every entry is complete and has a section to appear in', () => {
  for (const [v, brutal] of [['classic', false], ['vengeance', false], ['vengeance', true]]) {
    const list = topicsFor(v, brutal);
    eq(new Set(list.map(t => t.id)).size, list.length);
    for (const t of list) ok(t.title && t.body.length && SECTIONS.some(s => s.id === t.section), t.id);
  }
});
test('search puts the right entry first', () => {
  const first = (q, v = 'classic', b = false) => searchRules(q, v, b)[0]?.id;
  eq(['freeze', 'draw three', 'second chance', 'x2', 'tie', 'zero', '+4', 'two decks'].map(q => first(q)),
    ['freeze', 'flip-three', 'second-chance', 'times-two', 'ties', 'zero', 'plus-cards', 'deck']);
  eq(['steal', 'just one more', '-6', 'lucky 13', 'half', 'LUCKY', 'zero', 'discard'].map(q => first(q, 'vengeance')),
    ['steal', 'just-one-more', 'minus-cards', 'lucky-13', 'divide-two', 'lucky-13', 'zero', 'discard']);
  eq(first('negative', 'vengeance', true), 'brutal-negative');
  eq(searchRules('zzz', 'classic', false), []);
});

// The rulebooks are never part of this project. When they sit beside it, check that nothing was copied from them.
const beside = new URL('../../../', import.meta.url);
const books = readdirSync(beside).filter(f => /^\d\d_FLIP.*\.pdf$/i.test(f));
test('no run of 8 words matches a rulebook', { skip: !books.length && 'rulebooks not here' }, () => {
  const words = s => s.toLowerCase().replace(/['’‘`]/g, '').match(/[a-z0-9]+/g) ?? [];
  const runs = w => w.slice(0, Math.max(0, w.length - 7)).map((_, i) => w.slice(i, i + 8).join(' '));
  const printed = new Set(books.flatMap(f => runs(words(execFileSync('pdftotext', ['-enc', 'UTF-8', f, '-'], { cwd: beside, encoding: 'utf8' })))));
  ok(printed.size > 1000);
  for (const t of [...topicsFor('classic', false), ...topicsFor('vengeance', true)]) {
    for (const text of [...t.body, t.example ?? '']) eq(runs(words(text)).filter(r => printed.has(r)), []);
  }
});
