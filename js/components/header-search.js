import { games } from '../data/games.js';
import { formatRating, getGameRatingSummary, getRatingCategory } from '../core/ratings.js';
import { loadUserData } from '../core/storage.js';
import { matchesGameTitle, normalizeGameQuery, pluralize } from '../core/utils.js';

function createResult(game, score) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'site-search__result';
  link.href = './game.html?' + new URLSearchParams({ id: game.id });

  const cover = document.createElement('span');
  cover.className = 'site-search__cover';
  if (game.cover) {
    const image = document.createElement('img');
    image.src = game.cover;
    image.alt = '';
    image.decoding = 'async';
    cover.append(image);
  }

  const info = document.createElement('span');
  const title = document.createElement('strong');
  title.textContent = game.title;
  const year = document.createElement('span');
  year.className = 'site-search__year';
  year.textContent = game.releaseDate.slice(0, 4);
  info.append(title, year);

  const { average } = getGameRatingSummary(game, score);
  const rating = document.createElement('span');
  rating.className = 'site-search__rating';
  rating.dataset.ratingCategory = getRatingCategory(average) ?? '';
  rating.textContent = formatRating(average);
  const ratingLabel = document.createElement('span');
  ratingLabel.className = 'visually-hidden';
  ratingLabel.textContent = 'Рейтинг: ';
  rating.prepend(ratingLabel);

  link.append(cover, info, rating);
  item.append(link);
  return item;
}

function catalogUrl(query) {
  return './catalog.html?' + new URLSearchParams({ q: query });
}

export function initHeaderSearch(root, onOpen) {
  const toggle = root.querySelector('.site-search__toggle');
  const panel = root.querySelector('.site-search__panel');
  const form = root.querySelector('form');
  const input = root.querySelector('input');
  const clear = root.querySelector('.site-search__clear');
  const results = root.querySelector('.site-search__results');
  const list = root.querySelector('.site-search__list');
  const status = root.querySelector('.site-search__status');
  const all = root.querySelector('.site-search__all');

  function renderResults() {
    const query = normalizeGameQuery(input.value);
    clear.hidden = input.value === '';
    results.hidden = query === '';
    if (!query) {
      list.replaceChildren();
      status.textContent = '';
      return;
    }

    const matches = games.filter((game) => matchesGameTitle(game, query)).slice(0, 5);
    const scores = new Map(loadUserData().ratings.map(({ gameId, score }) => [gameId, score]));
    list.replaceChildren(...matches.map((game) => createResult(game, scores.get(game.id))));
    list.hidden = matches.length === 0;
    status.classList.toggle('visually-hidden', matches.length > 0);
    status.textContent = matches.length ?
      'Подсказки: ' + matches.length + ' ' + pluralize(matches.length, 'игра', 'игры', 'игр') : 'Игры не найдены';
    all.href = catalogUrl(input.value.trim());
  }

  function close() {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  toggle.addEventListener('click', () => {
    if (!panel.hidden) {
      close();
      return;
    }
    onOpen();
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    renderResults();
    input.focus();
  });

  input.addEventListener('input', renderResults);
  clear.addEventListener('click', () => {
    input.value = '';
    renderResults();
    input.focus();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) return;
    close();
    window.location.assign(catalogUrl(query));
  });

  results.addEventListener('click', (event) => {
    if (event.target.closest('a')) close();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!panel.hidden && !root.contains(event.target)) close();
  });
  root.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !root.contains(event.relatedTarget)) close();
  });

  root.addEventListener('keydown', (event) => {
    if (panel.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      toggle.focus();
      return;
    }
    if (results.hidden || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    const links = [...results.querySelectorAll('a[href]')];
    const index = links.indexOf(event.target);
    if (event.target !== input && index < 0) return;
    event.preventDefault();
    if (event.target === input) {
      (event.key === 'ArrowDown' ? links[0] : links.at(-1))?.focus();
    } else {
      (links[index + (event.key === 'ArrowDown' ? 1 : -1)] ?? input).focus();
    }
  });

  return close;
}
