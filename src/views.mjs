const siteName = 'Мясное Самарское Медиа';
const slogan = 'Медиа о мясе, блюдах на углях и местах, где его готовят и любят';
const categories = {
  steak: 'Стейки', shashlik: 'Шашлык', burger: 'Бургеры', bbq: 'BBQ'
};
const sections = [
  ['/obzory/', 'Обзоры'], ['/podborki/', 'Подборки'], ['/novosti/', 'Новости'],
  ['/foto/', 'Фотографии'], ['/o-proekte/', 'О проекте']
];
const articleRoutes = { review: 'obzory', guide: 'podborki', news: 'novosti' };
const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const e = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => htmlEntities[char]);
const icon = (name) => {
  const paths = {
    search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.4 15.4 4.1 4.1"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    pin: '<path d="M18 10c0 4-6 10-6 10s-6-6-6-10a6 6 0 1 1 12 0Z"/><circle cx="12" cy="10" r="2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="m3 7 9 6 9-6"/>',
    chev: '<path d="m7 10 5 5 5-5"/>'
  };
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
};
const articleUrl = ({ type, slug }) => `/${articleRoutes[type]}/${slug}/`;
const label = (item) => item.label ?? categories[item.category];
const picture = (item, attrs = '') => `<img src="/assets/${e(item.image)}" alt="${e(item.alt)}"${item.poster ? ' class="article-poster"' : ''} ${attrs}>`;
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const displayDate = (date) => `<time datetime="${e(date)}">${dateFormat.format(new Date(date))}</time>`;
const scoreText = (score) => score.toFixed(1).replace('.', ',');

function brand() {
  return `<a class="brand" href="/" aria-label="${siteName} — главная"><span class="brand-mark" aria-hidden="true">М</span><span class="brand-name" aria-hidden="true">Мясное Самарское<br>Медиа</span></a>`;
}

function navLinks(route) {
  return sections.map(([href, text]) => `<a href="${href}"${route.startsWith(href) ? ' aria-current="true"' : ''}>${text}</a>`).join('');
}

function header(route) {
  return `<header class="topbar">
    <div class="wrap topbar-inner">
      ${brand()}
      <nav class="main-nav" id="main-nav" aria-label="Основная навигация">${navLinks(route)}</nav>
      <div class="header-actions">
        <button class="icon-button" type="button" data-open-search aria-label="Поиск">${icon('search')}</button>
        <button class="icon-button menu-button" type="button" data-menu aria-controls="main-nav" aria-expanded="false" aria-label="Меню">${icon('menu')}</button>
      </div>
    </div>
  </header>`;
}

function footer(route) {
  return `<footer class="footer">
    <div class="wrap">
      <div class="footer-body">
        <div>${brand()}<p>${slogan}.</p></div>
        <nav class="footer-nav" aria-label="Разделы сайта">${navLinks(route)}</nav>
        <div class="footer-contact">
          <h2>Есть что рассказать и что спросить?</h2>
          <button class="button button-light" type="button" data-open-contact>Связаться с редакцией ${icon('mail')}</button>
        </div>
      </div>
      <p class="footer-bottom">© Мясное Самарское Медиа</p>
    </div>
  </footer>`;
}

