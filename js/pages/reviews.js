import { renderHeader } from '../components/header.js';
import { renderFooter } from '../components/footer.js';
import { initReviewList } from '../components/review-card.js';
import { loadUserData } from '../core/storage.js';
import {
  filterReviewsByRating, formatNumber, getGameById, getReviews, pluralize, sortReviews,
} from '../core/utils.js';

function initReviews() {
  const search = document.getElementById('reviews-search');
  const clear = document.getElementById('reviews-clear');
  const filter = document.getElementById('reviews-filter');
  const sort = document.getElementById('reviews-sort');
  const count = document.getElementById('reviews-count');
  const empty = document.getElementById('reviews-empty');
  const errorMessage = document.getElementById('reviews-error');
  let userData;
  let reviews;

  const reviewList = initReviewList(document.getElementById('reviews-list'), {
    getGame: getGameById,
    onHelpfulChange: refreshReviews,
    onError(error) {
      errorMessage.textContent = error.message;
    },
  });

  function renderReviews() {
    const query = search.value.trim().toLowerCase();
    const matching = reviews.filter(({ gameTitle }) => gameTitle.includes(query));
    const results = sortReviews(filterReviewsByRating(matching, filter.value), sort.value);
    const total = results.length;

    clear.hidden = search.value.length === 0;
    empty.hidden = total > 0;
    const countText = formatNumber(total) + ' ' + pluralize(total, 'обзор', 'обзора', 'обзоров');
    if (count.textContent !== countText) count.textContent = countText;
    errorMessage.textContent = '';
    reviewList.render(results, userData.helpfulReviews);
  }

  function refreshReviews() {
    userData = loadUserData();
    reviews = getReviews(null, userData).map((review) => ({
      ...review,
      gameTitle: getGameById(review.gameId)?.title.toLowerCase() ?? '',
    }));
    renderReviews();
  }

  function clearSearch() {
    search.value = '';
    search.focus();
    renderReviews();
  }

  document.getElementById('reviews-search-form').addEventListener('submit', (event) => event.preventDefault());
  search.addEventListener('input', renderReviews);
  filter.addEventListener('change', renderReviews);
  sort.addEventListener('change', renderReviews);
  clear.addEventListener('click', clearSearch);
  for (const button of document.querySelectorAll('[data-reset-reviews]')) {
    button.addEventListener('click', () => {
      filter.value = 'all';
      clearSearch();
    });
  }

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshReviews();
  });
  refreshReviews();
}

renderHeader();
renderFooter();
initReviews();
