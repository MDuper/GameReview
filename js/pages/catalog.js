import { createGameCard, updateGameCardFavorite } from '../components/game-card.js';
import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { games, genreNames, platformNames, modeNames } from '../data/games.js';
import { formatRating, getGameRatingSummary } from '../core/ratings.js';
import { addFavorite, loadUserData, removeFavorite, setCatalogView } from '../core/storage.js';
import { formatNumber, matchesGameTitle, normalizeGameQuery, pluralize } from '../core/utils.js';

const PAGE_SIZE = 12;
const filterGroups = { genres: genreNames, platforms: platformNames, modes: modeNames };

const gamesList = document.querySelector('#catalog-games');
const searchInput = document.querySelector('#catalog-search');
const clearSearch = document.querySelector('#catalog-search-clear');
const sortInput = document.querySelector('#catalog-sort');
const viewButtons = [...document.querySelectorAll('[data-view-option]')];
const count = document.querySelector('#catalog-count');
const toolbar = document.querySelector('#catalog-toolbar');
const empty = document.querySelector('#catalog-empty');
const pagination = document.querySelector('#catalog-pagination');
const feedback = document.querySelector('#catalog-feedback');
const activeFilters = document.querySelector('#catalog-active');
const filterCount = document.querySelector('#catalog-filter-count');
const filtersForm = document.querySelector('#catalog-filters');
const sidebar = document.querySelector('#catalog-sidebar');
const dialog = document.querySelector('#catalog-filter-dialog');
const openFilters = document.querySelector('#catalog-open-filters');
const desktop = window.matchMedia('(min-width: 1024px)');

const years = [...new Set(games.map(({ releaseDate }) => Number(releaseDate.slice(0, 4))))].sort((a, b) => a - b);
const bounds = { year: [years[0], years.at(-1)], rating: [1, 10] };
const rangeControls = {
  year: [filtersForm.elements.yearMin, filtersForm.elements.yearMax],
  rating: [filtersForm.elements.ratingMin, filtersForm.elements.ratingMax],
};
const ratingOutputs = [
  document.querySelector('#catalog-rating-min'),
  document.querySelector('#catalog-rating-max'),
];

const parameters = new URLSearchParams(window.location.search);
const userData = loadUserData();
const state = {
  query: parameters.get('q') ?? '',
  sort: 'popular',
  view: userData.preferences.catalogView,
  page: 1,
  genres: new Set(parameters.getAll('genre').filter((id) => Object.hasOwn(genreNames, id))),
  platforms: new Set(),
  modes: new Set(),
  year: [...bounds.year],
  rating: [...bounds.rating],
  favorites: new Set(userData.favorites.map(({ gameId }) => gameId)),
};
let catalogGames = getCatalogGames(userData.ratings);

function getCatalogGames(ratings) {
  const personalScores = new Map(ratings.map(({ gameId, score }) => [gameId, score]));
  return games.map((game) => ({
    game,
    year: Number(game.releaseDate.slice(0, 4)),
    ...getGameRatingSummary(game, personalScores.get(game.id)),
  }));
}

function hasActiveRange(key) {
  return state[key].some((value, index) => value !== bounds[key][index]);
}

function inRange(value, [min, max]) {
  return value !== null && value >= min && value <= max;
}

function filterGames(entries) {
  const query = normalizeGameQuery(state.query);
  return entries.filter(({ game, year, average }) => {
    if (!matchesGameTitle(game, query) || !inRange(year, state.year)) return false;
    if (hasActiveRange('rating') && !inRange(average, state.rating)) return false;
    // Внутри группы достаточно одного совпадения, а пройти должны все группы.
    return Object.keys(filterGroups).every((group) =>
      state[group].size === 0 || game[group].some((id) => state[group].has(id)));
  });
}

const titles = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
function compareTitles(a, b) {
  return titles.compare(a.game.title, b.game.title);
}

const sorters = {
  popular: (a, b) => b.voteCount - a.voteCount,
  'rating-high': (a, b) => (b.average ?? -1) - (a.average ?? -1),
  'rating-low': (a, b) => (a.average ?? 11) - (b.average ?? 11),
  newest: (a, b) => b.game.releaseDate.localeCompare(a.game.releaseDate),
  oldest: (a, b) => a.game.releaseDate.localeCompare(b.game.releaseDate),
  'title-asc': compareTitles,
  'title-desc': (a, b) => compareTitles(b, a),
};

function sortGames(entries) {
  const compare = sorters[state.sort];
  return [...entries].sort((a, b) =>
    compare(a, b) || compareTitles(a, b) || a.game.id.localeCompare(b.game.id));
}

