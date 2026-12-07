import { cp, mkdir, readFile, readdir, rmdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { about, articlePage, catalog, errorPage, galleryPage, home, listing, page } from './views.mjs';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const content = JSON.parse(await readFile(new URL('content/site.json', root), 'utf8'));
const assets = new Set(await readdir(new URL('public/assets/', root)));
const configuredOrigin = process.env.SITE_URL ? new URL(process.env.SITE_URL) : null;
if (configuredOrigin && !['https:', 'http:'].includes(configuredOrigin.protocol)) {
  throw new Error('SITE_URL must be an HTTP(S) URL.');
}

const settings = {
  origin: configuredOrigin?.origin,
  email: process.env.CONTACT_EMAIL ?? '',
  preview: process.argv.includes('--preview')
};
if (settings.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(settings.email)) {
  throw new Error('CONTACT_EMAIL must contain a valid email address.');
}

const slugs = new Set();
const articleTypes = new Set(['review', 'guide', 'news']);
const categories = new Set(['steak', 'shashlik', 'burger', 'bbq']);
const statuses = new Set([undefined, 'draft', 'published']);
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const isLink = (value) => {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); }
  catch { return false; }
};

for (const article of content.articles) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug) || slugs.has(article.slug)) {
    throw new Error(`Invalid or duplicate article slug: ${article.slug}`);
  }
  slugs.add(article.slug);
  if (!statuses.has(article.status)) throw new Error(`Invalid status: ${article.slug}`);
  if (article.status === 'draft') continue;
  if (!articleTypes.has(article.type) || !hasText(article.title) || !hasText(article.summary)
    || !/^\d{4}-\d{2}-\d{2}$/.test(article.date) || !Number.isFinite(Date.parse(article.date))
    || !assets.has(article.image) || !hasText(article.alt)
    || !article.sections?.length || article.sections.some(({ text }) => !hasText(text))) {
    throw new Error(`Incomplete article: ${article.slug}`);
  }
  if (article.type === 'review' && !categories.has(article.category)) {
    throw new Error(`Unknown review category: ${article.slug}`);
  }
  if (article.score != null && (!Number.isFinite(article.score) || article.score < 0 || article.score > 10
    || (!article.demo && article.scoreBasis !== 'tasting'))) {
    throw new Error(`A published score needs a value from 0 to 10 and a tasting: ${article.slug}`);
  }
  if (article.mapsAnalysis && (!isLink(article.sourceUrl) || !Number.isInteger(article.reviewCount)
    || article.reviewCount < 1 || !hasText(article.reviewPeriod))) {
    throw new Error(`A review analysis needs a source, count and period: ${article.slug}`);
  }
  if (article.sources?.some(({ title, url }) => !hasText(title) || !isLink(url))
    || [article.sourceUrl, article.venueUrl].some((url) => url != null && !isLink(url))) {
    throw new Error(`Invalid source link: ${article.slug}`);
  }
}

const articles = content.articles.filter(({ status }) => status !== 'draft')
  .sort((a, b) => b.date.localeCompare(a.date));
const featured = articles.find(({ slug }) => slug === content.featured);
if (!featured || featured.type !== 'guide') throw new Error('Choose a published guide in featured.');
const gallery = content.gallery;
if (gallery.some(({ image, caption, alt }) => !assets.has(image) || !hasText(caption) || !hasText(alt))) {
  throw new Error('The gallery needs a local asset, caption and alt text for each photo.');
}
const guestReviews = content.guestReviews.filter(({ status }) => status !== 'draft');
if (guestReviews.some(({ text, venue, demo, sourceUrl }) =>
  !hasText(text) || !hasText(venue) || (!demo && !isLink(sourceUrl)))) {
  throw new Error('Guest reviews need text, a venue and a source link.');
}
const reviews = articles.filter(({ type }) => type === 'review');
const guides = articles.filter(({ type }) => type === 'guide');
const news = articles.filter(({ type }) => type === 'news');
const sidebar = [...news, ...guides.filter((article) => article !== featured)].slice(0, 3);
const routes = new Set();
const generatedPages = new Set();

async function writePage(route, options, body) {
  const file = new URL(route === '/404.html' ? '404.html' : `.${route}index.html`, output);
  await mkdir(new URL('./', file), { recursive: true });
  await writeFile(file, page({ route, settings, ...options }, body), 'utf8');
  generatedPages.add(route);
  if (!options.noindex) routes.add(route);
}

await mkdir(output, { recursive: true });
await cp(new URL('public/', root), output, { recursive: true });

await writePage('/', { home: true, image: featured.image }, home({ featured, sidebar, reviews, guestReviews, gallery }));
await writePage('/obzory/', {
  title: 'Обзоры заведений',
  description: 'Каталог мясных заведений Самары. Стейки, шашлык, бургеры и BBQ.'
}, catalog(reviews));
await writePage('/podborki/', {
  title: 'Подборки',
  description: 'Гиды по мясным блюдам, грилю и барбекю.'
}, listing('Подборки', 'Гиды по мясным блюдам, грилю и барбекю.', guides));
await writePage('/novosti/', {
  title: 'Новости',
  description: 'Новости проекта и мясной гастрономии Самары.'
}, listing('Новости', 'Новости проекта и мясной гастрономии Самары.', news));
await writePage('/foto/', {
  title: 'Фотографии',
  description: 'Фотогалерея о мясе, углях и ресторанной кухне.'
}, galleryPage(gallery));
await writePage('/o-proekte/', {
  title: 'О проекте',
  description: 'О Мясном Самарском Медиа, наших источниках и методике оценки заведений.'
}, about());
await writePage('/404.html', { title: 'Страница не найдена', noindex: true }, errorPage());

const articlePaths = { review: 'obzory', guide: 'podborki', news: 'novosti' };
for (const article of articles) {
  const related = articles.filter(({ type, slug }) => type === article.type && slug !== article.slug).slice(0, 3);
  await writePage(`/${articlePaths[article.type]}/${article.slug}/`, {
    title: article.title,
    description: article.summary,
    image: article.image,
    noindex: article.demo,
    article
  }, articlePage(article, related));
}

for (const parent of Object.values(articlePaths)) {
  const directories = await readdir(new URL(`${parent}/`, output), { withFileTypes: true });
  for (const entry of directories) {
    if (!entry.isDirectory() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.name)) continue;
    const route = `/${parent}/${entry.name}/`;
    if (generatedPages.has(route)) continue;
    const directory = new URL(`.${route}`, output);
    await unlink(new URL('index.html', directory)).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    await rmdir(directory).catch((error) => {
      if (error.code !== 'ENOTEMPTY') throw error;
    });
  }
}

const searchable = articles.map(({ title, summary, image, type, slug, label, category, demo }) => ({
  title, summary, image, type, label, category, demo, url: `/${articlePaths[type]}/${slug}/`
}));
await writeFile(new URL('search.json', output), JSON.stringify(searchable), 'utf8');
await writeFile(new URL('robots.txt', output), settings.origin && !settings.preview
  ? `User-agent: *\nAllow: /\nSitemap: ${settings.origin}/sitemap.xml\n`
  : 'User-agent: *\nDisallow: /\n', 'utf8');
const xmlEscape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const links = settings.origin && !settings.preview
  ? [...routes].map((route) => `  <url><loc>${xmlEscape(settings.origin + route)}</loc></url>`).join('\n')
  : '';
await writeFile(new URL('sitemap.xml', output),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${links}\n</urlset>\n`, 'utf8');
console.log(`Built ${articles.length} articles and ${routes.size} indexable routes (${path.basename(output.pathname.slice(0, -1))}/).`);
