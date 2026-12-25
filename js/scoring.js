// Scoring rules. Pure functions: no screen, no storage.
// Card codes: '+2'..'+10' and 'x2' (classic), '-2'..'-10' and '/2' (Vengeance).

const FLIP7_BONUS = 15;
const FLIP7_CARDS = 7;
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const sum = numbers => numbers.reduce((a, b) => a + b, 0);

export const CARD_SETS = {
  classic: { numbers: range(0, 12), mods: ['+2', '+4', '+6', '+8', '+10', 'x2'] },
  vengeance: { numbers: range(0, 13), mods: ['-2', '-4', '-6', '-8', '-10', '/2'] },
};

// keepBonus is false when a Brutal Flip 7 is used against another player.
export function scoreCards(version, { numbers, mods }, { brutal = false, bust = false, keepBonus = true } = {}) {
  const points = sum(mods.filter(m => /^[+-]/.test(m)).map(Number));
  if (bust) return { score: brutal ? points : 0, flip7: false };

  const flip7 = numbers.length >= FLIP7_CARDS;
  const bonus = flip7 && keepBonus ? FLIP7_BONUS : 0;
  if (version === 'vengeance' && numbers.includes(0) && !flip7) return { score: 0, flip7 };

  let score = sum(numbers);
  if (mods.includes('x2')) score *= 2;
  if (mods.includes('/2')) score = Math.floor(score / 2);
  score += points;
  if (!brutal) score = Math.max(0, score);
  return { score: score + bonus, flip7 };
}

export function effectiveScore(round, playerId) {
  const score = round.entries[playerId]?.score ?? null;
  return score !== null && round.attackOn === playerId ? score - FLIP7_BONUS : score;
}

export function totals(game) {
  return Object.fromEntries(game.playerIds.map(id => [id, sum(game.rounds.map(r => effectiveScore(r, id) ?? 0))]));
}

export function standings(game) {
  const total = totals(game);
  return game.playerIds
    .map(playerId => ({
      playerId,
      total: total[playerId],
      place: 1 + game.playerIds.filter(other => total[other] > total[playerId]).length,
    }))
    .sort((a, b) => a.place - b.place);
}

export const winners = game => standings(game).filter(s => s.place === 1).map(s => s.playerId);
export const reachedTarget = game => Object.values(totals(game)).some(t => t >= game.target);
export const firstPlayer = (game, roundIndex) => game.playerIds[roundIndex % game.playerIds.length];

export function checkRound(game, round) {
  const { entries, attackOn } = round;
  const flippers = game.playerIds.filter(id => entries[id]?.flip7 === true);
  const problems = [];
  const add = (code, playerId) => problems.push({ code, playerId });

  for (const id of game.playerIds) {
    const e = entries[id];
    if (!e || e.score === null) { add('missing', id); continue; }
    if (e.bust && e.flip7) add('bust-and-flip7', id);
    if (!game.brutal && e.score < 0) add('negative', id);
    else if (!game.brutal && e.flip7 && !e.bust && e.score < FLIP7_BONUS) add('flip7-too-low', id);
  }
  if (flippers.length > 1) flippers.forEach(id => add('two-flip7', id));
  if (attackOn !== null) {
    if (!flippers.length) add('attack-needs-flip7', attackOn);
    else if (flippers.includes(attackOn)) add('attack-self', attackOn);
  }
  return problems;
}
