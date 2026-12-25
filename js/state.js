// Every change to players, games and half-entered rounds.
// Each function returns a new state and never alters the one it was given.
// A refused change throws Error(code); the screens turn the code into words.
import { scoreCards, checkRound, reachedTarget } from './scoring.js';

const fail = code => { throw new Error(code); };
const now = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();

export const emptyState = () => ({
  schema: 1,
  players: [],
  games: [],
  current: null,
  drafts: {},
  settings: { lastVersion: 'vengeance', lastBrutal: false, finishedSinceBackup: 0 },
});

// ---------- players ----------

export const cleanName = name => name.normalize('NFC').trim().replace(/\s+/g, ' ');
export const nameKey = name => cleanName(name).toLowerCase();

function usableName(state, name, ownId = null) {
  const clean = cleanName(name);
  if (!clean) fail('name-empty');
  if (state.players.some(p => p.id !== ownId && nameKey(p.name) === nameKey(clean))) fail('name-taken');
  return clean;
}

function changePlayer(state, id, change) {
  if (!state.players.some(p => p.id === id)) fail('unknown-player');
  return { ...state, players: state.players.map(p => (p.id === id ? { ...p, ...change } : p)) };
}

// Pass an ID to use the player straight away: a change can be repeated on newer data, and must give the same ID.
export const addPlayer = (state, name, id = newId()) =>
  ({ ...state, players: [...state.players, { id, name: usableName(state, name), hidden: false }] });

export const renamePlayer = (state, id, name) => changePlayer(state, id, { name: usableName(state, name, id) });
export const setHidden = (state, id, hidden) => changePlayer(state, id, { hidden });

export function deletePlayer(state, id) {
  if (!state.players.some(p => p.id === id)) fail('unknown-player');
  if ([...state.games, state.current].some(g => g?.playerIds.includes(id))) fail('has-games');
  return { ...state, players: state.players.filter(p => p.id !== id) };
}

