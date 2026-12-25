// Start-up, addresses, and everything the screens share.
import { openStore } from './store.js';
import { h, btn, refusalText, tableOf } from './ui/dom.js';
import { home } from './ui/home.js';
import { newGame } from './ui/new-game.js';
import { playerList, playerPage } from './ui/players.js';
import { scoreboard } from './ui/scoreboard.js';
import { enterRound } from './ui/round.js';
import { history as pastGames } from './ui/history.js';
import { gameDetail } from './ui/game-detail.js';
import { backup } from './ui/backup.js';
import { openRules } from './ui/rules.js';
import { setUpInstall } from './ui/install.js';

// Each screen is a function of (app, params). It returns { table, body } to show, or { goTo } to move on.
const routes = [
  ['/', home],
  ['/new', newGame],
  ['/game', scoreboard],
  ['/round/:n', enterRound],
  ['/history', pastGames],
  ['/history/:id', gameDetail],
  ['/history/:id/round/:n', enterRound],
  ['/players', playerList],
  ['/players/:id', playerPage],
  ['/backup', backup],
];

const THEME = { classic: '#0E5A6B', vengeance: '#5B2350', brutal: '#7B2A24' };
const root = document.getElementById('app');
const alerts = document.getElementById('alerts');
const toasts = document.getElementById('toasts');
const store = await openStore();
const scrolled = {}; // how far down each list was, for coming back to it
let paused = false;
let toastTimer;
let toastWaiting = null;

function currentPath() {
  try { return decodeURIComponent(location.hash.slice(1)) || '/'; } catch { return '/'; }
}

function match(path) {
  for (const [pattern, screen] of routes) {
    const names = [];
    const regex = new RegExp(`^${pattern.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; })}$`);
    const found = path.match(regex);
    if (found) return { screen, params: Object.fromEntries(names.map((n, i) => [n, found[i + 1]])) };
  }
  return null;
}

export const app = {
  store,
  ui: {}, // what each screen remembers while it's open
  get state() { return store.get(); },

  // Makes a change. A refused one explains itself and returns false.
  change(fn, explain = refusalText) {
    try {
      fn(store.get());
    } catch (error) {
      app.toast(explain(error.message));
      return false;
    }
    store.update(fn).catch(error => app.toast(explain(error.message)));
    return true;
  },

  navigate(path, { replace = false } = {}) {
    leave();
    const state = { from: replace ? history.state?.from : currentPath() };
    history[replace ? 'replaceState' : 'pushState'](state, '', '#' + path);
    arrive();
  },

  // Goes to a parent screen without piling up history, so the phone's Back button stays sensible.
  up(path) {
    if (history.state?.from === path) history.back();
    else app.navigate(path, { replace: true });
  },

  draw() {
    if (paused) return;
    const focused = document.activeElement;
    const key = focused?.dataset?.k;
    const caret = focused?.matches?.('input[type=text], input[type=search]') ? [focused.selectionStart, focused.selectionEnd] : null;
    const found = match(currentPath());
    const view = found ? found.screen(app, found.params) : { goTo: '/' };
    if (view.goTo) { app.navigate(view.goTo, { replace: true }); return; }
    document.body.dataset.table = view.table ?? 'classic';
    document.querySelector('meta[name=theme-color]').content = THEME[view.table ?? 'classic'];
    root.replaceChildren(...view.body.flat(Infinity).filter(Boolean));
    drawAlert();
    if (key) {
      const again = root.querySelector(`[data-k="${CSS.escape(key)}"]`);
      again?.focus({ preventScroll: true });
      if (caret && again?.setSelectionRange) again.setSelectionRange(...caret);
    }
  },

  // Stops redrawing while something is being dragged.
  pause(value) { paused = value; },

  toast(message, label, onclick) {
    clearToast();
    const box = h('div', { class: 'toast' }, h('span', {}, message),
      label && h('button', { type: 'button', onclick: () => { clearToast(); onclick(); } }, label));
    toasts.append(box);
    toastTimer = setTimeout(clearToast, label ? 7000 : 3500);
  },
  toastNext(...args) { toastWaiting = args; }, // shown once the next screen is up

  // Opens on the game in question, else the one in progress, else the kind played last.
  rules(table) {
    const { current, settings } = app.state;
    openRules(table ?? tableOf(current ?? { version: settings.lastVersion, brutal: settings.lastBrutal }));
  },

  confirm({ title, text, yes, no }) {
    return new Promise(resolve => {
      const done = answer => { dialog.close(); dialog.remove(); resolve(answer); };
      const dialog = h('dialog', { class: 'ask', 'aria-labelledby': 'ask-title', oncancel: () => { dialog.remove(); resolve(false); } },
        h('h2', { id: 'ask-title' }, title), h('p', {}, text),
        h('div', { class: 'row2' }, btn(no, () => done(false)), btn(yes, () => done(true), { class: 'btn strong' })));
      document.body.append(dialog);
      dialog.showModal();
    });
  },
};

function clearToast() {
  clearTimeout(toastTimer);
  toasts.replaceChildren();
}

function drawAlert() {
  const failing = store.saveError();
  if (failing === !!alerts.childElementCount) return;
  alerts.replaceChildren(...(failing ? [h('div', { class: 'unsaved' },
    h('p', {}, h('strong', {}, 'Not saved.'), ' This device wouldn’t store the last change. It’s still on screen, so keep the app open.'),
    btn('Try again', async () => { await store.update(s => s); if (store.saveError()) app.toast('Still can’t save'); }))] : []));
}

let shownPath = null;
function leave() { scrolled[shownPath] = scrollY; }
function arrive(back = false) {
  if (shownPath !== currentPath()) { app.ui.screen = {}; shownPath = currentPath(); }
  clearToast();
  document.querySelectorAll('dialog').forEach(d => d.remove()); // leaving answers no to any open question
  app.draw();
  scrollTo(0, back && /^\/(history|players)$/.test(currentPath()) ? scrolled[currentPath()] ?? 0 : 0);
  if (toastWaiting) { app.toast(...toastWaiting); toastWaiting = null; }
}

history.scrollRestoration = 'manual';
addEventListener('popstate', () => { leave(); arrive(true); });
store.subscribe(app.draw);
arrive();
setUpInstall(app);