function setupFilterOptions() {
  for (const [group, labels] of Object.entries(filterGroups)) {
    const options = filtersForm.querySelector('[data-filter-options="' + group + '"]');
    for (const [id, caption] of Object.entries(labels)) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = group;
      input.value = id;
      const text = document.createElement('span');
      text.textContent = caption;
      label.append(input, text);
      options.append(label);
    }
  }

  for (const select of rangeControls.year) {
    select.append(...years.map((year) => new Option(String(year), String(year))));
  }
}

function syncFilterControls() {
  for (const input of filtersForm.querySelectorAll('input[type="checkbox"]')) {
    input.checked = state[input.name].has(input.value);
  }
  for (const [key, controls] of Object.entries(rangeControls)) {
    for (const [index, input] of controls.entries()) input.value = state[key][index];
  }
  for (const [index, output] of ratingOutputs.entries()) {
    output.value = formatRating(state.rating[index]);
  }
}

function createFilterChip(group, label, value = '') {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.className = 'catalog-chip';
  button.type = 'button';
  button.dataset.filterGroup = group;
  button.dataset.filterValue = value;
  button.setAttribute('aria-label', 'Убрать фильтр «' + label + '»');
  button.textContent = label;

  const cross = document.createElement('span');
  cross.textContent = '×';
  cross.setAttribute('aria-hidden', 'true');
  button.append(cross);
  item.append(button);
  return item;
}

function renderActiveFilters() {
  const chips = [];
  for (const [group, labels] of Object.entries(filterGroups)) {
    for (const id of state[group]) chips.push(createFilterChip(group, labels[id], id));
  }
  if (hasActiveRange('year')) {
    const [min, max] = state.year;
    chips.push(createFilterChip('year', 'Год ' + (min === max ? min : min + '–' + max)));
  }
  if (hasActiveRange('rating')) {
    chips.push(createFilterChip('rating', 'Рейтинг ' + state.rating.map(formatRating).join('–')));
  }
  activeFilters.replaceChildren(...chips);
  activeFilters.hidden = chips.length === 0;
  filterCount.textContent = String(chips.length);
  filterCount.hidden = chips.length === 0;
  openFilters.setAttribute('aria-label', chips.length ? 'Фильтры, выбрано ' + chips.length : 'Фильтры');
}

function pageButton(caption, label, page, disabled = false, current = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button--secondary catalog-page-button';
  button.textContent = caption;
  button.setAttribute('aria-label', label);
  button.dataset.page = page;
  button.disabled = disabled;
  if (current) button.setAttribute('aria-current', 'page');
  return button;
}

function renderPagination(pageCount) {
  pagination.hidden = pageCount <= 1;
  if (pagination.hidden) {
    pagination.replaceChildren();
    return;
  }
  const buttons = [pageButton('‹', 'Предыдущая страница', state.page - 1, state.page === 1)];
  for (let page = 1; page <= pageCount; page++) {
    buttons.push(pageButton(String(page), 'Страница ' + page, page, false, page === state.page));
  }
  buttons.push(pageButton('›', 'Следующая страница', state.page + 1, state.page === pageCount));
  pagination.replaceChildren(...buttons);
}

function renderResults() {
  const entries = sortGames(filterGames(catalogGames));
  const total = entries.length;
  const pageCount = Math.ceil(total / PAGE_SIZE);
  state.page = Math.min(state.page, Math.max(1, pageCount));
  const start = (state.page - 1) * PAGE_SIZE;

  count.textContent = 'Найдено ' + formatNumber(total) + ' ' + pluralize(total, 'игра', 'игры', 'игр');
  empty.hidden = total > 0;
  gamesList.hidden = total === 0;
  gamesList.replaceChildren(...entries.slice(start, start + PAGE_SIZE).map(({ game, average, voteCount }) => {
    const item = document.createElement('li');
    item.append(createGameCard(game, { average, voteCount, isFavorite: state.favorites.has(game.id) }));
    return item;
  }));
  renderPagination(pageCount);
}

function renderView() {
  gamesList.dataset.view = state.view;
  for (const button of viewButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.viewOption === state.view));
  }
}

function syncSearchUrl() {
  const url = new URL(window.location.href);
  const query = state.query.trim();
  if (query) url.searchParams.set('q', query);
  else url.searchParams.delete('q');

  url.searchParams.delete('genre');
  for (const id of state.genres) url.searchParams.append('genre', id);
  if (state.sort === 'popular') url.searchParams.delete('sort');
  else url.searchParams.set('sort', state.sort);
  if (url.href !== window.location.href) history.replaceState(history.state, '', url);
}

function refreshFilters() {
  state.page = 1;
  syncFilterControls();
  renderActiveFilters();
  renderResults();
}

function setSearch(query) {
  state.query = query;
  clearSearch.hidden = query === '';
  state.page = 1;
  syncSearchUrl();
  renderResults();
}

