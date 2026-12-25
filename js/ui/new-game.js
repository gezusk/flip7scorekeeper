import { h, btn, onEnter, nameOf, refusalText } from './dom.js';
import { addPlayer, newId, nameKey, pickerPlayers, lastGamePlayerIds, startGame, discardCurrent } from '../state.js';

// Choices survive leaving the screen, and are cleared once a game starts.
const choicesFor = app => (app.ui.newGame ??= {
  version: app.state.settings.lastVersion, brutal: app.state.settings.lastBrutal, target: 200, picked: [], adding: false, name: '',
});

export function refusalForName(app, name) {
  return code => {
    const other = app.state.players.find(p => nameKey(p.name) === nameKey(name));
    if (code !== 'name-taken' || !other) return refusalText(code);
    return other.hidden ? `${other.name} is hidden. Bring them back from Players.` : `${other.name} is already on the list`;
  };
}

export function newGame(app) {
  const { state } = app;
  const c = choicesFor(app);
  const list = pickerPlayers(state);
  c.picked = c.picked.filter(id => list.some(p => p.id === id));
  const n = c.picked.length;
  const last = lastGamePlayerIds(state);
  const set = change => () => { Object.assign(c, change); app.draw(); };
  const toggle = id => set({ picked: c.picked.includes(id) ? c.picked.filter(x => x !== id) : [...c.picked, id] });

  const add = () => {
    const id = newId();
    if (!app.change(s => addPlayer(s, c.name, id), refusalForName(app, c.name))) return;
    Object.assign(c, { picked: [...c.picked, id], adding: false, name: '' });
    app.draw();
    document.querySelector('[data-k=add]').focus();
  };

  const start = async () => {
    if (n < 2) { app.toast('Pick at least 2 players'); return; }
    if (app.state.current && !await app.confirm({
      title: 'Discard the game in progress?',
      text: `You’re on round ${app.state.current.rounds.length + 1} of another game. Starting this one deletes it, and it won’t be in your history.`,
      yes: 'Discard it and start', no: 'Keep that game',
    })) return;
    const options = { version: c.version, brutal: c.brutal, target: c.target, playerIds: c.picked };
    if (!app.change(s => startGame(discardCurrent(s), options))) return;
    app.ui.newGame = null;
    app.navigate('/game', { replace: true });
    app.navigate('/round/1');
  };

  const versionButton = (version, label) => h('button', { type: 'button', 'data-k': version, 'aria-pressed': String(c.version === version), onclick: set({ version }) }, label);

  return { table: c.version === 'classic' ? 'classic' : c.brutal ? 'brutal' : 'vengeance', body: [
    h('header', { class: 'top' }, btn('Back', () => app.up('/'), { 'data-k': 'back' }), h('h1', {}, 'New game')),
    h('main', {},
      state.current && h('div', { class: 'resume' }, h('p', {}, `Your last game is still going, on round ${state.current.rounds.length + 1}.`), btn('Go back to it', () => app.navigate('/game', { replace: true }))),
      h('div', { class: 'games' }, versionButton('classic', 'Flip 7'), versionButton('vengeance', 'Vengeance')),
      c.version === 'vengeance' && h('button', { type: 'button', class: 'switch', role: 'switch', 'data-k': 'brutal', 'aria-checked': String(c.brutal), onclick: set({ brutal: !c.brutal }) },
        h('span', {}, 'Brutal Mode', h('small', {}, 'Scores can go below zero, and a Flip 7 can take 15 from someone')), h('span', { class: 'knob' })),
      h('div', { class: 'target' }, h('label', { for: 'target' }, 'Play to'), h('input', {
        id: 'target', type: 'text', inputmode: 'numeric', 'data-k': 'target', maxlength: 5, value: c.target,
        onchange: e => {
          const value = Number(e.target.value.trim());
          if (Number.isInteger(value) && value >= 10) c.target = value;
          else app.toast('The target needs to be at least 10');
          e.target.value = c.target;
        },
      })),
      h('div', { class: 'head' }, h('h2', {}, 'Who’s playing?'), h('span', {}, n ? `${n} picked` : '')),
      !list.length && h('p', { class: 'hint' }, 'Add the people you play with. They’ll be here to pick next time.'),
      last.length > 1 && btn(`Same ${last.length} as last game`, set({ picked: last }), { class: 'btn wide', 'data-k': 'same' }),
      h('div', { class: 'people' }, list.map(p => {
        const seat = c.picked.indexOf(p.id);
        return h('button', { type: 'button', 'data-k': 'p' + p.id, 'aria-pressed': String(seat >= 0), 'aria-label': p.name, onclick: toggle(p.id) },
          seat >= 0 && h('span', { class: 'seat' }, String(seat + 1)), h('span', {}, p.name));
      }), !c.adding && h('button', { type: 'button', class: 'dashed', 'data-k': 'add', onclick: () => { set({ adding: true })(); document.getElementById('new-name').focus(); } }, 'Add player')),
      c.adding && h('div', { class: 'add-row' },
        h('input', { id: 'new-name', type: 'text', 'data-k': 'name', placeholder: 'Name', 'aria-label': 'New player’s name', maxlength: 40, autocomplete: 'off', value: c.name, oninput: e => { c.name = e.target.value; }, onkeydown: onEnter(add) }),
        btn('Add', add)),
      n > 1 && [h('div', { class: 'head' }, h('h2', {}, 'Seating order'), h('span', {}, 'Drag, or use the arrows')), seating(app, c)]),
    h('div', { class: 'bar' }, btn(n < 2 ? 'Pick at least 2 players' : `Start with ${n} players`, start, { class: 'btn go wide', 'data-k': 'start', 'aria-disabled': String(n < 2) })),
  ] };
}