function dialogs(settings) {
  return `<dialog class="dialog search-dialog" id="search-dialog" aria-labelledby="search-title">
    <div class="dialog-top"><h2 id="search-title">Поиск по сайту</h2><button class="icon-button" type="button" data-close-dialog aria-label="Закрыть">${icon('close')}</button></div>
    <label class="search-field">${icon('search')}<input type="search" placeholder="Например, стейки или шашлык" aria-label="Что ищете?" data-search-input autofocus></label>
    <p class="status-text" data-search-status role="status"></p><div class="search-results" data-search-results></div>
  </dialog>
  <dialog class="dialog" id="contact-dialog" aria-labelledby="contact-title">
    <div class="dialog-top"><h2 id="contact-title">Написать в редакцию</h2><button class="icon-button" type="button" data-close-dialog aria-label="Закрыть">${icon('close')}</button></div>
    ${settings.preview ? '<p>Здесь открыт предварительный просмотр. Отправка через форму доступна в серверной версии сайта.</p>' : ''}
    ${settings.staticSite && !settings.preview && !settings.email ? '<p>На этой версии сайта отправка сообщений недоступна.</p>' : ''}
    ${settings.email ? `<p><a class="text-link" href="mailto:${e(settings.email)}">${e(settings.email)}</a></p>` : ''}
    ${settings.staticSite ? '' : `<form class="contact-form" data-feedback method="post" action="/api/feedback">
      <label>Имя<input name="name" autocomplete="name" maxlength="100" required autofocus></label>
      <label>Электронная почта<input type="email" name="email" autocomplete="email" maxlength="200" required></label>
      <label>Сообщение<textarea name="message" rows="5" minlength="10" maxlength="3000" required></textarea></label>
      <div class="trap" aria-hidden="true"><label>Сайт<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <p class="form-hint">Укажите почту, чтобы редакция могла ответить.</p>
      <button class="button button-red" type="submit">Отправить</button>
      <p class="status-text" data-feedback-status role="status"></p>
    </form>`}
  </dialog>
  <dialog class="dialog photo-dialog" id="photo-dialog" aria-label="Просмотр фотографии">
    <div class="dialog-top"><p data-photo-count></p><button class="icon-button" type="button" data-close-dialog aria-label="Закрыть">${icon('close')}</button></div>
    <figure><img data-photo-image alt=""><figcaption data-photo-caption></figcaption></figure>
    <div class="photo-controls"><button class="button button-light" type="button" data-prev-photo>Назад</button><button class="button button-light" type="button" data-next-photo>Далее</button></div>
  </dialog>`;
}

function structuredData(origin, canonical, article, image) {
  const organization = { '@type': 'Organization', '@id': `${origin}/#organization`, name: siteName, url: `${origin}/` };
  if (canonical === `${origin}/`) {
    return {
      '@context': 'https://schema.org',
      '@graph': [organization, { '@type': 'WebSite', '@id': `${origin}/#website`, url: canonical,
        name: siteName, inLanguage: 'ru-RU', publisher: { '@id': organization['@id'] } }]
    };
  }
  if (!article) return null;
  const articleBody = article.sections.flatMap(({ heading, text, steps, table }) => [
    heading, text, ...(steps ?? []), ...(table ? [...table.headers, ...table.rows.flat()] : [])
  ]).filter(Boolean).join('\n');
  const [section, sectionName] = sections.find(([href]) => href === `/${articleRoutes[article.type]}/`);
  const breadcrumb = [
    ['Главная', `${origin}/`], [sectionName, origin + section], [article.title, canonical]
  ];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': article.type === 'news' ? 'NewsArticle' : 'Article',
        '@id': `${canonical}#article`,
        headline: article.title, description: article.summary, datePublished: article.date,
        identifier: canonical, articleSection: sectionName, articleBody,
        ...(article.updateDate ? { dateModified: article.updateDate } : {}),
        author: organization, publisher: { '@id': organization['@id'] },
        image, inLanguage: 'ru-RU', mainEntityOfPage: canonical
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumb.map(([name, item], index) => ({ '@type': 'ListItem', position: index + 1, name, item }))
      }
    ]
  };
}

function metrikaTag(counter) {
  return `<script>
    if (location.origin === 'https://meatsamara.ru') {
      window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
      window.ym.l = Date.now();
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=${counter}';
      document.head.append(tag);
      window.ym(${counter}, 'init', { accurateTrackBounce: true, trackLinks: true });
    }
  </script>`;
}

