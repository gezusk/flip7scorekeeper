import { h, btn, minus, listNames, nameOf, tableOf } from './dom.js';
import { checkRound, firstPlayer } from '../scoring.js';
import { openDraft, draftChanged, discardDraft, saveDraft, undoLastRound, bustTheRest, updateDraft, replaceRound } from '../state.js';
import { pad, miniCards } from './card-pad.js';

// The round on screen: one in the current game, or one being corrected in a finished game.
// Both offer the same few actions, so the page and the card pad don't need to know which it is.
function currentEditor(app, i) {
  const game = app.state.current;
  if (!game || i > game.rounds.length) return null;
  return {
    game, i,
    fixing: i < game.rounds.length,
    changed: draftChanged(app.state, i),
    draft: openDraft(app.state, i).drafts[i],
    change: fn => app.change(fn),
    drop: () => app.change(s => discardDraft(s, i)),
    save: () => !app.state.drafts[i] || app.change(s => saveDraft(s, i)),
    parent: '/game',
  };
}

// A finished game's round is edited on a copy, using the same functions, then put in place in one go.
function finishedEditor(app, i, id) {
  const game = app.state.games.find(g => g.id === id);
  if (!game?.rounds[i]) return null;
  const key = `${id}/${i}`;
  const copies = (app.ui.fixes ??= {});
  const latest = () => openDraft(copies[key] ?? { ...app.state, current: game, drafts: {} }, i);
  const opened = latest();
  return {
    game, i,
    fixing: true,
    changed: draftChanged(opened, i),
    draft: opened.drafts[i],
    // Works from the latest copy, because an Undo can arrive after later taps.
    change(fn) { copies[key] = fn(latest()); app.draw(); return true; },
    drop() { delete copies[key]; return true; },
    save() { return app.change(s => replaceRound(s, id, i, latest().drafts[i])) && delete copies[key]; },
    parent: `/history/${id}`,
  };
}
export const fixWaiting = (app, id, i) => {
  const copy = app.ui.fixes?.[`${id}/${i}`];
  return !!copy && draftChanged(copy, i);
};

