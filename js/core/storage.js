import { games } from '../data/games.js';
import { demoReviews } from '../data/reviews.js';

export const STORAGE_KEY = 'gamereview:user:v1';

const gameIds = new Set(games.map(({ id }) => id));
const demoReviewIds = new Set(demoReviews.map(({ id }) => id));

export class UserStorageError extends Error {
  constructor(code, message, cause) {
    super(message, { cause });
    this.name = 'UserStorageError';
    this.code = code;
  }
}

export function createInitialUserData() {
  return {
    username: 'Gamer',
    favorites: [],
    ratings: [],
    reviews: [],
    helpfulReviews: [],
    preferences: { catalogView: 'grid' },
  };
}

function validText(value, min, max) {
  if (typeof value !== 'string') return false;
  const length = [...value.trim()].length;
  return length >= min && length <= max;
}

function validScore(score) {
  return Number.isInteger(score) && score >= 1 && score <= 10;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value)) {
    return false;
  }

  const date = new Date(value);
  return Number.isFinite(date.getTime()) &&
    date.toISOString() === (value.length === 20 ? value.replace('Z', '.000Z') : value);
}

function validView(view) {
  return view === 'grid' || view === 'list';
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function uniqueByGame(entries, isValid, selectFields) {
  const result = new Map();
  for (const item of asArray(entries)) {
    if (gameIds.has(item?.gameId) && isValid(item)) {
      result.set(item.gameId, selectFields(item));
    }
  }
  return [...result.values()];
}

function normalizeUserData(data) {
  const defaults = createInitialUserData();
  const ratings = uniqueByGame(data?.ratings,
    ({ score, updatedAt }) => validScore(score) && validDate(updatedAt),
    ({ gameId, score, updatedAt }) => ({ gameId, score, updatedAt }));
  const ratedGameIds = new Set(ratings.map(({ gameId }) => gameId));
  const reviewIds = new Set();
  const reviews = uniqueByGame(data?.reviews,
    ({ id, gameId, title, text, createdAt, updatedAt }) => ratedGameIds.has(gameId) &&
      typeof id === 'string' && /^user-review-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) &&
      validText(title, 5, 100) && validText(text, 30, 2000) &&
      validDate(createdAt) && (updatedAt === null || validDate(updatedAt)),
    ({ id, gameId, title, text, createdAt, updatedAt }) => ({
      id, gameId, title: title.trim(), text: text.trim(), createdAt, updatedAt,
    })).filter(({ id }) => {
    if (reviewIds.has(id)) return false;
    reviewIds.add(id);
    return true;
  });

  return {
    username: validText(data?.username, 2, 30) ? data.username.trim() : defaults.username,
    favorites: uniqueByGame(data?.favorites,
      ({ addedAt }) => validDate(addedAt),
      ({ gameId, addedAt }) => ({ gameId, addedAt })),
    ratings,
    reviews,
    helpfulReviews: [...new Set(asArray(data?.helpfulReviews).filter((id) => demoReviewIds.has(id)))],
    preferences: {
      catalogView: validView(data?.preferences?.catalogView) ? data.preferences.catalogView : defaults.preferences.catalogView,
    },
  };
}

function readUserData() {
  let savedData;
  try {
    savedData = globalThis.localStorage.getItem(STORAGE_KEY);
  } catch (cause) {
    throw new UserStorageError('read-failed', 'Не удалось прочитать пользовательские данные.', cause);
  }

  if (savedData === null) return createInitialUserData();

  try {
    return normalizeUserData(JSON.parse(savedData));
  } catch (error) {
    if (error instanceof SyntaxError) return createInitialUserData();
    throw error;
  }
}

export function loadUserData() {
  try {
    return readUserData();
  } catch (error) {
    if (error.code === 'read-failed') return createInitialUserData();
    throw error;
  }
}

function saveUserData(data) {
  const clean = normalizeUserData(data);
  const fields = ['favorites', 'ratings', 'reviews', 'helpfulReviews'];
  if (!validText(data?.username, 2, 30) || !validView(data?.preferences?.catalogView) ||
      !fields.every((key) => Array.isArray(data[key]) && data[key].length === clean[key].length)) {
    throw new UserStorageError('invalid-data', 'Некорректная структура пользовательских данных.');
  }

  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch (cause) {
    throw new UserStorageError('save-failed', 'Не удалось сохранить пользовательские данные.', cause);
  }
  return clean;
}

function requireGame(gameId) {
  if (!gameIds.has(gameId)) {
    throw new UserStorageError('invalid-game', 'Игра не найдена в каталоге.');
  }
}

function requireDemoReview(reviewId) {
  if (!demoReviewIds.has(reviewId)) {
    throw new UserStorageError('invalid-review', 'Демонстрационный обзор не найден.');
  }
}

function requireReviewText(title, text) {
  if (!validText(title, 5, 100)) {
    throw new UserStorageError('invalid-title', 'Заголовок обзора должен содержать от 5 до 100 символов.');
  }
  if (!validText(text, 30, 2000)) {
    throw new UserStorageError('invalid-text', 'Текст обзора должен содержать от 30 до 2000 символов.');
  }
}

export function setUsername(username) {
  if (!validText(username, 2, 30)) {
    throw new UserStorageError('invalid-username', 'Имя пользователя должно содержать от 2 до 30 символов.');
  }
  const data = readUserData();
  data.username = username.trim();
  return saveUserData(data).username;
}

export function isFavorite(gameId) {
  return loadUserData().favorites.some((item) => item.gameId === gameId);
}

