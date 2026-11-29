import { createCollectionCard } from '../components/collection-card.js';
import { renderFooter } from '../components/footer.js';
import { createGameCard, updateGameCardFavorite } from '../components/game-card.js';
import { renderHeader } from '../components/header.js';
import { createReviewCard } from '../components/review-card.js';
import { formatRating, getGameRatingSummary, getRatingCategory } from '../core/ratings.js';
import { loadUserData, toggleFavorite } from '../core/storage.js';
import { formatNumber, getGameById, getGenreName, getReviews, pluralize } from '../core/utils.js';
import { collections } from '../data/collections.js';
import { games, genreNames } from '../data/games.js';

const byId = (id) => document.getElementById(id);
const heroGames = ['portal-2', 'firewatch', 'stardew-valley', 'forza-horizon-6'];
const featuredGenres = {
  adventure: 'M3 18 9 8l4 6 3-4 5 8H3Zm14-12h.01',
  action: 'M13 2 5 14h6l-1 8 9-12h-6l1-8Z',
  platformer: 'M3 18h6v3H3zm6-7h6v3H9zm6-7h6v3h-6z',
  rpg: 'M6 3h9l3 3v15H6zM14 3v5h4M9 12h6m-6 4h6',
  simulation: 'M12 21v-8m0 2C6 15 4 11 4 7c5 0 8 3 8 8Zm0 2c0-7 3-11 8-12 1 7-2 11-8 12Z',
  strategy: 'M4 4h16v16H4zM4 12h16M12 4v16M8 8h.01M16 16h.01',
};
const rankingTemplate = document.createElement('template');
rankingTemplate.innerHTML = `
  <li class="home-ranking__row">
    <a class="home-ranking__link">
      <span class="home-ranking__position"></span>
      <span class="home-ranking__cover"></span>
      <span>
        <strong class="home-ranking__name"></strong>
        <span class="home-ranking__details"></span>
      </span>
      <span class="home-ranking__rating">
        <span class="visually-hidden">Средний рейтинг: </span>
        <span class="home-ranking__score"></span>
        <span class="home-ranking__votes"></span>
      </span>
    </a>
    <button class="icon-button game-card__favorite home-ranking__favorite" type="button">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
        stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>
    </button>
  </li>
`;

function gameUrl(id) {
  return './game.html?' + new URLSearchParams({ id });
}

function coverImage(game, lazy = false) {
  const image = document.createElement('img');
  image.src = game.cover;
  image.alt = '';
  image.decoding = 'async';
  if (lazy) image.loading = 'lazy';
  return image;
}

function renderHero() {
  const covers = byId('home-covers');
  for (const id of heroGames) {
    const game = getGameById(id);
    if (!game?.cover) continue;
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = gameUrl(id);
    link.setAttribute('aria-label', game.title);
    link.append(coverImage(game));
    item.append(link);
    covers.append(item);
  }
}

function today() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return date.getFullYear() + '-' + month + '-' + day;
}

function renderReleases(entries) {
  const currentDate = today();
  const newest = entries.filter(({ game }) => game.releaseDate && game.releaseDate <= currentDate)
    .sort((a, b) => b.game.releaseDate.localeCompare(a.game.releaseDate) || a.game.id.localeCompare(b.game.id))
    .slice(0, 6);
  byId('home-releases').replaceChildren(...newest.map(({ game, average, voteCount, isFavorite }) => {
    const item = document.createElement('li');
    item.append(createGameCard(game, { average, voteCount, isFavorite, headingLevel: 3 }));
    return item;
  }));
}

