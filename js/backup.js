// The backup file: writing it, checking it, and bringing one in.
// A file is checked completely before anything uses it.
import { CARD_SETS, checkRound } from './scoring.js';
import { cleanName, nameKey } from './state.js';

const APP = 'flip7-scorebook';
const SCHEMA = 1;

export const writeBackup = state =>
  JSON.stringify({ app: APP, savedAt: new Date().toISOString(), state }, null, 1);

// ---------- checking ----------

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const isId = x => typeof x === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(x);
const isBool = x => typeof x === 'boolean';
const isFlag = x => x === null || isBool(x);
const isDate = x => typeof x === 'string' && /^\d{4}-\d\d-\d\dT/.test(x) && !Number.isNaN(Date.parse(x));
const isVersion = x => Object.hasOwn(CARD_SETS, x);
const allDifferent = list => new Set(list).size === list.length;
const sameMembers = (a, b) => a.length === b.length && a.every(x => b.includes(x));

function isCards(version, cards) {
  if (cards === null) return true;
  if (!isObject(cards) || !Array.isArray(cards.numbers) || !Array.isArray(cards.mods)) return false;
  const { numbers, mods } = cards, set = CARD_SETS[version];
  const thirteens = numbers.filter(n => n === 13).length;
  const others = numbers.filter(n => n !== 13);
  return numbers.every(n => set.numbers.includes(n)) && mods.every(m => set.mods.includes(m))
    && allDifferent(others) && allDifferent(mods) && thirteens <= 2;
}

const isEntry = (game, e) => isObject(e) && (e.score === null || Number.isInteger(e.score))
  && isFlag(e.bust) && isFlag(e.flip7) && isCards(game.version, e.cards);

function isRoundShape(game, r) {
  return isObject(r) && isObject(r.entries) && sameMembers(Object.keys(r.entries), game.playerIds)
    && Object.values(r.entries).every(e => isEntry(game, e))
    && (r.attackOn === null || (game.brutal && game.playerIds.includes(r.attackOn)));
}

function isGame(g, knownIds, finished) {
  return isObject(g) && isId(g.id) && isVersion(g.version) && isBool(g.brutal) && !(g.brutal && g.version !== 'vengeance')
    && Number.isInteger(g.target) && g.target >= 10
    && Array.isArray(g.playerIds) && g.playerIds.length >= 2 && allDifferent(g.playerIds) && g.playerIds.every(id => knownIds.includes(id))
    && isDate(g.startedAt) && (finished ? isDate(g.finishedAt) : g.finishedAt === null)
    && Array.isArray(g.rounds) && (!finished || g.rounds.length > 0)
    && g.rounds.every(r => isRoundShape(g, r) && checkRound(g, r).length === 0);
}

function areDrafts(drafts, game) {
  if (!isObject(drafts)) return false;
  if (!game) return Object.keys(drafts).length === 0;
  return Object.entries(drafts).every(([i, d]) => /^\d+$/.test(i) && Number(i) <= game.rounds.length
    && isRoundShape(game, d) && Object.values(d.entries).every(e => e.beforeBust === null || isEntry(game, e.beforeBust)));
}

function isState(s) {
  if (!Array.isArray(s.players) || !Array.isArray(s.games) || !isObject(s.settings)) return false;
  if (!s.players.every(p => isObject(p) && isId(p.id) && typeof p.name === 'string' && cleanName(p.name) && isBool(p.hidden))) return false;
  const ids = s.players.map(p => p.id);
  return allDifferent(ids) && allDifferent(s.players.map(p => nameKey(p.name)))
    && s.games.every(g => isGame(g, ids, true))
    && (s.current === null || isGame(s.current, ids, false))
    && allDifferent([...s.games, ...(s.current ? [s.current] : [])].map(g => g.id))
    && areDrafts(s.drafts, s.current)
    && isVersion(s.settings.lastVersion) && isBool(s.settings.lastBrutal)
    && Number.isInteger(s.settings.finishedSinceBackup) && s.settings.finishedSinceBackup >= 0;
}

export function readBackup(text) {
  const refuse = reason => ({ ok: false, reason });
  let file;
  try { file = JSON.parse(text); } catch { return refuse(text.includes(`"app": "${APP}"`) ? 'damaged' : 'not-a-backup'); }
  if (!isObject(file) || file.app !== APP) return refuse('not-a-backup');
  const data = file.state;
  if (!isObject(data) || !Number.isInteger(data.schema)) return refuse('damaged');
  if (data.schema > SCHEMA) return refuse('newer-version');
  if (data.schema !== SCHEMA || !isState(data)) return refuse('damaged');
  const dates = data.games.map(g => g.finishedAt).sort((a, b) => Date.parse(a) - Date.parse(b));
  return {
    ok: true,
    data,
    summary: { players: data.players.length, games: data.games.length, from: dates[0] ?? null, to: dates.at(-1) ?? null },
  };
}

// ---------- bringing one in ----------

export const replaceWithBackup = data => data;

function freeName(name, players) {
  const taken = n => players.some(p => nameKey(p.name) === nameKey(n));
  let result = name;
  for (let n = 2; taken(result); n++) result = `${name} (${n})`;
  return result;
}

// Match by ID first, then by name. A player here can only be matched once,
// so two people in the file never become one.
function matchPlayers(state, incoming) {
  const players = [...state.players];
  const ids = new Map(incoming.filter(p => players.some(q => q.id === p.id)).map(p => [p.id, p.id]));
  for (const p of incoming.filter(q => !ids.has(q.id))) {
    const used = [...ids.values()];
    const same = players.find(q => nameKey(q.name) === nameKey(p.name) && !used.includes(q.id));
    if (!same) players.push({ ...p, name: freeName(p.name, players) });
    ids.set(p.id, same?.id ?? p.id);
  }
  return { players, ids };
}

const gameIds = state => [...state.games, state.current].map(g => g?.id);

// Adding only brings in finished games, because this device may have its own game in progress.
export const leavesOutCurrent = (state, data) => data.current !== null && !gameIds(state).includes(data.current.id);

export function addBackup(state, data) {
  const { players, ids } = matchPlayers(state, data.players);
  const present = gameIds(state);
  const fresh = data.games.filter(g => !present.includes(g.id)).map(g => ({
    ...g,
    playerIds: g.playerIds.map(id => ids.get(id)),
    rounds: g.rounds.map(r => ({
      entries: Object.fromEntries(Object.entries(r.entries).map(([id, entry]) => [ids.get(id), entry])),
      attackOn: r.attackOn === null ? null : ids.get(r.attackOn),
    })),
  }));
  return {
    state: { ...state, players, games: [...state.games, ...fresh] },
    added: fresh.length,
    skipped: data.games.length - fresh.length,
  };
}
