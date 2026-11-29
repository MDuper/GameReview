import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { createGameCard } from '../components/game-card.js';
import { initConfirmation, initModal } from '../components/modal.js';
import { initRatingPicker } from '../components/rating-picker.js';
import { initReviewList } from '../components/review-card.js';
import { initReviewForm } from '../components/review-form.js';
import { formatRating, getAverageRating, getRatingCategory, getRatingCount, getRatingDistribution } from '../core/ratings.js';
import { getUserReview, loadUserData, removeFavorite, removeRating, removeReview, setRating, setUsername, updateReview } from '../core/storage.js';
import { formatDate, formatNumber, getGameById, getReviews } from '../core/utils.js';

const byId = (id) => document.getElementById(id);
const titleOrder = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function compareGames(a, b) {
  return titleOrder.compare(a.game.title, b.game.title) || a.game.id.localeCompare(b.game.id, 'en');
}

function getGameRating(game, score) {
  const distribution = getRatingDistribution(game, score);
  return { average: getAverageRating(distribution), voteCount: getRatingCount(distribution) };
}

function initTabs() {
  const tabList = document.querySelector('.profile-tabs');
  const tabs = [...tabList.querySelectorAll('[role="tab"]')];

  function activate(tab) {
    for (const item of tabs) {
      const active = item === tab;
      item.setAttribute('aria-selected', String(active));
      item.tabIndex = active ? 0 : -1;
      byId(item.getAttribute('aria-controls')).hidden = !active;
    }
    tab.focus();
  }

  tabList.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) activate(tab);
  });
  tabList.addEventListener('keydown', (event) => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const next = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    activate(tabs[next]);
  });
}

function initIdentity(onChange) {
  const avatar = byId('profile-avatar');
  const nameLabel = byId('profile-name');
  const edit = byId('profile-edit-name');
  const form = byId('profile-name-form');
  const input = byId('profile-name-input');
  const errorMessage = byId('profile-name-error');

  function clearError() {
    errorMessage.textContent = '';
    input.removeAttribute('aria-invalid');
  }

  function closeEditor() {
    form.hidden = true;
    edit.hidden = false;
    clearError();
    edit.focus();
  }

  edit.addEventListener('click', () => {
    input.value = nameLabel.textContent;
    form.hidden = false;
    edit.hidden = true;
    input.select();
    input.focus();
  });
  byId('profile-cancel-name').addEventListener('click', closeEditor);
  input.addEventListener('input', clearError);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      setUsername(input.value);
    } catch (error) {
      errorMessage.textContent = error.message;
      if (error.code === 'invalid-username') input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    closeEditor();
    onChange('Имя сохранено.');
  });

  return (name) => {
    nameLabel.textContent = name;
    avatar.textContent = [...name][0]?.toUpperCase() ?? '';
  };
}

function renderStats({ favorites, ratings, reviews }) {
  byId('profile-stat-favorites').textContent = formatNumber(favorites.length);
  byId('profile-stat-ratings').textContent = formatNumber(ratings.length);
  byId('profile-stat-reviews').textContent = formatNumber(reviews.length);
  const average = ratings.length ? ratings.reduce((total, { score }) => total + score, 0) / ratings.length : null;
  byId('profile-stat-average').textContent = formatRating(average);
}

