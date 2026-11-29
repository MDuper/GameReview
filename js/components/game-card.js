import { formatRating, getRatingCategory } from '../core/ratings.js';
import { formatNumber, getGenreName, getPlatformName, pluralize } from '../core/utils.js';

const compactPlatformNames = {
  playstation: 'PS',
  switch: 'Switch',
  'switch-2': 'Switch 2',
};

const template = document.createElement('template');
template.innerHTML = `
  <article class="game-card">
    <a class="game-card__link">
      <div class="game-card__poster">
        <img class="game-card__image" alt="" decoding="async">
        <span class="game-card__rating">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="m12 2 3 6.2 6.8 1-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8-4.9-4.8 6.8-1L12 2Z"/>
          </svg>
          <span class="visually-hidden">Средний рейтинг </span>
          <span class="game-card__rating-value"></span>
        </span>
      </div>
      <div class="game-card__body">
        <p class="game-card__year"></p>
        <h2 class="game-card__title"></h2>
        <p class="game-card__genres"></p>
        <p class="game-card__developer"></p>
        <p class="game-card__description"></p>
        <ul class="game-card__platforms" aria-label="Платформы"></ul>
        <p class="game-card__votes"></p>
      </div>
    </a>
    <button class="icon-button game-card__favorite" type="button">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
        stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>
    </button>
  </article>
`;

export function updateGameCardFavorite(button, isFavorite) {
  button.setAttribute('aria-pressed', String(isFavorite));
  button.title = isFavorite ? 'Убрать из избранного' : 'Добавить в избранное';
}

export function createGameCard(game, { average, voteCount, isFavorite = false, headingLevel = 2 } = {}) {
  const card = template.content.firstElementChild.cloneNode(true);
  let title = card.querySelector('.game-card__title');
  if (headingLevel === 3) {
    const heading = document.createElement('h3');
    heading.className = title.className;
    title.replaceWith(heading);
    title = heading;
  }
  title.id = 'game-title-' + game.id;
  title.textContent = game.title;

  const link = card.querySelector('.game-card__link');
  link.href = './game.html?' + new URLSearchParams({ id: game.id });
  link.setAttribute('aria-labelledby', title.id);

  const image = card.querySelector('.game-card__image');
  if (game.cover) {
    image.src = game.cover;
  } else {
    image.hidden = true;
  }

  const rating = card.querySelector('.game-card__rating');
  const category = getRatingCategory(average);
  if (category) rating.classList.add('game-card__rating--' + category);
  rating.querySelector('.game-card__rating-value').textContent = formatRating(average);

  card.querySelector('.game-card__year').textContent = game.releaseDate.slice(0, 4);
  card.querySelector('.game-card__genres').textContent = game.genres.map(getGenreName).join(' · ');
  card.querySelector('.game-card__developer').textContent = game.developer;
  card.querySelector('.game-card__description').textContent = game.description;
  card.querySelector('.game-card__votes').textContent =
    formatNumber(voteCount) + ' ' + pluralize(voteCount, 'оценка', 'оценки', 'оценок');

  const platforms = card.querySelector('.game-card__platforms');
  for (const id of game.platforms) {
    const label = getPlatformName(id);
    const item = document.createElement('li');
    const compact = document.createElement('span');
    const full = document.createElement('span');
    compact.className = 'game-card__platform-compact';
    compact.textContent = compactPlatformNames[id] ?? label;
    compact.title = label;
    full.className = 'game-card__platform-full';
    full.textContent = label;
    item.append(compact, full);
    platforms.append(item);
  }

  const favorite = card.querySelector('.game-card__favorite');
  favorite.dataset.favoriteGame = game.id;
  favorite.setAttribute('aria-label', 'Избранное — ' + game.title);
  updateGameCardFavorite(favorite, isFavorite);
  return card;
}
