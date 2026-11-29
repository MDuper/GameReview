import { collectionCategoryNames } from '../data/collections.js';
import { formatNumber, pluralize } from '../core/utils.js';

const template = document.createElement('template');
template.innerHTML = `
  <a class="collection-card">
    <div class="collection-card__media">
      <img alt="" loading="lazy" decoding="async">
    </div>
    <div class="collection-card__body">
      <p class="collection-card__meta">
        <span class="collection-card__category"></span>
        <span class="collection-card__count"></span>
      </p>
      <h2 class="collection-card__title"></h2>
      <p class="collection-card__description"></p>
      <span class="collection-card__action" aria-hidden="true">
        Открыть подборку
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 12h14m-6-6 6 6-6 6"/>
        </svg>
      </span>
    </div>
  </a>
`;

export function formatCollectionSize(size) {
  return formatNumber(size) + ' ' + pluralize(size, 'игра', 'игры', 'игр');
}

export function createCollectionCard(collection, { headingLevel = 2 } = {}) {
  const card = template.content.firstElementChild.cloneNode(true);
  card.href = './collections.html?' + new URLSearchParams({ id: collection.id });
  card.setAttribute('aria-label', collection.title);

  const image = card.querySelector('img');
  if (collection.cover) image.src = collection.cover;
  else image.hidden = true;

  const title = card.querySelector('.collection-card__title');
  if (headingLevel === 3) {
    const heading = document.createElement('h3');
    heading.className = title.className;
    heading.textContent = collection.title;
    title.replaceWith(heading);
  } else {
    title.textContent = collection.title;
  }

  card.querySelector('.collection-card__category').textContent = collectionCategoryNames[collection.category];
  card.querySelector('.collection-card__count').textContent = formatCollectionSize(collection.games.length);
  card.querySelector('.collection-card__description').textContent = collection.description;
  return card;
}