export function page({ route, settings, title, description = slogan, cover, noindex, article }, body) {
  const pageTitle = title ? `${title} — ${siteName}` : `${siteName} — рецепты на углях и обзоры заведений Самары`;
  const canonical = !noindex && settings.indexable ? settings.origin + route : '';
  const image = canonical ? `${settings.origin}/assets/${encodeURIComponent(cover.image)}` : '';
  const structured = canonical ? structuredData(settings.origin, canonical, article, image) : null;
  const metrika = canonical && settings.origin === 'https://meatsamara.ru' ? 115165483 : null;

  return `<!doctype html>
<html lang="ru" prefix="og: https://ogp.me/ns#"${metrika ? ` data-metrika-counter="${metrika}"` : ''}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#ffffff">
  <title>${e(pageTitle)}</title>
  <meta name="description" content="${e(description)}">
  ${canonical ? `<link rel="canonical" href="${e(canonical)}">` : '<meta name="robots" content="noindex,follow">'}
  <meta property="og:type" content="${article ? 'article' : 'website'}">
  <meta property="og:site_name" content="${e(siteName)}">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:title" content="${e(pageTitle)}">
  <meta property="og:description" content="${e(description)}">
  ${canonical ? `<meta property="og:url" content="${e(canonical)}">
  <meta property="og:image" content="${e(image)}">
  <meta property="og:image:alt" content="${e(cover.alt)}">
  <meta name="twitter:card" content="summary_large_image">` : ''}
  ${structured ? `<script type="application/ld+json">${JSON.stringify(structured).replaceAll('<', '\\u003c')}</script>` : ''}
  <link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/site.css">
  ${metrika ? metrikaTag(metrika) : ''}
  <script src="/site.js" defer></script>
</head>
<body>
  <a class="skip-link" href="#main">К содержанию</a>
  ${header(route)}
  <main id="main">${body}</main>
  ${footer(route)}
  ${dialogs(settings)}
</body>
</html>`;
}

function hero(featured) {
  const headline = e(featured.title).replace('Самаре искать', 'Самаре<br>искать');
  return `<article class="hero">
    <a class="hero-link" href="${articleUrl(featured)}">
      ${picture(featured, 'fetchpriority="high"')}
      <div class="hero-copy">
        <span class="tag">${e(label(featured))}</span>
        <h2>${headline}</h2>
        <p>${e(featured.summary)}</p>
      </div>
    </a>
  </article>`;
}

function newsColumn(items) {
  return `<aside class="news-column" aria-labelledby="news-heading">
    <div class="news-heading"><h2 id="news-heading">Новости</h2><span class="news-line"></span></div>
    <div class="news-list">${items.map((item) => `<article class="news-item">
      <a href="${articleUrl(item)}">
        <div><p class="eyebrow">${e(label(item))}</p><h3>${e(item.title)}</h3></div>
        ${picture(item, 'loading="lazy" decoding="async"')}
      </a>
    </article>`).join('')}</div>
    <a class="text-link" href="/novosti/">Все новости</a>
  </aside>`;
}

function titleRow(title, action = '', id = '') {
  return `<div class="section-title"><h2${id ? ` id="${id}"` : ''}>${title}</h2>${action}</div>`;
}

function card(item, index = 0, hidden = false) {
  return `<article class="card" data-card data-category="${e(item.category)}" data-date="${e(item.date)}" data-score="${item.score ?? -1}" data-index="${index}"${hidden ? ' hidden' : ''}>
    <a href="${articleUrl(item)}" class="card-link">
      <div class="card-image">
        ${picture(item, 'loading="lazy" decoding="async"')}
        ${item.score != null ? `<span class="score" aria-label="${item.demo ? 'Пример оценки' : 'Оценка редакции'} ${scoreText(item.score)} из 10">${scoreText(item.score)}</span>` : ''}
      </div>
      <div class="card-copy">
        <div class="card-meta"><span class="eyebrow">${e(label(item))}</span>${item.demo ? '<span class="sample">Пример обзора</span>' : item.sponsored ? '<span class="sample">Партнёрский материал</span>' : ''}</div>
        <h3>${e(item.title)}</h3><p>${e(item.summary)}</p>
      </div>
    </a>
  </article>`;
}

function catalogBlock(items, isHome = false) {
  return `<div class="catalog-block" data-catalog${isHome ? ' data-limit="3"' : ''}>
      <div class="catalog-top">
        <div class="filters" role="group" aria-label="Тип кухни">
          ${[['all', 'Все'], ...Object.entries(categories)].map(([key, text]) => `<button class="filter" type="button" data-filter="${key}" aria-pressed="${key === 'all'}">${text}</button>`).join('')}
        </div>
        ${isHome ? '<a href="/obzory/" class="text-link all-reviews">Все обзоры</a>' : `<label class="sort"><span class="sr-only">Сортировка</span><select data-sort><option value="date">Сначала новые</option><option value="score">По оценке</option></select>${icon('chev')}</label>`}
      </div>
      <div class="card-grid" data-card-grid>${items.map((item, index) => card(item, index, isHome && index >= 3)).join('')}</div>
      <p class="empty-state" data-catalog-empty${items.length ? ' hidden' : ''}>В этой категории пока нет обзоров.</p>
      <p class="sr-only" data-catalog-status role="status"></p>
    </div>`;
}

