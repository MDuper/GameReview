import { brandLink, navigation, navigationItem } from './header.js';

export function renderFooter() {
  const footer = document.querySelector('#site-footer');
  const currentPage = document.body.dataset.page;
  const links = navigation.map((item) => navigationItem(item, currentPage)).join('');

  footer.innerHTML = `
    <div class="container site-footer__inner">
      <div class="site-footer__main">
        <div class="site-footer__about">
          ${brandLink}
          <p>Интернет-ресурс обзоров и оценивания компьютерных игр.</p>
        </div>
        <div class="site-footer__controls">
          <nav aria-label="Навигация в подвале">
            <ul class="site-footer__nav">${links}</ul>
          </nav>
          <button class="icon-button" type="button" aria-label="Вернуться наверх" title="Вернуться наверх">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 19V5m-6 6 6-6 6 6"/>
            </svg>
          </button>
        </div>
      </div>
      <div class="site-footer__bottom">
        <p>© 2026 GameReview. Учебный проект</p>
        <p>Исходные рейтинги и обзоры — демонстрационные данные.</p>
      </div>
    </div>
  `;

  footer.querySelector('button').addEventListener('click', () => {
    document.querySelector('.site-header .brand').focus({ preventScroll: true });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  });
}
