import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { createGameCard, updateGameCardFavorite } from '../components/game-card.js';
import { initReviewList } from '../components/review-card.js';
import { initConfirmation, initModal } from '../components/modal.js';
import { initRatingPicker, ratingScores } from '../components/rating-picker.js';
import { initReviewForm } from '../components/review-form.js';
import { games } from '../data/games.js';
import {
  formatRating, getAverageRating, getRatingCategory, getRatingCount, getRatingDistribution,
} from '../core/ratings.js';
import {
  createReview, isFavorite, loadUserData, removeRating, removeReview, setRating, toggleFavorite, updateReview,
} from '../core/storage.js';
import {
  filterReviewsByRating, formatDate, formatNumber, getGameById, getGenreName, getModeName, getPlatformName,
  getReviews, getSearchParam, pluralize, sortReviews,
} from '../core/utils.js';

const byId = (id) => document.getElementById(id);
const percentFormat = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
const unknown = 'Не указано';

function showMessage(element, message = '', isError = false) {
  element.textContent = message;
  element.classList.toggle('game-message--error', isError);
}

function renderOverview(game) {
  document.title = game.title + ' — GameReview';
  byId('game-title').textContent = game.title;
  byId('game-breadcrumb').textContent = game.title;
  byId('game-year').textContent = game.releaseDate?.slice(0, 4) || unknown;
  const cover = byId('game-cover');
  if (game.cover) {
    cover.src = game.cover;
    cover.alt = 'Обложка ' + game.title;
    cover.hidden = false;
  } else {
    byId('game-no-cover').hidden = false;
  }

  const genres = game.genres?.map(getGenreName).join(', ') || unknown;
  byId('game-genres').textContent = genres;
  const platforms = (game.platforms ?? []).map(getPlatformName);
  for (const platform of platforms.length ? platforms : [unknown]) {
    const item = document.createElement('li');
    item.textContent = platform;
    byId('game-platforms').append(item);
  }

  byId('game-description').textContent = game.description || unknown;
  const releaseDate = formatDate(game.releaseDate);
  const specs = [
    ['Разработчик', game.developer],
    ['Издатель', game.publisher],
    ['Дата выхода', releaseDate === '—' ? unknown : releaseDate],
    ['Жанры', genres],
    ['Платформы', platforms.join(', ')],
    ['Игровые режимы', game.modes?.map(getModeName).join(', ')],
    ['Возрастной рейтинг', game.ageRating ? 'PEGI ' + game.ageRating : unknown],
  ];
  for (const [label, value] of specs) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value || unknown;
    row.append(term, detail);
    byId('game-specs').append(row);
  }
}