function createGenreIcon(id) {
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNamespace, 'svg');
  for (const [attribute, value] of Object.entries({
    width: '22', height: '22', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.65', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  })) {
    svg.setAttribute(attribute, value);
  }
  const path = document.createElementNS(svgNamespace, 'path');
  path.setAttribute('d', featuredGenres[id] ?? 'M4 4h16v16H4zM8 9h8m-8 6h5');
  svg.append(path);
  return svg;
}

function renderGenres() {
  const totals = Object.fromEntries(Object.keys(genreNames).map((id) => [id, 0]));
  for (const { genres } of games) {
    for (const id of genres) totals[id]++;
  }
  const featured = Object.entries(totals).filter(([, count]) => count > 0)
    .sort(([idA, countA], [idB, countB]) => countB - countA || getGenreName(idA).localeCompare(getGenreName(idB), 'ru'))
    .slice(0, 6);
  for (const [id, count] of featured) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = './catalog.html?' + new URLSearchParams({ genre: id });
    const name = document.createElement('strong');
    name.textContent = getGenreName(id);
    const number = document.createElement('span');
    number.className = 'home-genres__count';
    number.textContent = formatNumber(count) + ' ' + pluralize(count, 'игра', 'игры', 'игр');
    link.append(createGenreIcon(id), name, number);
    item.append(link);
    byId('home-genres').append(item);
  }
}

function createRankingRow({ game, average, voteCount, isFavorite }, index) {
  const row = rankingTemplate.content.firstElementChild.cloneNode(true);
  const get = (selector) => row.querySelector(selector);
  get('a').href = gameUrl(game.id);
  get('.home-ranking__position').textContent = index + 1;
  if (game.cover) get('.home-ranking__cover').append(coverImage(game, true));
  get('.home-ranking__name').textContent = game.title;
  get('.home-ranking__details').textContent =
    [game.releaseDate.slice(0, 4), ...game.genres.map(getGenreName)].join(' · ');
  const score = get('.home-ranking__score');
  score.textContent = formatRating(average);
  score.dataset.ratingCategory = getRatingCategory(average) ?? '';
  get('.home-ranking__votes').textContent = formatNumber(voteCount) + ' ' +
    pluralize(voteCount, 'оценка', 'оценки', 'оценок');
  const button = get('button');
  button.dataset.favoriteGame = game.id;
  button.setAttribute('aria-label', 'Избранное — ' + game.title);
  updateGameCardFavorite(button, isFavorite);
  return row;
}

function renderRanking(entries) {
  const leaders = entries.filter(({ average }) => average !== null)
    .sort((a, b) => b.average - a.average || b.voteCount - a.voteCount || a.game.id.localeCompare(b.game.id))
    .slice(0, 5);
  byId('home-ranking').replaceChildren(...leaders.map(createRankingRow));
}

function renderFeaturedCollections() {
  const featured = collections.slice(0, 3).map((collection) => {
    const item = document.createElement('li');
    item.append(createCollectionCard(collection, { headingLevel: 3 }));
    return item;
  });
  byId('home-collections').replaceChildren(...featured);
}

function refreshPersonalContent() {
  const data = loadUserData();
  const scores = new Map(data.ratings.map(({ gameId, score }) => [gameId, score]));
  const favorites = new Set(data.favorites.map(({ gameId }) => gameId));
  const entries = games.map((game) => ({
    game,
    ...getGameRatingSummary(game, scores.get(game.id)),
    isFavorite: favorites.has(game.id),
  }));
  const reviews = getReviews(null, data);
  byId('home-game-count').textContent = formatNumber(games.length);
  byId('home-review-count').textContent = formatNumber(reviews.length);
  byId('home-collection-count').textContent = formatNumber(collections.length);
  renderReleases(entries);
  renderRanking(entries);
  byId('home-reviews').replaceChildren(...reviews.slice(0, 3).map((review) =>
    createReviewCard(review, { game: getGameById(review.gameId), compact: true })));
}

function initFavorites(containerId, feedbackId) {
  const container = byId(containerId);
  const feedback = byId(feedbackId);
  container.addEventListener('click', (event) => {
    const button = event.target.closest('[data-favorite-game]');
    if (!button) return;
    const id = button.dataset.favoriteGame;
    try {
      const marked = toggleFavorite(id);
      for (const control of document.querySelectorAll('.home-page [data-favorite-game="' + CSS.escape(id) + '"]')) {
        updateGameCardFavorite(control, marked);
      }
      feedback.textContent = '';
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
}

renderHeader();
renderFooter();
renderHero();
renderGenres();
renderFeaturedCollections();
refreshPersonalContent();
initFavorites('home-releases', 'home-release-error');
initFavorites('home-ranking', 'home-rating-error');
window.addEventListener('pageshow', (event) => {
  if (event.persisted) refreshPersonalContent();
});
