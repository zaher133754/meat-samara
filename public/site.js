const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const menuButton = document.querySelector('[data-menu]');
const menu = document.getElementById('main-nav');

function setMenu(open) {
  menu.classList.toggle('is-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
}

menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') === 'false'));
menu.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menuButton.focus();
  }
});

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close-dialog]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

const searchDialog = document.getElementById('search-dialog');
const searchInput = searchDialog.querySelector('[data-search-input]');
const searchStatus = searchDialog.querySelector('[data-search-status]');
const searchResults = searchDialog.querySelector('[data-search-results]');
const searchLabels = { steak: 'Стейки', shashlik: 'Шашлык', burger: 'Бургеры', bbq: 'BBQ' };
const normalized = (text) => text.toLocaleLowerCase('ru').replaceAll('ё', 'е');
let searchIndex;

function resultLink(item) {
  const link = document.createElement('a');
  link.className = 'search-result';
  link.href = item.url;
  const image = document.createElement('img');
  image.src = '/assets/' + encodeURIComponent(item.image);
  image.alt = '';
  const copy = document.createElement('span');
  const title = document.createElement('strong');
  title.textContent = item.title;
  const label = document.createElement('small');
  label.textContent = [item.label || searchLabels[item.category], item.demo ? 'Пример обзора' : ''].filter(Boolean).join(' · ');
  copy.append(title, label);
  link.append(image, copy);
  return link;
}

async function updateSearch() {
  const query = normalized(searchInput.value.trim());
  searchResults.replaceChildren();
  if (!query) {
    searchStatus.textContent = '';
    return;
  }
  searchStatus.textContent = 'Ищем материалы…';
  searchIndex ??= fetch('/search.json').then((response) => {
    if (!response.ok) throw new Error('Search index unavailable');
    return response.json();
  });
  try {
    const items = await searchIndex;
    if (query !== normalized(searchInput.value.trim())) return;
    const words = query.split(/\s+/);
    const matches = items.filter((item) => {
      const haystack = normalized([item.title, item.summary, item.label, searchLabels[item.category]].filter(Boolean).join(' '));
      return words.every((word) => haystack.includes(word));
    }).slice(0, 12);
    searchStatus.textContent = matches.length ? `Найдено: ${matches.length}` : 'По этому запросу ничего не найдено.';
    searchResults.replaceChildren(...matches.map(resultLink));
  } catch {
    searchIndex = undefined;
    searchStatus.textContent = 'Поиск временно недоступен. Попробуйте ещё раз.';
  }
}

document.querySelector('[data-open-search]').addEventListener('click', () => {
  searchDialog.showModal();
  searchInput.focus();
});
searchInput.addEventListener('input', updateSearch);

for (const catalog of document.querySelectorAll('[data-catalog]')) {
  const grid = catalog.querySelector('[data-card-grid]');
  const cards = [...grid.querySelectorAll('[data-card]')];
  const filters = [...catalog.querySelectorAll('[data-filter]')];
  const sort = catalog.querySelector('[data-sort]');
  const limit = Number(catalog.dataset.limit) || Infinity;
  const status = catalog.querySelector('[data-catalog-status]');
  const empty = catalog.querySelector('[data-catalog-empty]');
  const params = new URLSearchParams(location.search);
  const urlCategory = params.get('category');
  let category = filters.some((button) => button.dataset.filter === urlCategory) ? urlCategory : 'all';
  if (sort && params.get('sort') === 'score') sort.value = 'score';

  function showCards(animate) {
    const ordered = [...cards].sort((a, b) => {
      const byIndex = Number(a.dataset.index) - Number(b.dataset.index);
      if (sort?.value === 'score') return Number(b.dataset.score) - Number(a.dataset.score) || byIndex;
      return byIndex;
    });
    const visible = new Set(ordered.filter((card) => category === 'all' || card.dataset.category === category).slice(0, limit));
    for (const card of ordered) {
      card.hidden = !visible.has(card);
      grid.append(card);
      if (animate && !card.hidden && !reducedMotion.matches) {
        card.getAnimations().forEach((animation) => animation.cancel());
        card.animate([{ opacity: .48, transform: 'translateY(7px)' }, { opacity: 1, transform: 'translateY(0)' }], {
          duration: 230, easing: 'ease-out'
        });
      }
    }
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.filter === category));
    empty.hidden = visible.size > 0;
    status.textContent = `Показано обзоров: ${visible.size}`;

    const allReviews = catalog.querySelector('.all-reviews');
    if (allReviews) allReviews.href = category === 'all' ? '/obzory/' : `/obzory/?category=${category}`;
    if (sort && animate) {
      const url = new URL(location.href);
      if (category === 'all') url.searchParams.delete('category');
      else url.searchParams.set('category', category);
      if (sort.value === 'date') url.searchParams.delete('sort');
      else url.searchParams.set('sort', sort.value);
      history.replaceState(null, '', url);
    }
  }

  for (const filter of filters) filter.addEventListener('click', () => {
    category = filter.dataset.filter;
    showCards(true);
  });
  sort?.addEventListener('change', () => showCards(true));
  showCards(false);
}

