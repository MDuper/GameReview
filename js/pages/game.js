import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { createGameCard, updateGameCardFavorite } from '../components/game-card.js';
import { createReviewCard } from '../components/review-card.js';
import { initModal } from '../components/modal.js';
import { games } from '../data/games.js';
import {
  formatRating, getAverageRating, getRatingCategory, getRatingCount, getRatingDistribution,
} from '../core/ratings.js';
import {
  addFavorite, createReview, isFavorite, loadUserData, removeFavorite, removeRating, removeReview,
  setRating, toggleHelpfulMark, updateReview,
} from '../core/storage.js';
import {
  formatDate, formatNumber, getGameById, getGenreName, getModeName, getPlatformName,
  getReviews, getSearchParam, pluralize,
} from '../core/utils.js';

const byId = (id) => document.getElementById(id);
const scores = Array.from({ length: 10 }, (_, index) => index + 1);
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

function toggleFavorite(gameId) {
  if (isFavorite(gameId)) {
    removeFavorite(gameId);
    return false;
  }
  addFavorite(gameId);
  return true;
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

  render(isFavorite(game.id));
  button.addEventListener('click', () => {
    try {
      render(toggleFavorite(game.id));
      showMessage(byId('game-favorite-error'));
    } catch (error) {
      showMessage(byId('game-favorite-error'), error.message, true);
    }
  });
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

  if (!related.length) return;
  const grid = byId('game-related');
  grid.replaceChildren(...related.map(({ candidate, average, voteCount }) =>
    createGameCard(candidate, { average, voteCount, isFavorite: favorites.has(candidate.id), headingLevel: 3 })));
  byId('game-related-section').hidden = false;

  grid.addEventListener('click', (event) => {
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
  const readings = [...scores].reverse().map((score) => {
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

const star = document.createElement('template');
star.innerHTML = `
  <label class="game-star">
    <input class="visually-hidden" type="radio" name="game-score">
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5-4.7-4.6 6.5-.9L12 2.5Z"/>
    </svg>
  </label>
`;

function initRatingPicker(onChoose) {
  const group = byId('game-stars');
  const select = byId('game-review-score');
  const selection = byId('game-rating-selection');
  let chosenScore = null;
  let preview = null;

  const radios = scores.map((score) => {
    const label = star.content.firstElementChild.cloneNode(true);
    const input = label.querySelector('input');
    input.value = score;
    input.setAttribute('aria-label', score + ' из 10');
    label.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      preview = score;
      drawStars();
    });
    group.append(label);
    select.add(new Option(score + ' из 10', score));
    return { score, label, input };
  });

  function drawStars() {
    const shownScore = preview ?? chosenScore;
    for (const { score, label } of radios) {
      label.classList.toggle('is-filled', score <= (shownScore ?? 0));
    }
    selection.textContent = shownScore === null ? 'Выберите оценку от 1 до 10.' :
      (preview === null ? 'Выбрано: ' : 'Предпросмотр: ') + shownScore + ' из 10';
  }

  group.addEventListener('pointerleave', () => {
    preview = null;
    drawStars();
  });
  group.addEventListener('change', (event) => onChoose(Number(event.target.value)));
  select.addEventListener('change', () => onChoose(Number(select.value) || null));

  return {
    render(score) {
      chosenScore = score;
      preview = null;
      for (const radio of radios) radio.input.checked = radio.score === score;
      select.value = score ?? '';
      drawStars();
    },
    focus() {
      (radios.find(({ input }) => input.checked) ?? radios[0]).input.focus();
    },
  };
}

const reviewSorts = {
  newest: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  oldest: (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  helpful: (a, b) => b.helpfulCount - a.helpfulCount,
  highest: (a, b) => b.rating - a.rating,
  lowest: (a, b) => a.rating - b.rating,
};

function sortReviews(reviews, sort) {
  return reviews.sort((a, b) => reviewSorts[sort](a, b) || reviewSorts.newest(a, b) ||
    a.id.localeCompare(b.id, 'en'));
}

function initParticipation(game) {
  const ratingMessage = byId('game-rating-message');
  const ratingForm = byId('game-rating-form');
  const removeRatingButton = byId('game-remove-rating');
  const renderSummary = initRatingSummary(game);
  const reviewList = byId('game-reviews');
  const filter = byId('game-review-filter');
  const sort = byId('game-review-sort');
  const reviewMessage = byId('game-review-status');
  const editor = byId('game-review-editor');
  const editorHeading = byId('game-editor-title');
  const reviewForm = byId('game-review-form');
  const reviewError = byId('game-review-error');
  const reviewScore = byId('game-review-score');
  const reviewTitle = byId('game-review-title');
  const reviewText = byId('game-review-text');
  const cancel = byId('game-cancel-edit');
  const editHidden = byId('game-edit-hidden-review');
  const deleteHidden = byId('game-delete-hidden-review');
  const expandedReviews = new Set();

  let userData = loadUserData();
  let savedScore;
  let draftScore;
  let personalReview;
  let editing = false;
  let confirmedAction;
  const picker = initRatingPicker(pickScore);
  const confirmation = initModal(byId('game-confirm'), {
    onClose(value) {
      if (value === 'delete') confirmedAction?.();
      confirmedAction = null;
    },
  });

  function confirmDeletion(trigger, title, description, action) {
    byId('game-confirm-title').textContent = title;
    byId('game-confirm-description').textContent = description;
    confirmedAction = action;
    confirmation.open(trigger);
  }

  function pickScore(score) {
    draftScore = score;
    picker.render(score);
    reviewScore.removeAttribute('aria-invalid');
    showMessage(ratingMessage);
    if (score) showMessage(reviewError);
  }

  function reviewAction(id, action) {
    return document.getElementById('review-title-' + id)?.closest('.review-card')
      .querySelector('[data-review-action="' + action + '"]');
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
    const visible = filter.value === 'all' ? all :
      all.filter(({ rating }) => getRatingCategory(rating) === filter.value);
    const active = document.activeElement;
    const activeId = active?.closest('.review-card')?.dataset.reviewId;
    const activeAction = active?.dataset.reviewAction;

    const empty = byId('game-reviews-empty');
    empty.hidden = visible.length > 0;
    empty.textContent = all.length ? 'Нет обзоров с выбранными оценками.' : 'У этой игры пока нет обзоров.';

    const marks = new Set(userData.helpfulReviews);
    reviewList.replaceChildren(...sortReviews(visible, sort.value).map((review) =>
      createReviewCard(review, { isHelpful: marks.has(review.id), expanded: expandedReviews.has(review.id) })));
    renderEditor(visible.some(({ isPersonal }) => isPersonal));
    if (activeId && activeAction) {
      const button = reviewAction(activeId, activeAction);
      if (button && !button.hidden) button.focus({ preventScroll: true });
    }
  }

  function refreshAfterScoreChange() {
    userData = loadUserData();
    savedScore = userData.ratings.find(({ gameId }) => gameId === game.id)?.score ?? null;
    personalReview = userData.reviews.find(({ gameId }) => gameId === game.id) ?? null;
    pickScore(savedScore);
    byId('game-saved-rating').textContent = savedScore === null ? 'У вас пока нет оценки.' :
      'Сохранённая оценка: ' + savedScore + ' из 10';
    removeRatingButton.hidden = savedScore === null;
    renderSummary(savedScore);
    renderReviews();
  }

  function updateCounters() {
    byId('game-title-counter').textContent = [...reviewTitle.value.trim()].length + ' из 100 · минимум 5';
    byId('game-text-counter').textContent = [...reviewText.value.trim()].length + ' из 2000 · минимум 30';
  }

  function resetEditor() {
    editing = false;
    reviewTitle.value = '';
    reviewText.value = '';
    for (const field of [reviewTitle, reviewText, reviewScore]) field.removeAttribute('aria-invalid');
    showMessage(reviewError);
    updateCounters();
  }

  function startEdit() {
    editing = true;
    reviewTitle.value = personalReview.title;
    reviewText.value = personalReview.text;
    showMessage(reviewMessage);
    showMessage(reviewError);
    updateCounters();
    renderEditor(false);
    editorHeading.focus();
  }

  function focusOwnReview() {
    const target = personalReview ? reviewAction(personalReview.id, 'edit') ?? editHidden : editorHeading;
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

  ratingForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (draftScore === null) {
      showMessage(ratingMessage, 'Выберите оценку от 1 до 10.', true);
      picker.focus();
      return;
    }
    try {
      setRating(game.id, draftScore);
      refreshAfterScoreChange();
      showMessage(ratingMessage, 'Оценка сохранена.');
    } catch (error) {
      showMessage(ratingMessage, error.message, true);
    }
  });

  removeRatingButton.addEventListener('click', () => {
    const hasReview = loadUserData().reviews.some(({ gameId }) => gameId === game.id);
    confirmDeletion(removeRatingButton, 'Удалить оценку?', hasReview ?
      'Вместе с оценкой будет удалён ваш обзор этой игры.' : 'Ваша оценка исчезнет из рейтинга игры.', () => {
      try {
        removeRating(game.id, { deleteReview: hasReview });
        if (hasReview) resetEditor();
        refreshAfterScoreChange();
        showMessage(ratingMessage, hasReview ? 'Оценка и обзор удалены.' : 'Оценка удалена.');
        picker.focus();
      } catch (error) {
        showMessage(ratingMessage, error.message, true);
      }
    });
  });

  filter.addEventListener('change', renderReviews);
  sort.addEventListener('change', renderReviews);

  reviewList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-review-action]');
    if (!button) return;
    const id = button.closest('.review-card').dataset.reviewId;
    const action = button.dataset.reviewAction;
    if (action === 'expand') {
      if (button.getAttribute('aria-expanded') === 'true') expandedReviews.add(id);
      else expandedReviews.delete(id);
    } else if (action === 'helpful') {
      try {
        toggleHelpfulMark(id);
        userData = loadUserData();
        showMessage(reviewMessage);
        renderReviews();
      } catch (error) {
        showMessage(reviewMessage, error.message, true);
      }
    } else if (personalReview?.id === id) {
      if (action === 'edit') startEdit();
      if (action === 'delete') deleteOwnReview(button);
    }
  });

  editHidden.addEventListener('click', startEdit);
  deleteHidden.addEventListener('click', () => deleteOwnReview(deleteHidden));
  cancel.addEventListener('click', () => {
    resetEditor();
    pickScore(savedScore);
    renderReviews();
    focusOwnReview();
  });

  for (const field of [reviewTitle, reviewText]) {
    field.addEventListener('input', () => {
      updateCounters();
      field.removeAttribute('aria-invalid');
      showMessage(reviewError);
    });
  }

  reviewForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (draftScore === null) {
      showMessage(reviewError, 'Выберите личную оценку от 1 до 10.', true);
      reviewScore.setAttribute('aria-invalid', 'true');
      reviewScore.focus();
      return;
    }

    const saveReview = editing ? updateReview : createReview;
    const message = editing ? 'Изменения сохранены.' : 'Ваш обзор опубликован.';
    try {
      saveReview(game.id, reviewTitle.value, reviewText.value, { score: draftScore });
      resetEditor();
      refreshAfterScoreChange();
      showMessage(reviewMessage, message);
      focusOwnReview();
    } catch (error) {
      showMessage(reviewError, error.message, true);
      const field = { 'invalid-title': reviewTitle, 'invalid-text': reviewText, 'invalid-score': reviewScore }[error.code];
      field?.setAttribute('aria-invalid', 'true');
      field?.focus();
    }
  });

  refreshAfterScoreChange();
  updateCounters();
}

renderHeader();
renderFooter();

const game = getGameById(getSearchParam('id'));
if (game) {
  renderOverview(game);
  initGallery(game);
  initFavorite(game);
  initParticipation(game);
  renderRelated(game, loadUserData());
  byId('game-content').hidden = false;
} else {
  document.title = 'Игра не найдена — GameReview';
  byId('game-not-found').hidden = false;
}
