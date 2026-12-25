import { h, btn, plural, listNames, nameOf, versionName, tableOf } from './dom.js';
import { installPanel, updateNotice } from './install.js';
import { standings, winners, reachedTarget } from '../scoring.js';

const REMIND_AFTER = 5;

const row = (app, path, title, detail) => h('a', { class: 'go-row', href: '#' + path, onclick: e => { e.preventDefault(); app.navigate(path); } },
  h('b', {}, title), detail && h('span', {}, detail));

function inProgress(app, game) {
  const names = winners(game).map(id => nameOf(app.state, id));
  const top = standings(game)[0].total;
  const over = reachedTarget(game);
  const status = !game.rounds.length ? 'No rounds saved yet'
    : over ? `${listNames(names)} won with ${top}`
      : names.length === game.playerIds.length ? `Everyone is on ${top}`
        : `${listNames(names)} ${names.length === 1 ? 'leads' : 'lead'} with ${top}`;
  return h('section', { class: 'resume', 'data-table': tableOf(game), 'aria-label': 'Game in progress' },
    h('p', {}, h('b', {}, `${versionName(game)}, ${over ? `after round ${game.rounds.length}` : `round ${game.rounds.length + 1}`}`), h('br'), status),
    btn(over ? 'See the result' : 'Continue', () => app.navigate('/game'), { class: 'btn go' }));
}

export function home(app) {
  const { state } = app;
  const isNew = !state.players.length && !state.games.length;
  const unsaved = state.settings.finishedSinceBackup;
  return { table: 'classic', body: [h('main', { class: 'home' },
    h('header', { class: 'brand' }, h('img', { src: 'icons/cards.svg', alt: '', width: 130, height: 80 }),
      h('h1', {}, h('span', {}, 'Flip 7'), h('small', {}, 'Score Keeper'))),
    isNew && h('p', { class: 'lead' }, 'Keep score for Flip 7 and With a Vengeance, with stats for everyone you play with. It all stays on this device.'),
    updateNotice(),
    state.current && inProgress(app, state.current),
    btn('New game', () => app.navigate('/new'), { class: state.current ? 'btn wide tall' : 'btn go wide tall' }),
    unsaved >= REMIND_AFTER && h('section', { class: 'notice', 'aria-label': 'Backup reminder' },
      h('p', {}, `${plural(unsaved, 'game')} finished since your last backup. Clearing this browser’s data would erase them.`),
      btn('Back up now', () => app.navigate('/backup'))),
    h('nav', { class: 'go-rows', 'aria-label': 'Main' },
      row(app, '/history', 'History', state.games.length ? plural(state.games.length, 'game') : null),
      row(app, '/players', 'Players', state.players.length ? String(state.players.length) : null),
      h('button', { type: 'button', class: 'go-row', onclick: () => app.rules() }, h('b', {}, 'Rules')),
      row(app, '/backup', 'Backup', null)),
    installPanel(app),
    h('p', { class: 'small' }, 'An unofficial scorekeeper, not connected with the makers of Flip 7.'))] };
}