function initGallery(game) {
  const shots = (game.screenshots ?? [])
    .map((src, index) => ({ src, description: game.title + ' — скриншот №' + (index + 1) }))
    .filter(({ src }) => src);
  if (!shots.length) {
    byId('game-gallery-empty').hidden = false;
    return;
  }

  const dialog = byId('game-lightbox');
  const galleryModal = initModal(dialog);
  const enlarged = byId('game-lightbox-image');
  const previous = byId('game-prev-shot');
  const next = byId('game-next-shot');
  let index = 0;
  byId('game-lightbox-title').textContent = 'Скриншоты ' + game.title;
  previous.hidden = next.hidden = shots.length < 2;

  function showShot(position) {
    index = (position + shots.length) % shots.length;
    enlarged.src = shots[index].src;
    enlarged.alt = shots[index].description;
    byId('game-shot-counter').textContent = (index + 1) + ' из ' + shots.length;
  }

  shots.forEach(({ src, description }, position) => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', 'Открыть: ' + description);
    trigger.setAttribute('aria-haspopup', 'dialog');
    const image = document.createElement('img');
    image.src = src;
    image.alt = '';
    image.decoding = 'async';
    trigger.append(image);
    trigger.addEventListener('click', () => {
      showShot(position);
      galleryModal.open(trigger);
    });
    byId('game-gallery').append(trigger);
  });

  previous.addEventListener('click', () => showShot(index - 1));
  next.addEventListener('click', () => showShot(index + 1));
  dialog.addEventListener('keydown', (event) => {
    if (shots.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    showShot(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
}

function initFavorite(game) {
  const button = byId('game-favorite');
  const label = button.querySelector('span');
  function render(marked) {
    button.setAttribute('aria-pressed', String(marked));
    button.title = marked ? 'Убрать из избранного' : 'Добавить в избранное';
    label.textContent = marked ? 'В избранном' : 'В избранное';
    button.setAttribute('aria-label', label.textContent + ' — ' + game.title);
  }

  const refresh = () => render(isFavorite(game.id));
  refresh();
  button.addEventListener('click', () => {
    try {
      render(toggleFavorite(game.id));
      showMessage(byId('game-favorite-error'));
    } catch (error) {
      showMessage(byId('game-favorite-error'), error.message, true);
    }
  });
  return refresh;
}

function renderRelated(game, userData) {
  const personalScores = new Map(userData.ratings.map(({ gameId, score }) => [gameId, score]));
  const favorites = new Set(userData.favorites.map(({ gameId }) => gameId));
  const related = games.filter(({ id }) => id !== game.id)
    .map((candidate) => ({
      candidate,
      matches: candidate.genres.filter((genre) => game.genres.includes(genre)).length,
    }))
    .filter(({ matches }) => matches)
    .map(({ candidate, matches }) => {
      const distribution = getRatingDistribution(candidate, personalScores.get(candidate.id));
      return {
        candidate,
        matches,
        average: getAverageRating(distribution),
        voteCount: getRatingCount(distribution),
      };
    })
    .sort((a, b) => b.matches - a.matches || (b.average ?? -1) - (a.average ?? -1) ||
      a.candidate.id.localeCompare(b.candidate.id, 'en'))
    .slice(0, 4);

  const grid = byId('game-related');
  grid.replaceChildren(...related.map(({ candidate, average, voteCount }) =>
    createGameCard(candidate, { average, voteCount, isFavorite: favorites.has(candidate.id), headingLevel: 3 })));
  byId('game-related-section').hidden = related.length === 0;
}

function initRelated() {
  byId('game-related').addEventListener('click', (event) => {
    const button = event.target.closest('[data-favorite-game]');
    if (!button) return;
    try {
      updateGameCardFavorite(button, toggleFavorite(button.dataset.favoriteGame));
      showMessage(byId('game-related-error'));
    } catch (error) {
      showMessage(byId('game-related-error'), error.message, true);
    }
  });
}

function initRatingSummary(game) {
  const container = byId('game-distribution');
  const readings = [...ratingScores].reverse().map((score) => {
    const row = document.createElement('li');
    row.dataset.score = score;
    row.dataset.ratingCategory = getRatingCategory(score);
    const label = document.createElement('span');
    label.textContent = score;
    const track = document.createElement('span');
    track.className = 'game-distribution__track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'game-distribution__fill';
    track.append(fill);
    const count = document.createElement('span');
    count.className = 'game-distribution__count';
    const percent = document.createElement('span');
    percent.className = 'game-distribution__percent';
    row.append(label, track, count, percent);
    container.append(row);
    return { score, fill, count, percent };
  });

  return (personalScore) => {
    const distribution = getRatingDistribution(game, personalScore);
    const votes = getRatingCount(distribution);
    const average = getAverageRating(distribution);
    const voteText = formatNumber(votes) + ' ' + pluralize(votes, 'оценка', 'оценки', 'оценок');

    for (const id of ['game-average', 'game-rating-average']) {
      const value = byId(id);
      value.textContent = formatRating(average);
      value.dataset.ratingCategory = getRatingCategory(average) ?? '';
    }
    byId('game-votes').textContent = voteText;
    byId('game-rating-votes').textContent = voteText;

    for (const { score, fill, count, percent } of readings) {
      const amount = distribution[score];
      const share = votes ? amount / votes : 0;
      fill.style.width = (share * 100) + '%';
      count.textContent = formatNumber(amount);
      count.setAttribute('aria-label', formatNumber(amount) + ' ' + pluralize(amount, 'голос', 'голоса', 'голосов'));
      percent.textContent = percentFormat.format(share);
    }
  };
}

function initParticipation(game) {
  const ratingMessage = byId('game-rating-message');
  const stars = byId('game-stars');
  const ratingChangeDialog = byId('game-rating-confirm');
  const removeRatingButton = byId('game-remove-rating');
  const renderSummary = initRatingSummary(game);
  const filter = byId('game-review-filter');
  const sort = byId('game-review-sort');
  const reviewMessage = byId('game-review-status');
  const editor = byId('game-review-editor');
  const editorHeading = byId('game-editor-title');
  const reviewForm = byId('game-review-form');
  const cancel = byId('game-cancel-edit');
  const editHidden = byId('game-edit-hidden-review');
  const deleteHidden = byId('game-delete-hidden-review');

  let userData;
  let savedScore;
  let personalReview;
  let editing = false;
  let pendingScore = null;
  const reviewList = initReviewList(byId('game-reviews'), {
    onHelpfulChange() {
      userData = loadUserData();
      showMessage(reviewMessage);
      renderReviews();
    },
    onError(error) {
      showMessage(reviewMessage, error.message, true);
    },
    onEdit(id) {
      if (personalReview?.id === id) startEdit();
    },
    onDelete(id, button) {
      if (personalReview?.id === id) deleteOwnReview(button);
    },
  });
  const picker = initRatingPicker(stars, byId('game-rating-selection'), chooseScore, {
    formatSelection: (score) => score === null ? 'Нет оценки' : score + ' из 10',
    updateSelectionOnChange: false,
  });
  const reviewEditor = initReviewForm(reviewForm, { onSave: saveOwnReview });
  const confirmRatingChange = initModal(ratingChangeDialog, {
    onClose(value) {
      const score = pendingScore;
      pendingScore = null;
      if (value === 'change' && score !== null) saveRating(score);
      picker.focus();
    },
  });
  const confirmDeletion = initConfirmation(byId('game-confirm'));

  function showSavedScore(score) {
    picker.setScore(score);
    reviewEditor.setScore(score);
    showMessage(ratingMessage);
  }

  function chooseScore(score, trigger) {
    if (score === savedScore) return;
    const current = loadUserData();
    const previous = current.ratings.find(({ gameId }) => gameId === game.id)?.score ?? null;
    if (score === previous) {
      refreshAfterScoreChange();
      return;
    }
    if (!current.reviews.some(({ gameId }) => gameId === game.id)) {
      saveRating(score);
      return;
    }

    picker.setScore(previous);
    showMessage(ratingMessage);
    pendingScore = score;
    byId('game-rating-confirm-values').textContent = previous + ' из 10 → ' + score + ' из 10';
    confirmRatingChange.open(trigger);
  }

  function saveRating(score) {
    try {
      setRating(game.id, score);
    } catch (error) {
      picker.setScore(savedScore);
      showMessage(ratingMessage, error.message, true);
      return;
    }
    refreshAfterScoreChange();
  }

  function renderEditor(ownReviewVisible) {
    const showActions = Boolean(personalReview && !editing);
    editor.hidden = showActions && ownReviewVisible;
    editorHeading.textContent = editing ? 'Редактировать обзор' :
      showActions ? 'Ваш обзор' : 'Написать обзор';
    byId('game-review-author').textContent = showActions ?
      'Ваш обзор скрыт выбранным фильтром.' : 'Автор: ' + userData.username;
    byId('game-hidden-review-actions').hidden = !showActions;
    reviewForm.hidden = showActions;
    cancel.hidden = !editing;
    byId('game-submit-review').textContent = editing ? 'Сохранить изменения' : 'Опубликовать обзор';
  }

  function renderReviews() {
    const all = getReviews(game.id, userData);
    const visible = filterReviewsByRating(all, filter.value);

    const empty = byId('game-reviews-empty');
    empty.hidden = visible.length > 0;
    empty.textContent = all.length ? 'Нет обзоров с выбранными оценками.' : 'У этой игры пока нет обзоров.';

    reviewList.render(sortReviews(visible, sort.value), userData.helpfulReviews);
    renderEditor(visible.some(({ isPersonal }) => isPersonal));
  }

  function refreshAfterScoreChange({ keepDraft = false } = {}) {
    const previousScore = savedScore;
    const previousReviewId = personalReview?.id;
    userData = loadUserData();
    savedScore = userData.ratings.find(({ gameId }) => gameId === game.id)?.score ?? null;
    personalReview = userData.reviews.find(({ gameId }) => gameId === game.id) ?? null;
    if (keepDraft && editing && previousReviewId !== personalReview?.id) resetEditor();
    if (!keepDraft || previousScore !== savedScore) showSavedScore(savedScore);
    removeRatingButton.hidden = savedScore === null;
    renderSummary(savedScore);
    renderReviews();
  }

  function resetEditor() {
    editing = false;
    reviewEditor.load();
  }

  function startEdit() {
    editing = true;
    reviewEditor.load(personalReview);
    showMessage(reviewMessage);
    renderEditor(false);
    editorHeading.focus();
  }

  function focusOwnReview() {
    const target = personalReview ? reviewList.getAction(personalReview.id, 'edit') ?? editHidden : editorHeading;
    target.focus();
  }

  function deleteOwnReview(trigger) {
    confirmDeletion(trigger, 'Удалить обзор?', 'Ваша оценка игры сохранится.', () => {
      try {
        removeReview(game.id);
        resetEditor();
        refreshAfterScoreChange();
        showMessage(reviewMessage, 'Обзор удалён.');
        editorHeading.focus();
      } catch (error) {
        showMessage(reviewMessage, error.message, true);
      }
    });
  }

  removeRatingButton.addEventListener('click', () => {
    const hasReview = loadUserData().reviews.some(({ gameId }) => gameId === game.id);
    confirmDeletion(removeRatingButton, 'Удалить оценку?', hasReview ?
      'Вместе с оценкой будет удалён ваш обзор этой игры.' : 'Ваша оценка исчезнет из рейтинга игры.', () => {
      try {
        removeRating(game.id, { deleteReview: hasReview });
        if (hasReview) resetEditor();
        refreshAfterScoreChange();
        picker.focus();
      } catch (error) {
        showMessage(ratingMessage, error.message, true);
      }
    });
  });

  filter.addEventListener('change', renderReviews);
  sort.addEventListener('change', renderReviews);

  editHidden.addEventListener('click', startEdit);
  deleteHidden.addEventListener('click', () => deleteOwnReview(deleteHidden));
  cancel.addEventListener('click', () => {
    resetEditor();
    showSavedScore(savedScore);
    renderReviews();
    focusOwnReview();
  });

  function saveOwnReview({ title, text, score }) {
    const saveReview = editing ? updateReview : createReview;
    const message = editing ? 'Изменения сохранены.' : 'Ваш обзор опубликован.';
    saveReview(game.id, title, text, { score });
    resetEditor();
    refreshAfterScoreChange();
    showMessage(reviewMessage, message);
    focusOwnReview();
  }

  refreshAfterScoreChange();
  return () => refreshAfterScoreChange({ keepDraft: true });
}

renderHeader();
renderFooter();

const game = getGameById(getSearchParam('id'));
if (game) {
  renderOverview(game);
  initGallery(game);
  const refreshFavorite = initFavorite(game);
  const refreshParticipation = initParticipation(game);
  initRelated();
  renderRelated(game, loadUserData());
  byId('game-content').hidden = false;
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    refreshFavorite();
    refreshParticipation();
    renderRelated(game, loadUserData());
  });
} else {
  document.title = 'Игра не найдена — GameReview';
  byId('game-not-found').hidden = false;
}
