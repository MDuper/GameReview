import { games, genreNames, platformNames, modeNames } from '../data/games.js';
import { demoReviews } from '../data/reviews.js';
import { getRatingCategory } from './ratings.js';
import { loadUserData } from './storage.js';

const fullDate = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
const numberFormat = new Intl.NumberFormat('ru-RU');
const pluralRules = new Intl.PluralRules('ru-RU');
const demoReviewsById = new Map(demoReviews.map((review) => [review.id, review]));
const compareNewestReviews = (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
const reviewSorts = new Map([
  ['newest', compareNewestReviews],
  ['oldest', (a, b) => compareNewestReviews(b, a)],
  ['helpful', (a, b) => b.helpfulCount - a.helpfulCount],
  ['highest', (a, b) => b.rating - a.rating],
  ['lowest', (a, b) => a.rating - b.rating],
]);

export function getGameById(gameId) {
  return games.find(({ id }) => id === gameId) ?? null;
}

export function normalizeGameQuery(query) {
  return query.trim().toLowerCase();
}

export function matchesGameTitle(game, query) {
  return game.title.toLowerCase().includes(query);
}

export function getSearchParam(name, search = globalThis.location?.search ?? '') {
  return new URLSearchParams(search).get(name);
}

export function formatDate(value) {
  if (typeof value !== 'string') return '—';

  const input = value.trim();
  const calendarDate = /^(\d{4}-\d{2}-\d{2})(?:$|T)/.exec(input)?.[1];
  if (!calendarDate) return '—';

  // Date может нормализовать 30 февраля. Сначала проверяем сам календарный день в UTC.
  const day = new Date(calendarDate);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== calendarDate) return '—';

  const date = new Date(input);
  return Number.isFinite(date.getTime()) ? fullDate.format(date) : '—';
}

export function formatNumber(value) {
  return Number.isFinite(value) ? numberFormat.format(value) : '—';
}

export function pluralize(value, one, few, many) {
  const category = pluralRules.select(value);
  if (category === 'one') return one;
  if (category === 'few') return few;
  return many;
}

export function getGenreName(id) {
  return Object.hasOwn(genreNames, id) ? genreNames[id] : id;
}

export function getPlatformName(id) {
  return Object.hasOwn(platformNames, id) ? platformNames[id] : id;
}

export function getModeName(id) {
  return Object.hasOwn(modeNames, id) ? modeNames[id] : id;
}

export function getHelpfulCount(reviewId, userData = loadUserData()) {
  const review = demoReviewsById.get(reviewId);
  if (!review) return 0;
  return review.helpfulCount + Number(userData.helpfulReviews.includes(reviewId));
}

export function filterReviewsByRating(reviews, category) {
  return category === 'all' ? reviews : reviews.filter(({ rating }) => getRatingCategory(rating) === category);
}

export function sortReviews(reviews, sort = 'newest') {
  const compare = reviewSorts.get(sort) ?? compareNewestReviews;
  return [...reviews].sort((a, b) => compare(a, b) || compareNewestReviews(a, b) ||
    a.id.localeCompare(b.id, 'en'));
}

export function getReviews(gameId = null, userData = loadUserData()) {
  const personalScores = new Map(userData.ratings.map(({ gameId, score }) => [gameId, score]));
  const reviews = demoReviews
    .filter((review) => gameId === null || review.gameId === gameId)
    .map((review) => ({
      ...review,
      helpfulCount: getHelpfulCount(review.id, userData),
      isPersonal: false,
    }));

  for (const review of userData.reviews) {
    if ((gameId === null || review.gameId === gameId) && personalScores.has(review.gameId)) {
      reviews.push({
        ...review,
        author: userData.username,
        rating: personalScores.get(review.gameId),
        helpfulCount: 0,
        isPersonal: true,
      });
    }
  }

  return sortReviews(reviews);
}
