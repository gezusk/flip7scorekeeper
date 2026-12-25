import { h, btn, listNames, nameOf, niceDate, plural, versionName, minus } from './dom.js';
import { standings, winners } from '../scoring.js';

export const FILTERS = [['all', 'All'], ['classic', 'Flip 7'], ['vengeance', 'Vengeance'], ['brutal', 'Brutal']];
export const newestFirst = games => [...games].sort((a, b) => Date.parse(b.finishedAt) - Date.parse(a.finishedAt));
const kind = g => (g.brutal ? 'brutal' : g.version);

export function filterRow(value, choose) {
  return h('div', { class: 'filter', role: 'group', 'aria-label': 'Which games' },
    FILTERS.map(([key, label]) => btn(label, () => choose(key), { 'data-k': 'f-' + key, 'aria-pressed': String(value === key) })));
}

export function resultText(app, game) {
  const names = winners(game).map(id => nameOf(app.state, id));
  return names.length === 1 ? `${names[0]} won` : `${listNames(names)} shared the win`;
}

export function history(app) {
  const { state } = app;
  const ui = (app.ui.history ??= { filter: 'all', player: '' });
  const players = state.players.filter(p => state.games.some(g => g.playerIds.includes(p.id))).sort((a, b) => a.name.localeCompare(b.name));
  // The chosen player can leave the list, when their only game is deleted.
  if (!players.some(p => p.id === ui.player)) ui.player = '';
  const shown = newestFirst(state.games).filter(g => (ui.filter === 'all' || kind(g) === ui.filter) && (!ui.player || g.playerIds.includes(ui.player)));
  const set = change => { Object.assign(ui, change); app.draw(); };
  const header = h('header', { class: 'top' }, btn('Back', () => app.up('/'), { 'data-k': 'back' }), h('h1', {}, 'History'));
  if (!state.games.length) return { body: [header, h('main', {}, h('p', { class: 'hint' }, 'Finished games show up here, with every round. Tap Finish game when someone wins.'))] };
  return { body: [header, h('main', {},
    filterRow(ui.filter, filter => set({ filter })),
    h('div', { class: 'pick' }, h('label', { for: 'who' }, 'Player'),
      h('select', { id: 'who', 'data-k': 'who', onchange: e => set({ player: e.target.value }) },
        h('option', { value: '' }, 'Everyone'), players.map(p => h('option', { value: p.id, selected: ui.player === p.id }, p.name)))),
    shown.length ? h('ol', { class: 'go-rows plain', 'aria-label': 'Finished games' }, shown.map(g => h('li', {},
      h('a', { class: 'go-row', href: `#/history/${g.id}`, onclick: e => { e.preventDefault(); app.navigate(`/history/${g.id}`); } },
        h('b', {}, resultText(app, g), h('small', {}, `${versionName(g)}, ${plural(g.playerIds.length, 'player')}`)),
        h('span', {}, niceDate(g.finishedAt), h('small', {}, minus(standings(g)[0].total)))))))
      : h('p', { class: 'hint' }, 'No games match. Try All, or Everyone.'))] };
}
