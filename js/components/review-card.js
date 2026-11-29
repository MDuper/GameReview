import { formatRating, getRatingCategory } from '../core/ratings.js';
import { toggleHelpfulMark } from '../core/storage.js';
import { formatDate, formatNumber, pluralize } from '../core/utils.js';

const previewLength = 350;
const template = document.createElement('template');
template.innerHTML = `
  <article class="review-card">
    <header class="review-card__header">
      <span class="review-card__avatar" aria-hidden="true"></span>
      <div class="review-card__identity">
        <p class="review-card__author"></p>
        <time></time>
      </div>
      <span class="review-card__own" hidden>Ваш обзор</span>
      <p class="review-card__rating">
        <span class="visually-hidden">Оценка автора </span>
        <span class="review-card__score"></span>
      </p>
    </header>
    <h3 class="review-card__title"></h3>
    <p class="review-card__text"></p>
    <button class="review-card__disclosure" type="button" data-review-action="expand" hidden></button>
    <footer class="review-card__actions">
      <button class="button button--secondary review-card__helpful" type="button" data-review-action="helpful">
        <span>Полезно</span>
        <span class="review-card__count"></span>
      </button>
      <div class="review-card__owner-actions" hidden>
        <button class="button button--secondary" type="button" data-review-action="edit">Редактировать</button>
        <button class="button button--secondary" type="button" data-review-action="delete">Удалить</button>
      </div>
      <p class="review-card__owner-count" hidden></p>
    </footer>
  </article>
`;

function addGameContext(card, game, review, { showOwnerActions, compact }) {
  const href = './game.html?' + new URLSearchParams({ id: game.id });
  const gameLink = document.createElement('a');
  gameLink.className = 'review-card__game';
  gameLink.href = href;
  if (game.cover) {
    const cover = document.createElement('img');
    cover.src = game.cover;
    cover.alt = '';
    cover.width = 48;
    cover.height = 64;
    cover.loading = 'lazy';
    cover.decoding = 'async';
    gameLink.append(cover);
  }
  const name = document.createElement('span');
  name.textContent = game.title;
  gameLink.append(name);
  card.prepend(gameLink);

  if (compact || (review.isPersonal && !showOwnerActions)) {
    const link = document.createElement('a');
    link.className = 'button button--secondary';
    link.href = href + '#review-title-' + encodeURIComponent(review.id);
    link.textContent = compact ? 'Читать обзор' : 'К своему обзору';
    card.querySelector('.review-card__actions').prepend(link);
  }
}

export function createReviewCard(review, {
  isHelpful = false, expanded = false, game = null, showOwnerActions = !game, compact = false,
} = {}) {
  const card = template.content.firstElementChild.cloneNode(true);
  const get = (selector) => card.querySelector(selector);
  card.dataset.reviewId = review.id;
  get('.review-card__avatar').textContent = [...review.author][0]?.toUpperCase() ?? '';
  get('.review-card__author').textContent = review.author;
  const date = get('time');
  date.dateTime = review.createdAt;
  date.textContent = formatDate(review.createdAt);

  get('.review-card__rating').dataset.ratingCategory = getRatingCategory(review.rating) ?? '';
  get('.review-card__score').textContent = formatRating(review.rating);
  const title = get('.review-card__title');
  title.id = 'review-title-' + review.id;
  title.textContent = review.title;
  card.setAttribute('aria-labelledby', title.id);

  const body = get('.review-card__text');
  body.textContent = review.text;
  const characters = [...review.text];
  const limit = compact ? 145 : previewLength;
  if (characters.length > limit) {
    const preview = characters.slice(0, limit).join('').trimEnd() + '…';
    if (compact) {
      body.textContent = preview;
    } else {
      const disclosure = get('[data-review-action="expand"]');
      body.id = 'review-text-' + review.id;
      disclosure.hidden = false;
      disclosure.setAttribute('aria-controls', body.id);

      function setExpanded(showFullText) {
        disclosure.setAttribute('aria-expanded', String(showFullText));
        disclosure.textContent = showFullText ? 'Свернуть обзор' : 'Читать полностью';
        body.textContent = showFullText ? review.text : preview;
      }

      setExpanded(expanded);
      disclosure.addEventListener('click', () => setExpanded(disclosure.getAttribute('aria-expanded') === 'false'));
    }
  }

  const helpful = get('[data-review-action="helpful"]');
  helpful.hidden = compact || review.isPersonal;
  helpful.setAttribute('aria-pressed', String(isHelpful));
  get('.review-card__count').textContent = formatNumber(review.helpfulCount);
  get('.review-card__own').hidden = !review.isPersonal;
  const ownerActions = get('.review-card__owner-actions');
  ownerActions.hidden = compact || !review.isPersonal || !showOwnerActions;
  if (game && !ownerActions.hidden) {
    for (const button of ownerActions.querySelectorAll('button')) button.setAttribute('aria-haspopup', 'dialog');
  }
  const ownerCount = get('.review-card__owner-count');
  if (review.isPersonal && !compact) {
    const count = review.helpfulCount;
    ownerCount.textContent = formatNumber(count) + ' ' +
      pluralize(count, 'отметка', 'отметки', 'отметок') + ' полезности';
    ownerCount.hidden = false;
  }
  if (game) addGameContext(card, game, review, { showOwnerActions, compact });
  return card;
}

export function initReviewList(container, { getGame, showOwnerActions, onHelpfulChange, onError, onEdit, onDelete } = {}) {
  const expandedReviews = new Set();

  function getAction(id, action) {
    const card = container.querySelector('[data-review-id="' + CSS.escape(id) + '"]');
    return card?.querySelector('[data-review-action="' + action + '"]');
  }

  container.addEventListener('click', (event) => {
    const button = event.target.closest('[data-review-action]');
    if (!button || button.closest('[hidden]')) return;
    const { reviewId } = button.closest('.review-card').dataset;
    switch (button.dataset.reviewAction) {
      case 'expand':
        if (button.getAttribute('aria-expanded') === 'true') expandedReviews.add(reviewId);
        else expandedReviews.delete(reviewId);
        break;
      case 'helpful':
        try {
          toggleHelpfulMark(reviewId);
        } catch (error) {
          onError?.(error);
          break;
        }
        onHelpfulChange?.();
        break;
      case 'edit':
        onEdit?.(reviewId);
        break;
      case 'delete':
        onDelete?.(reviewId, button);
        break;
    }
  });

  return {
    getAction,
    render(reviews, helpfulReviews) {
      const active = document.activeElement;
      const activeId = container.contains(active) && active.closest('.review-card')?.dataset.reviewId;
      const activeAction = active?.dataset.reviewAction;
      const marks = new Set(helpfulReviews);
      container.replaceChildren(...reviews.map((review) => createReviewCard(review, {
        isHelpful: marks.has(review.id),
        expanded: expandedReviews.has(review.id),
        game: getGame?.(review.gameId),
        showOwnerActions,
      })));
      if (activeId && activeAction) {
        const button = getAction(activeId, activeAction);
        if (button && !button.closest('[hidden]')) button.focus({ preventScroll: true });
      }
    },
  };
}