function initFavorites(onChange, onError) {
  const controls = byId('profile-favorite-controls');
  const search = byId('profile-favorite-search');
  const sort = byId('profile-favorite-sort');
  const list = byId('profile-favorite-list');
  const empty = byId('profile-favorites-empty');
  const noMatches = byId('profile-search-empty');
  const sorts = {
    newest: (a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt),
    rating: (a, b) => (b.average ?? -1) - (a.average ?? -1),
    title: compareGames,
  };
  let entries = [];

  function render() {
    const query = search.value.trim().toLowerCase();
    const matches = entries.filter(({ game }) => game.title.toLowerCase().includes(query))
      .sort((a, b) => sorts[sort.value](a, b) || compareGames(a, b));
    empty.hidden = entries.length > 0;
    controls.hidden = entries.length === 0;
    noMatches.hidden = !entries.length || matches.length > 0;
    list.hidden = matches.length === 0;
    list.replaceChildren(...matches.map(({ game, average, voteCount }) =>
      createGameCard(game, { average, voteCount, isFavorite: true })));
  }

  search.addEventListener('input', render);
  sort.addEventListener('change', render);
  byId('profile-clear-search').addEventListener('click', () => {
    search.value = '';
    render();
    search.focus();
  });
  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-favorite-game]');
    if (!button) return;
    const index = [...list.querySelectorAll('button[data-favorite-game]')].indexOf(button);
    try {
      const removed = removeFavorite(button.dataset.favoriteGame);
      onChange(removed ? 'Игра удалена из избранного.' : 'Игры уже нет в избранном.');
      const remaining = list.querySelectorAll('button[data-favorite-game]');
      const focusTarget = remaining[Math.min(index, remaining.length - 1)] ??
        (entries.length ? search : empty.querySelector('a'));
      focusTarget.focus({ preventScroll: true });
    } catch (error) {
      onError(error);
    }
  });

  return (favorites, personalScores) => {
    entries = favorites.map(({ gameId, addedAt }) => {
      const game = getGameById(gameId);
      return { game, addedAt, ...getGameRating(game, personalScores.get(gameId)) };
    });
    render();
  };
}

function createRatingRow({ game, score, updatedAt }) {
  const article = byId('profile-rating-template').content.firstElementChild.cloneNode(true);
  article.dataset.ratingGame = game.id;
  const get = (selector) => article.querySelector(selector);
  get('a').href = './game.html?' + new URLSearchParams({ id: game.id });
  const cover = get('img');
  if (game.cover) cover.src = game.cover;
  else cover.hidden = true;
  get('.profile-rating__title').textContent = game.title;
  get('.profile-rating__year').textContent = game.releaseDate.slice(0, 4);
  const { average } = getGameRating(game, score);
  const gameScore = get('[data-game-average]');
  gameScore.textContent = formatRating(average);
  gameScore.dataset.ratingCategory = getRatingCategory(average) ?? '';
  const userScore = get('[data-user-score]');
  userScore.textContent = formatRating(score);
  userScore.dataset.ratingCategory = getRatingCategory(score);
  const time = get('time');
  time.dateTime = updatedAt;
  time.textContent = formatDate(updatedAt);
  for (const button of article.querySelectorAll('[data-rating-action]')) {
    button.setAttribute('aria-label', button.textContent + ' оценку — ' + game.title);
  }
  return article;
}

function initRatings(confirmDeletion, onChange, onError) {
  const controls = byId('profile-rating-controls');
  const sort = byId('profile-rating-sort');
  const list = byId('profile-rating-list');
  const empty = byId('profile-ratings-empty');
  const dialog = byId('profile-rating-dialog');
  const errorMessage = byId('profile-rating-error');
  const modal = initModal(dialog);
  const picker = initRatingPicker(byId('profile-stars'), byId('profile-rating-selection'), () => {
    errorMessage.textContent = '';
  });
  const newest = (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
  const sorts = { newest, highest: (a, b) => b.score - a.score, lowest: (a, b) => a.score - b.score };
  let entries = [];
  let editingId;

  function render() {
    controls.hidden = entries.length === 0;
    empty.hidden = entries.length > 0;
    const sorted = [...entries].sort((a, b) => sorts[sort.value](a, b) || newest(a, b) || compareGames(a, b));
    list.replaceChildren(...sorted.map(createRatingRow));
  }

  sort.addEventListener('change', render);
  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-rating-action]');
    if (!button) return;
    const { ratingGame: gameId } = button.closest('[data-rating-game]').dataset;
    if (button.dataset.ratingAction === 'edit') {
      const { game, score } = entries.find((entry) => entry.game.id === gameId);
      editingId = gameId;
      byId('profile-rating-game').textContent = game.title;
      errorMessage.textContent = '';
      picker.setScore(score);
      modal.open(button);
      picker.focus();
      return;
    }

    const hasReview = Boolean(getUserReview(gameId));
    confirmDeletion(button, 'Удалить оценку?', hasReview ?
      'Вместе с оценкой будет удалён ваш обзор этой игры.' : 'Ваша оценка исчезнет из рейтинга игры.', () => {
      try {
        const removed = removeRating(gameId, { deleteReview: hasReview });
        onChange(removed ? (hasReview ? 'Оценка и обзор удалены.' : 'Оценка удалена.') : 'Оценка уже удалена.');
        (list.querySelector('[data-rating-action="edit"]') ?? empty.querySelector('a')).focus({ preventScroll: true });
      } catch (error) {
        onError(error);
      }
    });
  });

  byId('profile-rating-form').addEventListener('submit', (event) => {
    event.preventDefault();
    try {
      setRating(editingId, picker.getScore());
    } catch (error) {
      errorMessage.textContent = error.message;
      return;
    }
    dialog.close();
    onChange('Оценка сохранена.');
    const row = list.querySelector('[data-rating-game="' + CSS.escape(editingId) + '"]');
    row?.querySelector('[data-rating-action="edit"]').focus({ preventScroll: true });
  });

  return (ratings) => {
    entries = ratings.map((entry) => ({ ...entry, game: getGameById(entry.gameId) }));
    render();
  };
}