function guestStrip(reviews) {
  return `<section class="guest-section" aria-labelledby="guests-heading">
    <div class="wrap">
      ${titleRow('Голоса гостей', reviews.length > 1 ? `<div class="rail-controls"><button class="button button-outline" data-rail-step="-1" type="button">Назад</button><button class="button button-outline" data-rail-step="1" type="button">Далее</button></div>` : '', 'guests-heading')}
      <p class="guest-intro">${reviews.length && reviews.every(({ demo }) => demo) ? 'Примеры того, как будут выглядеть отзывы из Яндекс Карт.' : 'Впечатления гостей о мясных заведениях.'}</p>
      ${reviews.length ? `<div class="guest-rail" data-guest-rail tabindex="0" aria-label="Отзывы гостей">${reviews.map((item) => `<figure class="guest-card">
        <blockquote>«${e(item.text)}»</blockquote>
        <figcaption><strong>${e(item.venue)}</strong><span>${item.demo ? 'Пример отзыва' : `<a href="${e(item.sourceUrl)}" rel="ugc noopener noreferrer">${e(item.sourceName || 'Источник отзыва')}</a>`}</span></figcaption>
      </figure>`).join('')}</div>` : '<p class="empty-state">Здесь появятся отзывы с прямыми ссылками на источники.</p>'}
    </div>
  </section>`;
}

function galleryGrid(items) {
  return `<div class="photo-grid">${items.map((item) => `<button type="button" class="photo-tile" data-gallery-photo data-caption="${e(item.caption)}" aria-label="Открыть фотографию «${e(item.caption)}»">
    ${picture(item, 'loading="lazy" decoding="async"')}<span>${e(item.caption)}</span>
  </button>`).join('')}</div>`;
}

export function home({ featured, sidebar, reviews, guestReviews, gallery, aboutContent }) {
  return `<div class="wrap">
    <section class="masthead" aria-labelledby="masthead-title">
      <div class="masthead-geography">${icon('pin')}<span>Самара</span></div>
      <h1 id="masthead-title">Мясное Самарское <em>Медиа</em></h1>
      <p>${slogan}</p>
    </section>
    <div class="front-grid">${hero(featured)}${newsColumn(sidebar)}</div>
    <section class="section reviews-section" aria-labelledby="reviews-heading">
      ${titleRow('Обзоры заведений', '', 'reviews-heading')}
      ${catalogBlock(reviews, true)}
    </section>
  </div>
  ${guestStrip(guestReviews)}
  <section class="wrap section gallery-section" aria-labelledby="gallery-heading">
    ${titleRow('Фотографии', '<a class="text-link" href="/foto/">Вся галерея</a>', 'gallery-heading')}
    ${galleryGrid(gallery)}
    <p class="photo-note">Иллюстрации к материалам</p>
  </section>
  <section class="about-band">
    <div class="wrap about-band-inner"><h2>О проекте</h2><p>${e(aboutContent.summary)}</p><a class="button button-outline" href="/o-proekte/">Больше о проекте</a></div>
  </section>`;
}

function subheading(title, description) {
  return `<header class="subheading"><div class="masthead-geography">${icon('pin')}<span>Самара</span></div><h1>${e(title)}</h1><p>${e(description)}</p></header>`;
}

export function catalog(reviews) {
  return `<div class="wrap subpage">
    ${subheading('Обзоры заведений', 'Мясные кафе, рестораны и гриль-бары Самары.')}
    ${catalogBlock(reviews)}
  </div>`;
}

export function listing(title, description, articles) {
  return `<div class="wrap subpage">${subheading(title, description)}
    ${articles.length ? `<div class="card-grid">${articles.map((item, index) => card(item, index)).join('')}</div>` : '<p class="empty-state">Публикации скоро появятся.</p>'}
  </div>`;
}