export function enterRound(app, { id, n }) {
  const i = Number(n) - 1;
  if (!Number.isInteger(i) || i < 0) return { goTo: '/' };
  const round = id ? finishedEditor(app, i, id) : currentEditor(app, i);
  if (!round) return { goTo: id ? '/history' : app.state.current ? '/game' : '/' };

  const { game, draft, fixing } = round;
  const name = playerId => nameOf(app.state, playerId);
  const starter = firstPlayer(game, i);
  const seat = i % game.playerIds.length;
  const turns = [...game.playerIds.slice(seat), ...game.playerIds.slice(0, seat)];
  const waiting = turns.filter(p => draft.entries[p].score === null);
  const problems = checkRound(game, draft);

  // What this page remembers while it's open: whose cards are showing, and typing in progress.
  const ui = app.ui.screen;
  if (!('open' in ui)) Object.assign(ui, { open: waiting[0] ?? null, picking: false, typing: {}, kept: {}, fresh: null });

  const show = (playerId, block = 'nearest') => {
    Object.assign(ui, { open: playerId, picking: false });
    app.draw();
    if (playerId) document.getElementById('row-' + playerId)?.scrollIntoView({ block });
  };
  const next = () => {
    const at = turns.indexOf(ui.open);
    const upcoming = [...turns.slice(at + 1), ...turns.slice(0, at)];
    show(upcoming.find(p => waiting.includes(p)) ?? null, 'start');
  };

  const names = waiting.map(name);
  const brief = names.length > 3 ? `${names.length} players` : listNames(names);
  const flips = problems.filter(p => p.code === 'two-flip7').map(p => name(p.playerId));
  const tooLow = problems.find(p => p.code === 'flip7-too-low');
  const warning = flips.length ? `${listNames(flips)} are ${flips.length === 2 ? 'both' : 'all'} marked as Flip 7. Only one player can do that in a round.`
    : tooLow ? `A Flip 7 is worth at least 15. Check ${name(tooLow.playerId)}’s total.`
      : null;

  const bustRest = () => {
    if (!round.change(s => bustTheRest(s, i))) return;
    show(null);
    app.toast(`Marked ${brief} as busted`, 'Undo', () => {
      round.change(s => waiting.reduce((all, p) => updateDraft(all, i, p, { bust: false }), s));
    });
  };
  const save = () => {
    if (waiting.length) { show(waiting[0], 'start'); app.toast(`${name(waiting[0])} needs a score first`); return; }
    if (problems.length) { app.toast(warning ?? 'Something in this round doesn’t add up'); return; }
    if (!round.save()) return;
    if (fixing) app.toastNext(`Round ${n} updated`);
    else app.toastNext(`Round ${n} saved`, 'Undo', () => { if (app.change(undoLastRound)) app.navigate(`/round/${n}`); });
    app.up(round.parent);
  };
  const drop = () => { if (round.drop()) { app.toastNext('Changes dropped'); app.up(round.parent); } };

  const line = playerId => {
    const e = draft.entries[playerId];
    const open = ui.open === playerId;
    const hit = draft.attackOn === playerId;
    const shown = e.score === null ? null : e.score - (hit ? 15 : 0);
    const attacker = hit && turns.find(p => draft.entries[p].flip7 === true);
    return h('section', { class: open ? 'seatrow open' : 'seatrow', id: 'row-' + playerId, 'aria-label': name(playerId) },
      h('button', { type: 'button', class: 'line', 'data-k': 'row' + playerId, 'aria-expanded': String(open), onclick: () => show(open ? null : playerId) },
        h('span', { class: 'who' }, name(playerId), playerId === starter && [h('br'), h('span', { class: 'first' }, 'First')]),
        miniCards(e, ui.fresh === null ? null : ui.fresh.playerId === playerId ? ui.fresh.card : null),
        h('span', { class: shown === null ? 'pts none' : e.bust && shown === 0 ? 'pts word' : 'pts' },
          shown === null ? h('span', { 'aria-label': 'No score yet' }, '–') : e.bust && shown === 0 ? 'Bust' : minus(shown),
          e.flip7 && h('small', {}, 'Flip 7'), e.bust && shown !== 0 && h('small', {}, 'Bust'), hit && h('small', {}, `−15 from ${name(attacker)}`))),
      open && pad(app, round, playerId, ui, next));
  };
  const rows = turns.map(line);
  ui.fresh = null; // a card is only dealt in once

  return { table: tableOf(game), body: [
    h('header', { class: 'top' }, btn('Back', () => app.up(round.parent), { 'data-k': 'back' }),
      h('h1', {}, `Round ${n}`, h('small', {}, fixing ? `Fixing a saved round. ${name(starter)} went first` : `${name(starter)} goes first. ${turns.length - waiting.length} of ${turns.length} scored`)),
      btn('Rules', () => app.rules(tableOf(game)), { 'data-k': 'rules' })),
    h('div', { class: 'fill' }, rows),
    h('div', { class: 'bar' },
      warning && h('div', { class: 'warn' }, warning),
      h('p', {}, waiting.length ? `${brief} still need${names.length > 1 ? '' : 's'} a score` : problems.length ? 'Fix that to save' : fixing && !round.changed ? 'Nothing changed yet' : 'Everyone is scored'),
      h('div', { class: 'row2' },
        waiting.length > 0 && btn(names.length === 1 ? `${names[0]} busted` : `Other ${names.length} busted`, bustRest, { 'data-k': 'rest' }),
        !waiting.length && fixing && round.changed && btn('Drop changes', drop, { 'data-k': 'drop' }),
        btn(fixing ? 'Save changes' : 'Save round', save, { class: 'btn go', 'data-k': 'save', 'aria-disabled': String(problems.length > 0) }))),
  ] };
}
