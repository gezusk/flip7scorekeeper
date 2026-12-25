import { h, btn, minus, nameOf } from './dom.js';
import { playerStats, headToHead, finishes } from '../stats.js';
import { filterRow } from './history.js';

const ordinal = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
const percent = (part, whole) => `${Math.round(100 * part / whole)}%`;
const RECENT = 21;

export function statsPanel(app, player) {
  const { state } = app;
  const ui = (app.ui.stats ??= { filter: 'all' });
  const s = playerStats(state, player.id, ui.filter);
  const line = (term, value, note) => h('div', {}, h('dt', {}, term), h('dd', {}, value), note && h('small', {}, note));
  // Older games didn't record busts or Flip 7s, so those rounds are left out and the page says so.
  const known = (term, count, of) => (of === 0 ? line(term, h('span', { class: 'none' }, 'No data yet'), 'These games didn’t record it.')
    : line(term, `${count} of ${of}`, `${percent(count, of)} of ${of < s.rounds ? 'the rounds that recorded it. Older games didn’t record it.' : 'rounds'}`));
  const chooser = filterRow(ui.filter, filter => { ui.filter = filter; app.draw(); });
  if (!s.games) {
    const label = { all: 'a game', classic: 'a Flip 7 game', vengeance: 'a Vengeance game', brutal: 'a Brutal game' }[ui.filter];
    return [chooser, h('p', { class: 'hint gap' }, `${player.name} hasn’t finished ${label} yet. Stats show up here after the first one.`)];
  }
  const recent = finishes(state, player.id, ui.filter).slice(0, RECENT);
  return [chooser,
    h('div', { class: 'head' }, h('h2', {}, 'Finishes'), h('span', {}, 'Newest first')),
    h('ol', { class: 'finishes', 'aria-label': 'Finishes, newest first' }, recent.map(({ place }) =>
      h('li', { class: place === 1 ? 'won' : null, 'aria-label': ordinal(place) }, String(place), place === 1 && h('small', {}, 'won')))),
    h('dl', {},
      line('Wins', `${s.wins} of ${s.games}`, `${percent(s.wins, s.games)} of games${s.sharedWins ? `, ${s.sharedWins} of them shared` : ''}`),
      line('Average finish', `${s.avgFinish.toFixed(1)} of ${s.avgGroup.toFixed(1)}`, 'Place, out of the average number of players'),
      line('Average round', minus(s.avgRound.toFixed(1))),
      line('Best round', minus(s.bestRound.score), h('button', { type: 'button', class: 'text', onclick: () => app.navigate(`/history/${s.bestRound.gameId}`) }, 'See that game')),
      line('Rounds scoring zero', `${s.zeroRounds} of ${s.rounds}`),
      known('Busts', s.busts, s.bustKnown),
      known('Flip 7s', s.flip7s, s.flip7Known)),
    h('h2', {}, 'Against others'),
    headToHead(state, player.id, ui.filter).map(v => h('div', { class: 'versus' },
      h('p', {}, h('b', {}, nameOf(state, v.opponentId)), h('span', {}, `Ahead ${v.ahead}, behind ${v.behind}${v.tied ? `, tied ${v.tied}` : ''}`)),
      h('div', { class: 'split', 'aria-hidden': 'true' }, [['a', v.ahead], ['t', v.tied], ['b', v.behind]].map(([c, n]) => n > 0 && h('i', { class: c, style: `flex:${n}` })))))];
}