function initMyReviews(confirmDeletion, onChange, onError) {
  const list = byId('profile-review-list');
  const empty = byId('profile-reviews-empty');
  const dialog = byId('profile-review-dialog');
  const modal = initModal(dialog);
  let reviews = [];
  let editing;

  const editor = initReviewForm(byId('profile-review-form'), {
    onSave({ title, text, score }) {
      updateReview(editing.gameId, title, text, { score });
      dialog.close();
      onChange('Обзор сохранён.');
      reviewList.getAction(editing.id, 'edit')?.focus({ preventScroll: true });
    },
  });
  const reviewList = initReviewList(list, {
    getGame: getGameById,
    showOwnerActions: true,
    onEdit(id) {
      editing = reviews.find((review) => review.id === id);
      if (!editing) return;
      byId('profile-review-game').textContent = getGameById(editing.gameId).title;
      editor.load(editing);
      modal.open(reviewList.getAction(id, 'edit'));
    },
    onDelete(id, button) {
      const review = reviews.find((item) => item.id === id);
      if (!review) return;
      confirmDeletion(button, 'Удалить обзор?', 'Ваша оценка игры сохранится.', () => {
        try {
          const removed = removeReview(review.gameId);
          onChange(removed ? 'Обзор удалён.' : 'Обзор уже удалён.');
          (list.querySelector('[data-review-action="edit"]') ?? empty.querySelector('a')).focus({ preventScroll: true });
        } catch (error) {
          onError(error);
        }
      });
    },
  });

  return (userData) => {
    reviews = getReviews(null, userData).filter(({ isPersonal }) => isPersonal);
    empty.hidden = reviews.length > 0;
    reviewList.render(reviews, []);
  };
}

function initProfile() {
  const status = byId('profile-status');
  const errorMessage = byId('profile-error');
  const confirmDeletion = initConfirmation(byId('profile-confirm'));
  initTabs();
  const renderIdentity = initIdentity(onChange);
  const renderFavorites = initFavorites(onChange, onError);
  const renderRatings = initRatings(confirmDeletion, onChange, onError);
  const renderReviews = initMyReviews(confirmDeletion, onChange, onError);

  function refresh() {
    const data = loadUserData();
    const scores = new Map(data.ratings.map(({ gameId, score }) => [gameId, score]));
    renderIdentity(data.username);
    renderStats(data);
    renderFavorites(data.favorites, scores);
    renderRatings(data.ratings);
    renderReviews(data);
  }

  function onChange(message) {
    errorMessage.textContent = '';
    refresh();
    status.textContent = message;
  }

  function onError(error) {
    status.textContent = '';
    errorMessage.textContent = error.message;
  }

  refresh();
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refresh();
  });
}

renderHeader();
renderFooter();
initProfile();
