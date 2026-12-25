// The buttons for one player's cards, and the row of small cards beside their name.
import { h, btn, minus, nameOf } from './dom.js';
import { CARD_SETS } from '../scoring.js';
import { updateDraft, clearEntry, restoreEntry, setAttack } from '../state.js';

const MODS = { classic: ['x2', '+2', '+4', '+6', '+8', '+10'], vengeance: ['/2', '-2', '-4', '-6', '-8', '-10'] };
const FULL = 7;
const cardName = c => String(c).replace('-', '−').replace('x', '×').replace('/', '÷');
const ink = n => (n < 3 ? '#2559BD' : n < 6 ? '#0B716C' : n < 9 ? '#44701A' : n < 12 ? '#A84C08' : '#BA2147');

export function miniCards({ cards }, fresh) {
  const { numbers = [], mods = [] } = cards ?? {};
  let isNew = fresh !== null;
  return h('span', { class: 'hand', 'aria-hidden': 'true' }, [...[...numbers].sort((a, b) => b - a), ...mods].map(c => {
    const mod = typeof c === 'string';
    const dealt = isNew && c === fresh;
    if (dealt) isNew = false;
    return h('span', { class: `mini${mod ? ' mod' : ''}${dealt ? ' new' : ''}`, style: mod ? null : `--c:${ink(c)}` }, cardName(c));
  }));
}

