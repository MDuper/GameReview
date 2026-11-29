// Личная оценка передаётся отдельно. Голоса авторов исходных обзоров уже входят в ratings.
export function getRatingDistribution(game, personalScore = null) {
  const distribution = {};
  for (let score = 1; score <= 10; score++) {
    distribution[score] = game.ratings[score] ?? 0;
  }
  if (Number.isInteger(personalScore) && personalScore >= 1 && personalScore <= 10) {
    distribution[personalScore]++;
  }
  return distribution;
}

export function getRatingCount(distribution) {
  return Object.values(distribution).reduce((total, count) => total + count, 0);
}

export function getAverageRating(distribution) {
  const count = getRatingCount(distribution);
  if (count === 0) return null;

  const sum = Object.entries(distribution)
    .reduce((total, [score, votes]) => total + Number(score) * votes, 0);
  return sum / count;
}

export function getRatingCategory(average) {
  if (!Number.isFinite(average)) return null;
  if (average < 5) return 'low';
  if (average < 8) return 'medium';
  return 'high';
}

export function getRatingCountWithUser(game, personalScore) {
  return getRatingCount(getRatingDistribution(game, personalScore));
}

export function getGameRatingSummary(game, personalScore) {
  const distribution = getRatingDistribution(game, personalScore);
  return { average: getAverageRating(distribution), voteCount: getRatingCount(distribution) };
}

const ratingFormat = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatRating(average) {
  return Number.isFinite(average) ? ratingFormat.format(average) : '—';
}
