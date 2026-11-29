export const brandLink = '<a class="brand" href="./index.html">Game<span>Review</span></a>';

export const navigation = [
  { page: 'home', href: './index.html', label: 'Главная' },
  { page: 'catalog', href: './catalog.html', label: 'Каталог' },
  { page: 'collections', href: './collections.html', label: 'Подборки' },
  { page: 'reviews', href: './reviews.html', label: 'Обзоры' },
  { page: 'profile', href: './profile.html', label: 'Мой профиль' },
];

const profile = navigation[navigation.length - 1];

export function navigationItem({ page, href, label }, currentPage) {
  let current = '';

  if (page === currentPage) {
    current = ' aria-current="page"';
  } else if (page === 'catalog' && currentPage === 'game') {
    current = ' aria-current="location"';
  }

  return `<li><a href="${href}"${current}>${label}</a></li>`;
}

export function renderHeader() {
  const header = document.querySelector('#site-header');
  const currentPage = document.body.dataset.page;
  const links = navigation
    .slice(0, -1)
    .map((item) => navigationItem(item, currentPage))
    .join('');
  const currentProfile = currentPage === profile.page ? ' aria-current="page"' : '';

  header.innerHTML = `
    <a class="button button--secondary skip-link" href="#main-content">Перейти к содержимому</a>
    <div class="container site-header__inner">
      ${brandLink}
      <button class="icon-button site-header__toggle" type="button" aria-label="Открыть меню"
        aria-expanded="false" aria-controls="site-navigation">
        <svg class="menu-icon" width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16"/>
        </svg>
        <svg class="close-icon" width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18"/>
        </svg>
      </button>
      <nav class="site-nav" id="site-navigation" aria-label="Основная навигация">
        <ul class="site-nav__list">${links}</ul>
      </nav>
      <a class="icon-button site-header__profile" href="${profile.href}" aria-label="${profile.label}"${currentProfile}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="8" r="3.25"/>
          <path d="M5.5 20v-1.5a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4V20"/>
        </svg>
      </a>
    </div>
  `;

  const toggle = header.querySelector('.site-header__toggle');
  const menu = header.querySelector('#site-navigation');
  const mobileViewport = window.matchMedia('(max-width: 48rem)');

  function setMenuOpen(isOpen) {
    menu.classList.toggle('site-nav--open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
  }

  toggle.addEventListener('click', () => {
    setMenuOpen(toggle.getAttribute('aria-expanded') === 'false');
  });

  header.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      toggle.focus();
    }
  });

  mobileViewport.addEventListener('change', () => setMenuOpen(false));
}