export function galleryPage(items) {
  return `<div class="wrap subpage">${subheading('Фотографии', 'Иллюстрации к материалам о мясе, углях и ресторанной кухне.')}
    ${galleryGrid(items)}
  </div>`;
}

function renderSections(items) {
  return items.map(({ heading, level, text, steps, table }) => {
    const tag = level === 3 ? 'h3' : 'h2';
    const title = heading ? `<${tag}>${e(heading)}</${tag}>` : '';
    if (table) {
      const headings = table.headers.map((header) => `<th scope="col">${e(header)}</th>`).join('');
      const rows = table.rows.map((row) => `<tr>${row.map((cell) => `<td>${e(cell)}</td>`).join('')}</tr>`).join('');
      return title + `<table><thead><tr>${headings}</tr></thead><tbody>${rows}</tbody></table>`;
    }
    if (steps) return title + `<ol>${steps.map((step) => `<li>${e(step)}</li>`).join('')}</ol>`;
    return title + `<p>${e(text)}</p>`;
  }).join('');
}

export function about(content) {
  return `<div class="wrap subpage">${subheading('О проекте', slogan)}
    <div class="about-layout">
      <figure class="about-poster">${picture(content, 'fetchpriority="high" width="1536" height="1024"')}</figure>
      <div class="prose about-copy">${renderSections(content.sections)}</div>
    </div>
  </div>`;
}

export function articlePage(item, related) {
  const back = sections.find(([href]) => href === `/${articleRoutes[item.type]}/`);
  const sourceLinks = [
    ...(item.sourceUrl ? [{ title: item.sourceName || 'Карточка заведения на Картах', url: item.sourceUrl }] : []),
    ...(item.sources ?? [])
  ];
  return `<article class="wrap article-page">
    <nav class="breadcrumb" aria-label="Путь к материалу"><a href="/">Главная</a><span>/</span><a href="${back[0]}">${back[1]}</a></nav>
    <header class="article-header">
      <p class="eyebrow">${e(label(item))}</p>
      <h1>${e(item.title)}</h1><p class="article-summary">${e(item.summary)}</p>
      <div class="article-meta">${displayDate(item.date)}${item.demo ? '<span class="sample">Демонстрационный материал</span>' : ''}${item.sponsored ? '<span class="sample">Партнёрский материал</span>' : ''}
      ${item.score != null ? `<span class="article-score">${item.demo ? 'Пример оценки' : 'Оценка редакции'} <strong>${scoreText(item.score)} / 10</strong></span>` : ''}</div>
    </header>
    <figure class="article-image">${picture(item, 'fetchpriority="high"')}${item.illustrativeImage ? '<figcaption>Иллюстрация к материалу</figcaption>' : ''}</figure>
    <div class="prose article-prose">
      ${item.demo ? '<p class="editor-note">Это пример карточки. Название, описание и оценка приведены для демонстрации.</p>' : ''}
      ${item.mapsAnalysis ? `<p class="editor-note">Обзор по отзывам. Изучено отзывов: ${item.reviewCount}. Период: ${e(item.reviewPeriod)}.${item.aiAssisted ? ' Материал подготовлен с помощью ИИ.' : ''}</p>` : ''}
      <div data-article-text>${renderSections(item.sections)}</div>
      ${sourceLinks.length ? `<h2>Источники</h2><ul>${sourceLinks.map(({ title, url }) => `<li><a href="${e(url)}" rel="noopener noreferrer">${e(title)}</a></li>`).join('')}</ul>` : ''}
      ${item.venueUrl ? `<p><a class="button button-outline" href="${e(item.venueUrl)}" rel="${item.sponsored ? 'sponsored ' : ''}noopener noreferrer">Сайт заведения</a></p>` : ''}
    </div>
  </article>
  ${related.length ? `<section class="wrap section related-section">${titleRow('Другие материалы')}<div class="card-grid">${related.map((other, index) => card(other, index)).join('')}</div></section>` : ''}`;
}

export function errorPage() {
  return `<div class="wrap subpage">${subheading('Страница не найдена', 'Она могла переместиться или быть удалена.')}<a class="button button-red" href="/">Вернуться на главную</a></div>`;
}