function resetFilters() {
  state.query = '';
  searchInput.value = '';
  clearSearch.hidden = true;
  for (const group of Object.keys(filterGroups)) state[group].clear();
  state.year = [...bounds.year];
  state.rating = [...bounds.rating];
  syncSearchUrl();
  refreshFilters();
}

function changeRange(key, index) {
  const value = Number(rangeControls[key][index].value);
  const range = state[key];
  range[index] = value;
  if (range[0] > range[1]) range[1 - index] = value;
  refreshFilters();
}

function showFeedback(message = '') {
  feedback.hidden = message === '';
  feedback.textContent = message;
}

function changeView(view) {
  if (state.view === view) return;
  state.view = view;
  renderView();
  showFeedback();
  try {
    setCatalogView(view);
  } catch {
    showFeedback('Вид изменён на этой странице. Сохранить настройку не удалось.');
  }
}

function toggleFavorite(button) {
  const gameId = button.dataset.favoriteGame;
  const shouldSave = !state.favorites.has(gameId);
  showFeedback();
  try {
    if (shouldSave) addFavorite(gameId);
    else removeFavorite(gameId);
  } catch {
    showFeedback('Не удалось изменить избранное. Проверьте доступ к хранилищу браузера.');
    return;
  }
  if (shouldSave) state.favorites.add(gameId);
  else state.favorites.delete(gameId);
  updateGameCardFavorite(button, shouldSave);
}

function placeFilterPanel() {
  if (desktop.matches) {
    if (dialog.open) dialog.close();
    sidebar.append(filtersForm);
  } else {
    dialog.append(filtersForm);
  }
}

function setupDrawer() {
  placeFilterPanel();
  desktop.addEventListener('change', placeFilterPanel);
  openFilters.addEventListener('click', () => {
    if (desktop.matches || dialog.open) return;
    dialog.showModal();
    openFilters.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('catalog-drawer-open');
  });
  document.querySelector('#catalog-close-filters').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    openFilters.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('catalog-drawer-open');
    if (!desktop.matches) openFilters.focus({ preventScroll: true });
  });
}

function setupEvents() {
  document.querySelector('#catalog-search-form').addEventListener('submit', (event) => event.preventDefault());
  searchInput.addEventListener('input', () => setSearch(searchInput.value));
  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    setSearch('');
    searchInput.focus();
  });

  filtersForm.addEventListener('submit', (event) => event.preventDefault());
  filtersForm.addEventListener('change', ({ target }) => {
    if (target.type !== 'checkbox') return;
    const group = state[target.name];
    if (target.checked) group.add(target.value);
    else group.delete(target.value);
    if (target.name === 'genres') syncSearchUrl();
    refreshFilters();
  });
  for (const [key, controls] of Object.entries(rangeControls)) {
    const eventName = key === 'rating' ? 'input' : 'change';
    controls.forEach((input, index) => input.addEventListener(eventName, () => changeRange(key, index)));
  }
  for (const button of document.querySelectorAll('[data-reset-filters]')) {
    button.addEventListener('click', () => {
      resetFilters();
      if (!dialog.open && empty.contains(button)) searchInput.focus();
    });
  }
  activeFilters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter-group]');
    if (!button) return;
    const { filterGroup, filterValue } = button.dataset;
    if (Object.hasOwn(bounds, filterGroup)) state[filterGroup] = [...bounds[filterGroup]];
    else state[filterGroup].delete(filterValue);
    if (filterGroup === 'genres') syncSearchUrl();
    refreshFilters();
    (activeFilters.querySelector('button') ?? searchInput).focus();
  });

  sortInput.addEventListener('change', () => {
    state.sort = sortInput.value;
    state.page = 1;
    syncSearchUrl();
    renderResults();
  });
  for (const button of viewButtons) {
    button.addEventListener('click', () => changeView(button.dataset.viewOption));
  }
  gamesList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-favorite-game]');
    if (button) toggleFavorite(button);
  });
  pagination.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-page]');
    if (!button || button.disabled || Number(button.dataset.page) === state.page) return;
    state.page = Number(button.dataset.page);
    renderResults();
    count.focus({ preventScroll: true });
    toolbar.scrollIntoView({ block: 'start' });
  });
}

renderHeader();
renderFooter();
setupFilterOptions();
setupDrawer();
setupEvents();
searchInput.value = state.query;
clearSearch.hidden = state.query === '';
const initialSort = parameters.get('sort');
if (Object.hasOwn(sorters, initialSort)) state.sort = initialSort;
sortInput.value = state.sort;
renderView();
refreshFilters();
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  const { favorites, ratings } = loadUserData();
  state.favorites = new Set(favorites.map(({ gameId }) => gameId));
  catalogGames = getCatalogGames(ratings);
  renderResults();
});
