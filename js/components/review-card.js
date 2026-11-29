import { formatRating, getRatingCategory } from '../core/ratings.js';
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

export function createReviewCard(review, { isHelpful = false, expanded = false } = {}) {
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
  if (characters.length > previewLength) {
    const disclosure = get('[data-review-action="expand"]');
    const preview = characters.slice(0, previewLength).join('').trimEnd() + '…';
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

  const helpful = get('[data-review-action="helpful"]');
  helpful.hidden = review.isPersonal;
  helpful.setAttribute('aria-pressed', String(isHelpful));
  get('.review-card__count').textContent = formatNumber(review.helpfulCount);
  get('.review-card__own').hidden = !review.isPersonal;
  get('.review-card__owner-actions').hidden = !review.isPersonal;
  const ownerCount = get('.review-card__owner-count');
  if (review.isPersonal) {
    const count = review.helpfulCount;
    ownerCount.textContent = formatNumber(count) + ' ' +
      pluralize(count, 'отметка', 'отметки', 'отметок') + ' полезности';
    ownerCount.hidden = false;
  }
  return card;
}
