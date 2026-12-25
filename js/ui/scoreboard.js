import { h, btn, minus, listNames, nameOf, tableOf } from './dom.js';
import { standings, winners, reachedTarget, firstPlayer, effectiveScore } from '../scoring.js';
import { draftChanged, undoLastRound, finishGame } from '../state.js';

export const signed = n => (n >= 0 ? '+' : '') + minus(n);

function lastRound(round, id) {
  const score = effectiveScore(round, id);
  return `${round.entries[id].bust && score === 0 ? 'Busted' : signed(score)} last round`;
}

export function bestOf(app, game, round) {
  const top = Math.max(...game.playerIds.map(id => effectiveScore(round, id)));
  const names = game.playerIds.filter(id => effectiveScore(round, id) === top).map(id => nameOf(app.state, id));
  return `Best: ${names.length > 2 ? `${names.length} players` : listNames(names)}, ${minus(top)}`;
}

export function rankList(app, game, label, detail) {
  return h('ol', { class: 'ranks', 'aria-label': label }, standings(game).map(s => {
    const extra = detail(s);
    const name = nameOf(app.state, s.playerId);
    return h('li', { class: extra.starts ? 'rank starts' : 'rank', 'data-name': name },
      h('span', { class: 'pl' }, String(s.place)),
      h('div', { class: 'nm' }, name, extra.starts && [h('br'), h('span', { class: 'first' }, extra.starts)], extra.small && h('small', {}, extra.small)),
      h('span', { class: 'tot' }, minus(s.total)));
  }));
}

export function scoreboard(app) {
  const { state } = app;
  const game = state.current;
  if (!game) return { goTo: '/' };
  const n = game.rounds.length;
  const over = reachedTarget(game);
  const winning = winners(game).map(id => nameOf(state, id));
  const nextStarted = draftChanged(state, n);
  const last = game.rounds.at(-1);

  const undo = () => { if (app.change(undoLastRound)) app.navigate(`/round/${n}`); };
  const finish = async () => {
    const loose = Object.keys(state.drafts).map(Number).filter(i => draftChanged(state, i)).map(i => `round ${i + 1}`);
    if (loose.length && !await app.confirm({
      title: 'Finish without those changes?', text: `You have entries that aren’t saved in ${listNames(loose)}. Finishing drops them.`, yes: 'Finish game', no: 'Go back',
    })) return;
    if (!app.change(finishGame)) return;
    app.toastNext('Game saved to History');
    app.navigate(`/history/${game.id}`, { replace: true });
  };

  return { table: tableOf(game), body: [
    h('header', { class: 'top' }, btn('Home', () => app.up('/'), { 'data-k': 'home' }),
      h('h1', {}, over ? `${listNames(winning)} ${winning.length > 1 ? 'win' : 'wins'}` : 'Total scores',
        h('small', {}, `${n ? `After round ${n}` : 'No rounds yet'}, playing to ${game.target}`)),
      btn('Rules', () => app.rules(), { 'data-k': 'rules' })),
    h('div', { class: 'fill' },
      rankList(app, game, 'Total scores', ({ playerId, total }) => ({
        starts: !over && playerId === firstPlayer(game, n) && `Starts round ${n + 1}`,
        small: last && lastRound(last, playerId) + (over ? '' : `, ${game.target - total} to go`),
      })),
      n > 0 && h('div', { class: 'rounds' },
        !nextStarted && btn('Undo last round', undo, { class: 'btn wide', 'data-k': 'undo' }),
        h('h2', {}, 'Fix a round'),
        game.rounds.map((round, i) => h('button', { type: 'button', 'data-k': 'fix' + i, onclick: () => app.navigate(`/round/${i + 1}`) },
          h('span', {}, `Round ${i + 1}${draftChanged(state, i) ? ', changes not saved' : ''}`), h('span', {}, bestOf(app, game, round)))).reverse())),
    h('div', { class: 'bar' }, over
      ? btn('Finish game', finish, { class: 'btn go wide', 'data-k': 'finish' })
      : btn(`${nextStarted ? 'Continue' : 'Enter'} round ${n + 1}`, () => app.navigate(`/round/${n + 1}`), { class: 'btn go wide', 'data-k': 'enter' })),
  ] };
}