export function pickerPlayers(state) {
  const played = id => state.games.filter(g => g.playerIds.includes(id)).length;
  return state.players
    .filter(p => !p.hidden)
    .sort((a, b) => played(b.id) - played(a.id) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

export function lastGamePlayerIds(state) {
  if (!state.games.length) return [];
  const last = state.games.reduce((a, b) => (Date.parse(b.finishedAt) >= Date.parse(a.finishedAt) ? b : a));
  return last.playerIds.filter(id => state.players.some(p => p.id === id && !p.hidden));
}

// ---------- games ----------

const needGame = state => state.current ?? fail('no-game');

export function startGame(state, { version, brutal, target, playerIds }) {
  if (state.current) fail('game-in-progress');
  if (new Set(playerIds).size !== playerIds.length || playerIds.length < 2) fail('need-two-players');
  if (!playerIds.every(id => state.players.some(p => p.id === id))) fail('unknown-player');
  if (!Number.isInteger(target) || target < 10) fail('bad-target');
  const vengeance = version === 'vengeance';
  return {
    ...state,
    current: {
      id: newId(), version, brutal: vengeance && brutal, target, playerIds: [...playerIds],
      startedAt: now(), finishedAt: null, rounds: [],
    },
    drafts: {},
    settings: { ...state.settings, lastVersion: version, lastBrutal: vengeance ? brutal : state.settings.lastBrutal },
  };
}

export const discardCurrent = state => ({ ...state, current: null, drafts: {} });

export function finishGame(state) {
  const game = needGame(state);
  if (!reachedTarget(game)) fail('target-not-reached');
  return {
    ...state,
    games: [...state.games, { ...game, finishedAt: now() }],
    current: null,
    drafts: {},
    settings: { ...state.settings, finishedSinceBackup: state.settings.finishedSinceBackup + 1 },
  };
}

export const markBackedUp = state => ({ ...state, settings: { ...state.settings, finishedSinceBackup: 0 } });

export function deleteGame(state, gameId) {
  if (!state.games.some(g => g.id === gameId)) fail('unknown-game');
  return { ...state, games: state.games.filter(g => g.id !== gameId) };
}

// ---------- entering a round ----------

const blankEntry = () => ({ score: null, bust: false, flip7: false, cards: null, beforeBust: null });
const plainEntry = ({ score, bust, flip7, cards }) => ({ score, bust, flip7, cards });
const plainRound = ({ entries, attackOn }) =>
  ({ entries: Object.fromEntries(Object.entries(entries).map(([id, e]) => [id, plainEntry(e)])), attackOn });
const toDraft = ({ entries, attackOn }) =>
  ({ entries: Object.fromEntries(Object.entries(entries).map(([id, e]) => [id, { ...plainEntry(e), beforeBust: null }])), attackOn });

const hasCards = cards => !!cards && cards.numbers.length + cards.mods.length > 0;
const isEntered = e => e.score !== null || e.bust === true || e.flip7 === true;

const makeBust = e => (e.bust === true ? e
  : { score: 0, bust: true, flip7: false, cards: null, beforeBust: plainEntry(e) });
const undoBust = e => (e.bust === true ? { ...blankEntry(), ...e.beforeBust, beforeBust: null } : { ...e, bust: false });

function applyPatch(entry, patch) {
  let e = entry;
  if (patch.bust === true) e = makeBust(e);
  else if (patch.bust === false || (patch.flip7 === true && e.bust === true)) e = undoBust(e);

  if (hasCards(patch.cards)) return { ...e, cards: patch.cards }; // the score is worked out in settle()
  if ('cards' in patch) e = { ...e, score: e.bust ? 0 : null, flip7: false, cards: null };
  if ('score' in patch) {
    if (patch.score !== null && !Number.isInteger(patch.score)) fail('bad-score');
    // A bust can only score zero, or less than zero in Brutal.
    e = { ...e, score: e.bust ? Math.min(patch.score ?? 0, 0) : patch.score, cards: null };
  }
  if ('flip7' in patch && patch.flip7 !== e.flip7) e = { ...e, flip7: patch.flip7, cards: null };
  return e;
}

// Keeps a draft consistent after any change: an attack needs a Flip 7 behind it,
// and hands with cards are scored from those cards.
function settle(game, draft) {
  const score = (e, keepBonus) =>
    scoreCards(game.version, e.cards, { brutal: game.brutal, bust: e.bust === true, keepBonus });
  const entries = Object.entries(draft.entries)
    .map(([id, e]) => [id, e.cards ? { ...e, bust: e.bust === true, flip7: score(e, true).flip7 } : e]);
  const attackOn = entries.some(([, e]) => e.flip7 === true) ? draft.attackOn : null;
  return {
    entries: Object.fromEntries(entries.map(([id, e]) => [id, e.cards ? { ...e, score: score(e, attackOn === null).score } : e])),
    attackOn,
  };
}

export function openDraft(state, i) {
  const game = needGame(state);
  if (state.drafts[i]) return state;
  if (!Number.isInteger(i) || i < 0 || i > game.rounds.length) fail('unknown-round');
  const draft = game.rounds[i]
    ? toDraft(game.rounds[i])
    : { entries: Object.fromEntries(game.playerIds.map(id => [id, blankEntry()])), attackOn: null };
  return { ...state, drafts: { ...state.drafts, [i]: draft } };
}

function changeDraft(state, i, change) {
  const opened = openDraft(state, i);
  return { ...opened, drafts: { ...opened.drafts, [i]: settle(opened.current, change(opened.drafts[i])) } };
}

function changeEntry(state, i, playerId, change) {
  if (!needGame(state).playerIds.includes(playerId)) fail('unknown-player');
  return changeDraft(state, i, d => ({ ...d, entries: { ...d.entries, [playerId]: change(d.entries[playerId]) } }));
}

// patch: any of { cards } (tapped), { score } (typed), { bust }, { flip7 }
export const updateDraft = (state, i, playerId, patch) => changeEntry(state, i, playerId, e => applyPatch(e, patch));
export const clearEntry = (state, i, playerId) => changeEntry(state, i, playerId, blankEntry);

export const bustTheRest = (state, i) => changeDraft(state, i, d => ({
  ...d,
  entries: Object.fromEntries(Object.entries(d.entries).map(([id, e]) => [id, e.score === null ? makeBust(e) : e])),
}));

export function setAttack(state, i, playerId) {
  const game = needGame(state);
  if (playerId !== null) {
    if (!game.brutal) fail('not-brutal');
    if (!game.playerIds.includes(playerId)) fail('unknown-player');
    const { entries } = openDraft(state, i).drafts[i];
    if (entries[playerId].flip7 === true) fail('attack-self');
    if (!Object.values(entries).some(e => e.flip7 === true)) fail('attack-needs-flip7');
  }
  return changeDraft(state, i, d => ({ ...d, attackOn: playerId }));
}

// Puts back an entry that was just cleared, with the attack that went with it.
export const restoreEntry = (state, i, playerId, entry, attackOn) =>
  changeDraft(state, i, d => ({ entries: { ...d.entries, [playerId]: entry }, attackOn: d.attackOn ?? attackOn }));

const comparable = round => JSON.stringify([round.attackOn, Object.entries(round.entries).sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([id, e]) => [id, e.score, e.bust, e.flip7, e.cards && [[...e.cards.numbers].sort((a, b) => a - b), [...e.cards.mods].sort()]])]);

// True when leaving this round's draft behind would lose something.
export function draftChanged(state, i) {
  const draft = state.drafts[i], saved = needGame(state).rounds[i];
  if (!draft) return false;
  return saved ? comparable(draft) !== comparable(saved) : Object.values(draft.entries).some(isEntered);
}

function withoutDraft(drafts, i) {
  const { [i]: _, ...rest } = drafts;
  return rest;
}

export const discardDraft = (state, i) => ({ ...state, drafts: withoutDraft(state.drafts, i) });

export function saveDraft(state, i) {
  const game = needGame(state);
  const draft = state.drafts[i] ?? fail('no-draft');
  if (checkRound(game, draft).length) fail('round-has-problems');
  return {
    ...state,
    current: { ...game, rounds: Object.assign([...game.rounds], { [i]: plainRound(draft) }) },
    drafts: withoutDraft(state.drafts, i),
  };
}

export function undoLastRound(state) {
  const game = needGame(state);
  const next = game.rounds.length;
  if (!next) fail('no-rounds');
  if (draftChanged(state, next)) fail('next-round-started');
  const reopened = openDraft(state, next - 1);
  return {
    ...reopened,
    current: { ...game, rounds: game.rounds.slice(0, -1) },
    drafts: withoutDraft(reopened.drafts, next),
  };
}

// ---------- finished games ----------

export function replaceRound(state, gameId, roundIndex, round) {
  const game = state.games.find(g => g.id === gameId) ?? fail('unknown-game');
  if (!game.rounds[roundIndex]) fail('unknown-round');
  if (checkRound(game, round).length) fail('round-has-problems');
  const rounds = game.rounds.map((r, i) => (i === roundIndex ? plainRound(round) : r));
  return { ...state, games: state.games.map(g => (g === game ? { ...game, rounds } : g)) };
}