function seating(app, c) {
  const move = (i, by) => () => {
    const j = i + by;
    if (j < 0 || j >= c.picked.length) return;
    const next = [...c.picked];
    [next[i], next[j]] = [next[j], next[i]];
    c.picked = next;
    app.draw();
  };
  return h('ol', { class: 'seats', 'aria-label': 'Seating order' }, c.picked.map((id, i) => {
    const name = nameOf(app.state, id);
    return h('li', { 'data-id': id, 'data-name': name },
      h('span', { class: 'grip', 'aria-hidden': 'true', onpointerdown: e => drag(e, app, ids => { c.picked = ids; }) }, '☰'),
      h('span', { class: 'nm' }, name, i === 0 && h('small', {}, 'Goes first in round 1')),
      h('button', { type: 'button', 'data-k': 'up' + id, 'aria-label': `Move ${name} up`, 'aria-disabled': String(i === 0), onclick: move(i, -1) }, '▲'),
      h('button', { type: 'button', 'data-k': 'down' + id, 'aria-label': `Move ${name} down`, 'aria-disabled': String(i === c.picked.length - 1), onclick: move(i, 1) }, '▼'));
  }));
}

function drag(event, app, setOrder) {
  if (event.button) return;
  event.preventDefault();
  const item = event.target.closest('li');
  const list = item.parentNode;
  const pointer = event.pointerId;
  const grabbed = event.clientY - item.getBoundingClientRect().top;
  const edge = 90; // near the top or bottom of the screen, the page scrolls
  let y = event.clientY;
  let frame;
  app.pause(true);
  item.classList.add('held');

  const place = () => {
    item.style.transform = '';
    const want = y - grabbed;
    const middle = want + item.offsetHeight / 2;
    for (let next; (next = item.nextElementSibling) && middle > next.getBoundingClientRect().top;) list.insertBefore(next, item);
    for (let before; (before = item.previousElementSibling) && middle < before.getBoundingClientRect().bottom;) list.insertBefore(before, item.nextElementSibling);
    item.style.transform = `translateY(${want - item.getBoundingClientRect().top}px)`;
  };
  const tick = () => {
    if (y < edge) scrollBy(0, -8);
    else if (y > innerHeight - edge - 70) scrollBy(0, 8);
    place();
    frame = requestAnimationFrame(tick);
  };
  const moved = e => { if (e.pointerId === pointer) { y = e.clientY; place(); } };
  const ended = e => {
    if (e.pointerId !== pointer) return;
    cancelAnimationFrame(frame);
    removeEventListener('pointermove', moved);
    removeEventListener('pointerup', ended);
    removeEventListener('pointercancel', ended);
    app.pause(false);
    setOrder([...list.children].map(li => li.dataset.id));
    app.draw();
  };
  addEventListener('pointermove', moved);
  addEventListener('pointerup', ended);
  addEventListener('pointercancel', ended);
  frame = requestAnimationFrame(tick);
}