export function pad(app, round, playerId, ui, next) {
  const { game, i, draft } = round;
  const e = draft.entries[playerId];
  const name = nameOf(app.state, playerId);
  const numbers = e.cards?.numbers ?? [];
  const mods = e.cards?.mods ?? [];
  const full = numbers.length >= FULL;
  const typing = !e.bust && (ui.typing[playerId] ?? (e.score !== null && !e.cards));
  const patch = change => round.change(s => updateDraft(s, i, playerId, change));

  const setCards = (nextNumbers, nextMods, added) => {
    ui.fresh = added === undefined ? null : { playerId, card: added };
    patch({ cards: { numbers: nextNumbers, mods: nextMods } });
  };
  const toggleNumber = n => () => (numbers.includes(n)
    ? setCards(numbers.filter(x => x !== n), mods) // taking off 13 takes the Lucky 13 with it
    : setCards([...numbers, n], mods, n));
  const twoThirteens = numbers.filter(x => x === 13).length === 2;
  const toggleLucky = () => (twoThirteens ? setCards([...numbers.filter(x => x !== 13), 13], mods) : setCards([...numbers, 13], mods, 13));
  const toggleMod = m => () => (mods.includes(m) ? setCards(numbers, mods.filter(x => x !== m)) : setCards(numbers, [...mods, m], m));

  const numberKey = (n, props) => h('button', { type: 'button', class: 'key', style: `--c:${ink(n)}`, ...props }, String(n), props.label && h('small', {}, props.label));
  const modKeys = list => h('div', { class: 'keys six' }, list.map(m =>
    h('button', { type: 'button', class: 'key mod', 'data-k': 'm' + m, 'aria-pressed': String(mods.includes(m)), onclick: toggleMod(m) }, cardName(m))));

  const cardKeys = () => [
    h('div', { class: 'keys' },
      CARD_SETS[game.version].numbers.map(n => numberKey(n, { 'data-k': 'n' + n, 'aria-pressed': String(numbers.includes(n)), disabled: full && !numbers.includes(n), onclick: toggleNumber(n) })),
      game.version === 'vengeance' && numbers.includes(13)
        && numberKey(13, { 'data-k': 'lucky', 'aria-label': 'Lucky 13', label: 'LUCKY', 'aria-pressed': String(twoThirteens), disabled: full && !twoThirteens, onclick: toggleLucky })),
    h('hr'), modKeys(MODS[game.version]),
    game.version === 'vengeance' && numbers.includes(0) && !full && h('p', { class: 'note' }, 'Holding the Zero scores 0 unless they Flip 7.'),
  ];

  const bustedKeys = () => (game.brutal
    ? [h('p', { class: 'note' }, 'Busted. Tap any minus cards given to them afterwards.'), h('hr'), modKeys(MODS.vengeance.filter(m => m !== '/2'))]
    : h('p', { class: 'note' }, `${name} busted and scores 0. Tap Busted again to bring their cards back.`));

  const typedKeys = () => {
    const typed = ui.typed?.[playerId] ?? (e.cards || e.score === null ? '' : String(e.score));
    const press = d => () => {
      let t = typed;
      if (d === 'del') t = t.slice(0, -1);
      else if (d === '±') t = t.startsWith('-') ? t.slice(1) : '-' + t;
      else if (t.replace('-', '').length < 3) t = t.replace(/^(-?)0$/, '$1') + d;
      ui.typed = { ...ui.typed, [playerId]: t };
      ui.typing[playerId] = true; // stay here even when the total is deleted back to nothing
      if (e.cards) ui.kept[playerId] = e.cards;
      patch({ score: /\d/.test(t) ? Number(t) || 0 : null });
    };
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', game.brutal ? '±' : null, '0', 'del'];
    return [
      h('div', { class: 'total', 'aria-live': 'polite' }, typed ? minus(typed) : '–'),
      h('div', { class: 'pad3' }, keys.map(d => (d
        ? h('button', { type: 'button', class: 'key', 'data-k': 'd' + d, 'aria-label': { del: 'Delete', '±': 'Plus or minus' }[d] ?? d, onclick: press(d) }, d === 'del' ? '⌫' : d)
        : h('span')))),
      !e.cards && h('button', { type: 'button', class: 'switch', role: 'switch', 'data-k': 'f7', 'aria-checked': String(e.flip7 === true), onclick: () => patch({ flip7: !e.flip7 }) },
        h('span', {}, 'This was a Flip 7', h('small', {}, draft.attackOn ? 'Type the total without the 15' : 'The total already includes the 15')), h('span', { class: 'knob' })),
    ];
  };

  const flipBox = () => {
    const attack = target => () => { ui.picking = false; round.change(s => setAttack(s, i, target)); };
    const others = game.playerIds.filter(p => p !== playerId && draft.entries[p].flip7 !== true);
    return h('div', { class: 'flip' }, h('strong', {}, 'Flip 7!'),
      !game.brutal ? h('span', {}, typing ? 'Make sure the total includes the 15.' : '15 points added.') : [
        h('div', { class: 'row2' },
          btn('Take 15', attack(null), { 'data-k': 'keep', 'aria-pressed': String(!draft.attackOn && !ui.picking) }),
          btn(draft.attackOn ? `15 from ${nameOf(app.state, draft.attackOn)}` : 'Take 15 from…', () => { ui.picking = true; app.draw(); }, { 'data-k': 'attack', 'aria-pressed': String(!!draft.attackOn || ui.picking) })),
        ui.picking && h('div', { class: 'people' }, others.map(p => h('button', { type: 'button', 'data-k': 'hit' + p, onclick: attack(p) }, h('span', {}, nameOf(app.state, p)))))]);
  };

  const switchMode = () => {
    ui.typing[playerId] = !typing;
    ui.typed = { ...ui.typed, [playerId]: undefined };
    const kept = ui.kept[playerId];
    if (e.bust) patch({ bust: false });
    else if (typing && kept && !e.cards) { delete ui.kept[playerId]; patch({ cards: kept }); }
    else app.draw();
  };
  const clear = () => {
    const attack = draft.attackOn;
    if (e.score === null && !e.flip7) return;
    ui.typed = { ...ui.typed, [playerId]: undefined };
    delete ui.kept[playerId];
    if (round.change(s => clearEntry(s, i, playerId))) app.toast(`Cleared ${name}’s cards`, 'Undo', () => round.change(s => restoreEntry(s, i, playerId, e, attack)));
  };

  return h('div', { class: 'pad' },
    e.bust ? bustedKeys() : typing ? typedKeys() : cardKeys(),
    e.flip7 && flipBox(),
    h('hr'),
    h('div', { class: 'acts' },
      btn(e.bust ? 'Busted' : 'Bust', () => patch({ bust: !e.bust }), { 'data-k': 'bust', 'aria-pressed': String(e.bust === true) }),
      btn(typing ? 'Use cards' : 'Type total', switchMode, { 'data-k': 'mode' }),
      btn('Clear', clear, { 'data-k': 'clear' }),
      btn('Next', next, { class: 'btn go', 'data-k': 'next' })));
}