export function addFavorite(gameId) {
  return changeFavorite(gameId, true).changed;
}

export function removeFavorite(gameId) {
  return changeFavorite(gameId, false).changed;
}

export function toggleFavorite(gameId) {
  return changeFavorite(gameId).marked;
}

function changeFavorite(gameId, enabled) {
  requireGame(gameId);
  const data = readUserData();
  const index = data.favorites.findIndex((item) => item.gameId === gameId);
  const wasMarked = index !== -1;
  const marked = enabled ?? !wasMarked;
  if (wasMarked === marked) return { marked, changed: false };
  if (marked) data.favorites.push({ gameId, addedAt: new Date().toISOString() });
  else data.favorites.splice(index, 1);
  saveUserData(data);
  return { marked, changed: true };
}

export function getUserRating(gameId) {
  return loadUserData().ratings.find((item) => item.gameId === gameId) ?? null;
}

function requireScore(score) {
  if (!validScore(score)) {
    throw new UserStorageError('invalid-score', 'Оценка должна быть целым числом от 1 до 10.');
  }
}

function applyRating(data, gameId, score) {
  const rating = data.ratings.find((item) => item.gameId === gameId);
  if (rating?.score === score) return { rating, changed: false };

  const nextRating = { gameId, score, updatedAt: new Date().toISOString() };
  if (rating) Object.assign(rating, nextRating);
  else data.ratings.push(nextRating);
  return { rating: nextRating, changed: true };
}

export function setRating(gameId, score) {
  requireGame(gameId);
  requireScore(score);
  const data = readUserData();
  const { rating, changed } = applyRating(data, gameId, score);
  if (changed) saveUserData(data);
  return rating;
}

export function removeRating(gameId, { deleteReview = false } = {}) {
  requireGame(gameId);
  const data = readUserData();
  if (!data.ratings.some((item) => item.gameId === gameId)) return false;
  if (data.reviews.some((item) => item.gameId === gameId) && deleteReview !== true) {
    throw new UserStorageError('confirmation-required', 'Для удаления оценки подтвердите удаление связанного обзора.');
  }

  data.ratings = data.ratings.filter((item) => item.gameId !== gameId);
  data.reviews = data.reviews.filter((item) => item.gameId !== gameId);
  saveUserData(data);
  return true;
}

export function getUserReview(gameId) {
  return loadUserData().reviews.find((item) => item.gameId === gameId) ?? null;
}

export function createReview(gameId, title, text, { score } = {}) {
  requireGame(gameId);
  requireReviewText(title, text);
  const data = readUserData();
  if (score === undefined && !data.ratings.some((item) => item.gameId === gameId)) {
    throw new UserStorageError('rating-required', 'Сначала выставьте оценку игре.');
  }
  if (data.reviews.some((item) => item.gameId === gameId)) {
    throw new UserStorageError('duplicate-review', 'Ваш обзор этой игры уже существует.');
  }
  if (score !== undefined) {
    requireScore(score);
    applyRating(data, gameId, score);
  }

  const id = 'user-review-' + globalThis.crypto.getRandomValues(new Uint32Array(4))
    .reduce((value, part) => value + part.toString(16).padStart(8, '0'), '');
  const review = {
    id, gameId, title: title.trim(), text: text.trim(),
    createdAt: new Date().toISOString(), updatedAt: null,
  };
  data.reviews.push(review);
  saveUserData(data);
  return review;
}

export function updateReview(gameId, title, text, { score } = {}) {
  requireGame(gameId);
  requireReviewText(title, text);
  const data = readUserData();
  const review = data.reviews.find((item) => item.gameId === gameId);
  if (!review) {
    throw new UserStorageError('review-not-found', 'Личный обзор этой игры не найден.');
  }
  if (score !== undefined) {
    requireScore(score);
    applyRating(data, gameId, score);
  }

  Object.assign(review, { title: title.trim(), text: text.trim(), updatedAt: new Date().toISOString() });
  saveUserData(data);
  return review;
}

export function removeReview(gameId) {
  requireGame(gameId);
  const data = readUserData();
  const index = data.reviews.findIndex((item) => item.gameId === gameId);
  if (index === -1) return false;
  data.reviews.splice(index, 1);
  saveUserData(data);
  return true;
}

export function isReviewHelpful(reviewId) {
  return loadUserData().helpfulReviews.includes(reviewId);
}

function changeHelpfulMark(reviewId, enabled) {
  requireDemoReview(reviewId);
  const data = readUserData();
  const index = data.helpfulReviews.indexOf(reviewId);
  const wasMarked = index !== -1;
  const isMarked = enabled ?? !wasMarked;

  if (isMarked === wasMarked) return isMarked;
  if (isMarked) {
    data.helpfulReviews.push(reviewId);
  } else {
    data.helpfulReviews.splice(index, 1);
  }
  saveUserData(data);
  return isMarked;
}

export function addHelpfulMark(reviewId) {
  return changeHelpfulMark(reviewId, true);
}

export function removeHelpfulMark(reviewId) {
  return changeHelpfulMark(reviewId, false);
}

export function toggleHelpfulMark(reviewId) {
  return changeHelpfulMark(reviewId);
}

export function getCatalogView() {
  return loadUserData().preferences.catalogView;
}

export function setCatalogView(view) {
  if (!validView(view)) {
    throw new UserStorageError('invalid-view', 'Режим каталога должен быть «grid» или «list».');
  }
  const data = readUserData();
  data.preferences.catalogView = view;
  return saveUserData(data).preferences.catalogView;
}
