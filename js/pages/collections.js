import { createCollectionCard, formatCollectionSize } from '../components/collection-card.js';
import { renderFooter } from '../components/footer.js';
import { createGameCard, updateGameCardFavorite } from '../components/game-card.js';
import { renderHeader } from '../components/header.js';
import { getAverageRating, getRatingCount, getRatingDistribution } from '../core/ratings.js';
import { loadUserData, toggleFavorite } from '../core/storage.js';
import { formatNumber, getGameById, getSearchParam, pluralize } from '../core/utils.js';
import { collectionCategoryNames, collections } from '../data/collections.js';

const byId = (id) => document.getElementById(id);

function initOverview() {
  const filters = byId('collections-filters');
  const grid = byId('collections-grid');
  const empty = byId('collections-empty');
  const status = byId('collections-status');
  const cards = collections.map((collection) => {
    const item = document.createElement('li');
    item.append(createCollectionCard(collection));
    return { item, category: collection.category };
  });

  const categories = [['all', 'Все подборки'], ...Object.entries(collectionCategoryNames)];
  const buttons = categories.map(([category, label]) => {
    const button = document.createElement('button');
    button.className = 'button button--secondary';
    button.type = 'button';
    button.dataset.category = category;
    button.textContent = label;
    button.addEventListener('click', () => applyCategory(category));
    filters.append(button);
    return button;
  });

  function applyCategory(category) {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.category === category));
    }

    const matching = cards.filter((card) => category === 'all' || card.category === category);
    grid.replaceChildren(...matching.map(({ item }) => item));
    grid.hidden = matching.length === 0;
    empty.hidden = matching.length > 0;
    status.textContent = 'Найдено ' + formatNumber(matching.length) + ' ' +
      pluralize(matching.length, 'подборка', 'подборки', 'подборок');
  }

  applyCategory('all');
  byId('collections-overview').hidden = false;
}

function initCollection(collection) {
  document.title = collection.title + ' — GameReview';
  byId('collection-title').textContent = collection.title;
  byId('collection-breadcrumb').textContent = collection.title;
  byId('collection-description').textContent = collection.description;
  byId('collection-meta').textContent = collectionCategoryNames[collection.category] + ' · ' +
    formatCollectionSize(collection.games.length);
  if (collection.cover) {
    byId('collection-image').src = collection.cover;
    byId('collection-hero-media').hidden = false;
  }

  const games = collection.games.map(({ gameId }) => getGameById(gameId));
  const list = byId('collection-games');
  const feedback = byId('collection-error');

  function renderGames() {
    const { favorites, ratings } = loadUserData();
    const favoritesByGame = new Set(favorites.map(({ gameId }) => gameId));
    const scores = new Map(ratings.map(({ gameId, score }) => [gameId, score]));
    list.replaceChildren(...games.map((game) => {
      const distribution = getRatingDistribution(game, scores.get(game.id));
      const item = document.createElement('li');
      item.append(createGameCard(game, {
        average: getAverageRating(distribution),
        voteCount: getRatingCount(distribution),
        isFavorite: favoritesByGame.has(game.id),
        headingLevel: 3,
      }));
      return item;
    }));
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-favorite-game]');
    if (!button) return;
    try {
      updateGameCardFavorite(button, toggleFavorite(button.dataset.favoriteGame));
      feedback.textContent = '';
    } catch (error) {
      feedback.textContent = error.message;
    }
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) renderGames();
  });
  renderGames();
  byId('collection-detail').hidden = false;
}

renderHeader();
renderFooter();

const id = getSearchParam('id');
const selectedCollection = collections.find((collection) => collection.id === id);
if (selectedCollection) {
  initCollection(selectedCollection);
} else if (id === null) {
  initOverview();
} else {
  document.title = 'Подборка не найдена — GameReview';
  byId('collection-not-found').hidden = false;
}