const rail = document.querySelector('[data-guest-rail]');
if (rail) {
  const figures = [...rail.children];
  for (let index = figures.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [figures[index], figures[swap]] = [figures[swap], figures[index]];
  }
  rail.append(...figures);

  const steps = [...document.querySelectorAll('[data-rail-step]')];
  function updateRailControls() {
    const max = rail.scrollWidth - rail.clientWidth;
    for (const step of steps) {
      step.disabled = Number(step.dataset.railStep) < 0 ? rail.scrollLeft <= 1 : rail.scrollLeft >= max - 1;
    }
  }
  for (const step of steps) step.addEventListener('click', () => {
    const gap = Number.parseFloat(getComputedStyle(rail).columnGap);
    rail.scrollBy({
      left: Number(step.dataset.railStep) * (figures[0].offsetWidth + gap),
      behavior: reducedMotion.matches ? 'instant' : 'smooth'
    });
  });
  rail.addEventListener('scroll', updateRailControls, { passive: true });
  new ResizeObserver(updateRailControls).observe(rail);
}

const photoDialog = document.getElementById('photo-dialog');
const photoImage = photoDialog.querySelector('[data-photo-image]');
const photoCaption = photoDialog.querySelector('[data-photo-caption]');
const photoCount = photoDialog.querySelector('[data-photo-count]');
const photoButtons = [...document.querySelectorAll('[data-gallery-photo]')];
let activePhoto = 0;

function showPhoto(index) {
  if (!photoButtons.length) return;
  activePhoto = (index + photoButtons.length) % photoButtons.length;
  const selected = photoButtons[activePhoto];
  const thumbnail = selected.querySelector('img');
  photoImage.src = thumbnail.src;
  photoImage.alt = thumbnail.alt;
  photoCaption.textContent = selected.dataset.caption;
  photoCount.textContent = `${activePhoto + 1} из ${photoButtons.length}`;
}

photoButtons.forEach((button, index) => button.addEventListener('click', () => {
  showPhoto(index);
  photoDialog.showModal();
}));
photoDialog.querySelector('[data-prev-photo]').addEventListener('click', () => showPhoto(activePhoto - 1));
photoDialog.querySelector('[data-next-photo]').addEventListener('click', () => showPhoto(activePhoto + 1));
photoDialog.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') showPhoto(activePhoto - 1);
  if (event.key === 'ArrowRight') showPhoto(activePhoto + 1);
});

const metrikaCounter = Number(document.documentElement.dataset.metrikaCounter);
function reportGoal(goal) {
  if (metrikaCounter && typeof window.ym === 'function') window.ym(metrikaCounter, 'reachGoal', goal);
}

const articleText = document.querySelector('[data-article-text]');
if (articleText && metrikaCounter) {
  reportGoal('article_view');
  const trackReading = () => {
    const { top, height } = articleText.getBoundingClientRect();
    if (height && top + height * 0.75 <= window.innerHeight) {
      window.removeEventListener('scroll', trackReading);
      reportGoal('article_scroll_75');
    }
  };
  window.addEventListener('scroll', trackReading, { passive: true });
}

const contactDialog = document.getElementById('contact-dialog');
const feedback = contactDialog.querySelector('[data-feedback]');
document.querySelector('[data-open-contact]').addEventListener('click', () => {
  contactDialog.showModal();
  if (feedback) reportGoal('editorial_contact_open');
});
feedback?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = feedback.querySelector('[data-feedback-status]');
  const submit = feedback.querySelector('[type="submit"]');
  submit.disabled = true;
  status.textContent = 'Отправляем…';
  try {
    const response = await fetch(feedback.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(feedback)))
    });
    if (response.status === 429) {
      status.textContent = 'Слишком много сообщений. Попробуйте через несколько минут.';
      return;
    }
    if (response.status === 400) {
      status.textContent = 'Проверьте почту и длину сообщения.';
      return;
    }
    if (response.status === 503) {
      status.textContent = 'Форма временно недоступна. Попробуйте позже.';
      return;
    }
    if (!response.ok) throw new Error('Unable to send feedback');
    if (!feedback.elements.namedItem('website').value) reportGoal('editorial_contact_sent');
    feedback.reset();
    status.textContent = 'Спасибо! Сообщение отправлено.';
  } catch {
    status.textContent = 'Отправить сообщение не удалось. Попробуйте позже.';
  } finally {
    submit.disabled = false;
  }
});
