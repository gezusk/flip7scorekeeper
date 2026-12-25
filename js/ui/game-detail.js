import { h, btn, minus, nameOf, niceDate, plural, tableOf, versionName } from './dom.js';
import { winners, effectiveScore } from '../scoring.js';
import { deleteGame } from '../state.js';
import { resultText } from './history.js';
import { rankList } from './scoreboard.js';
import { chartPanel } from './chart.js';
import { fixWaiting } from './round.js';

function cell(round, id) {
  const e = round.entries[id];
  const score = effectiveScore(round, id);
  return h('td', {}, h('b', {}, minus(score)),
    e.bust === true && h('small', {}, 'Bust'), e.flip7 === true && h('small', {}, 'Flip 7'), round.attackOn === id && h('small', {}, 'hit −15'));
}

export function gameDetail(app, { id }) {
  const game = app.state.games.find(g => g.id === id);
  if (!game) return { goTo: '/history' };
  const remove = async () => {
    if (!await app.confirm({ title: 'Delete this game?', text: 'It leaves everyone’s stats too. This can’t be undone, unless it’s in a backup.', yes: 'Delete', no: 'Keep it' })) return;
    if (!app.change(s => deleteGame(s, id))) return;
    app.toastNext('Game deleted');
    app.up('/history');
  };
  return { table: tableOf(game), body: [
    h('header', { class: 'top' }, btn('Back', () => app.up('/history'), { 'data-k': 'back' }),
      h('h1', {}, resultText(app, game), h('small', {}, `${versionName(game)}, ${niceDate(game.finishedAt, true)}, to ${game.target}`))),
    h('div', { class: 'fill' },
      rankList(app, game, 'Final scores', () => ({})),
      h('div', { class: 'inset' },
        chartPanel(app, game, winners(game)[0]),
        h('h2', {}, 'Every round'),
        h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': 'Round table' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Round'), game.playerIds.map(p => h('th', { scope: 'col' }, h('span', {}, nameOf(app.state, p)))))),
          h('tbody', {}, game.rounds.map((round, i) => h('tr', {},
            h('th', { scope: 'row' }, h('button', { type: 'button', 'data-k': 'fix' + i, 'aria-label': `Fix round ${i + 1}`, onclick: () => app.navigate(`/history/${id}/round/${i + 1}`) }, String(i + 1), fixWaiting(app, id, i) && h('small', {}, 'not saved'))),
            game.playerIds.map(p => cell(round, p))))))),
        h('p', { class: 'small' }, `${plural(game.rounds.length, 'round')}. Tap a round’s number to correct it.`),
        btn('Delete this game', remove, { class: 'btn wide', 'data-k': 'delete' })))] };
}
