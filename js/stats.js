// Player stats, worked out from finished games only.
import { effectiveScore, standings } from './scoring.js';

const FILTERS = {
  all: () => true,
  classic: g => g.version === 'classic',
  vengeance: g => g.version === 'vengeance' && !g.brutal,
  brutal: g => g.brutal,
};
const mean = values => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

// Oldest first, so the first of two equal best rounds is the earlier one.
const gamesOf = (state, playerId, filter) => state.games
  .filter(g => g.playerIds.includes(playerId) && FILTERS[filter](g))
  .sort((a, b) => Date.parse(a.finishedAt) - Date.parse(b.finishedAt));

const placeIn = (table, playerId) => table.find(s => s.playerId === playerId).place;

export function playerStats(state, playerId, filter) {
  const games = gamesOf(state, playerId, filter);
  const tables = games.map(standings);
  const won = tables.filter(t => placeIn(t, playerId) === 1);
  const rounds = games.flatMap(g => g.rounds.map(r => ({ gameId: g.id, score: effectiveScore(r, playerId), entry: r.entries[playerId] })));
  const count = test => rounds.filter(test).length;
  const best = rounds.reduce((top, r) => (top && top.score >= r.score ? top : r), null);
  return {
    games: games.length,
    wins: won.length,
    sharedWins: won.filter(t => t.filter(s => s.place === 1).length > 1).length,
    winRate: games.length ? won.length / games.length : null,
    avgFinish: mean(tables.map(t => placeIn(t, playerId))),
    avgGroup: mean(games.map(g => g.playerIds.length)),
    avgRound: mean(rounds.map(r => r.score)),
    bestRound: best && { score: best.score, gameId: best.gameId },
    zeroRounds: count(r => r.score === 0),
    rounds: rounds.length,
    // null means "not recorded", so those rounds are left out of both numbers.
    busts: count(r => r.entry.bust === true),
    bustKnown: count(r => r.entry.bust !== null),
    flip7s: count(r => r.entry.flip7 === true),
    flip7Known: count(r => r.entry.flip7 !== null),
  };
}

export function headToHead(state, playerId, filter) {
  const rows = new Map();
  for (const table of gamesOf(state, playerId, filter).map(standings)) {
    const mine = placeIn(table, playerId);
    for (const { playerId: opponentId, place } of table) {
      if (opponentId === playerId) continue;
      const row = rows.get(opponentId) ?? { opponentId, games: 0, ahead: 0, behind: 0, tied: 0 };
      row.games += 1;
      row[mine < place ? 'ahead' : mine > place ? 'behind' : 'tied'] += 1;
      rows.set(opponentId, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.games - a.games);
}

export const finishes = (state, playerId, filter) =>
  gamesOf(state, playerId, filter).map(g => ({ gameId: g.id, place: placeIn(standings(g), playerId) })).reverse();
