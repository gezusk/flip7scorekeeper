// The rules, in a sheet over whatever page is open, so nothing on that page is disturbed.
import { h, btn } from './dom.js';
import { SECTIONS, topicsFor, searchRules } from '../rules.js';

const GAMES = { classic: ['Flip 7', 'classic', false], vengeance: ['Vengeance', 'vengeance', false], brutal: ['Brutal', 'vengeance', true] };

function entry(t) {
  return h('article', {},
    h('h3', {}, t.title, h('span', {}, [t.copies, t.page && `Rulebook p. ${t.page}`].filter(Boolean).join(', '))),
    t.page === null && h('p', { class: 'own' }, 'Not in the rulebook. This is how the app does it:'),
    t.steps ? h('ol', {}, t.body.map(b => h('li', {}, b))) : t.body.map(b => h('p', {}, b)),
    t.example && h('p', {}, t.example));
}

export function openRules(table) {
  const ui = { game: table, full: false, query: '' };
  const list = h('div', {});
  const sheet = h('dialog', { class: 'sheet', 'aria-label': 'Rules', onclose: () => sheet.remove(), onclick: e => { if (e.target === sheet) sheet.close(); } });

  const fill = () => {
    const [, version, brutal] = GAMES[ui.game];
    if (ui.query.trim()) {
      const found = searchRules(ui.query, version, brutal);
      list.replaceChildren(...(found.length ? found.map(entry)
        : [h('p', { class: 'gap' }, 'No rule matches that. Try a card name, or a word like “tie” or “bust”.')]));
      return;
    }
    const topics = topicsFor(version, brutal);
    list.replaceChildren(...SECTIONS.filter(s => ui.full || s.cards).flatMap(s => {
      const inside = topics.filter(t => t.section === s.id);
      return inside.length ? [h('h2', { class: 'sec' }, s.title), ...inside.map(entry)] : [];
    }));
  };
  const show = key => {
    const [, version] = GAMES[ui.game];
    sheet.replaceChildren(h('div', { class: 'rules' },
      h('header', {}, h('h1', {}, ui.full ? 'Complete rules' : 'Rules'), btn('Close', () => sheet.close())),
      h('div', { class: 'tabs', role: 'group', 'aria-label': 'Which game' }, Object.entries(GAMES).map(([game, [label]]) =>
        btn(label, () => { ui.game = game; show('g-' + game); }, { 'data-k': 'g-' + game, 'aria-pressed': String(game === ui.game) }))),
      h('input', { type: 'search', value: ui.query, placeholder: 'Search, for example “tie”', 'aria-label': 'Search the rules', oninput: e => { ui.query = e.target.value; fill(); } }),
      btn(ui.full ? 'Show just the cards' : 'See the complete rules', () => { ui.full = !ui.full; ui.query = ''; show('full'); }, { class: 'btn full', 'data-k': 'full' }),
      list,
      h('p', { class: 'gap' }, `Written in our own words from ${version === 'classic' ? 'Flip 7 ruleset 3.1' : 'With a Vengeance ruleset 1'}.`)));
    fill();
    sheet.scrollTop = 0;
    if (key) sheet.querySelector(`[data-k="${key}"]`).focus({ preventScroll: true });
  };
  show();
  document.body.append(sheet);
  sheet.showModal();
}
