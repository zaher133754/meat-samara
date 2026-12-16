import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);
const origin = new URL(process.env.SITE_URL).origin;
const server = process.argv.includes('--server');
const read = (file) => readFile(new URL(file, dist), 'utf8');
const [robots, sitemap, search, notFound] = await Promise.all([
  read('robots.txt'), read('sitemap.xml'), read('search.json'), read('404.html')
]);
assert(robots.includes(`Sitemap: ${origin}/sitemap.xml`) && !/^Disallow:\s*\/$/m.test(robots), 'Production robots.txt');
assert(notFound.includes('name="robots" content="noindex,follow"'), 'The 404 page must be noindex');

const articles = JSON.parse(search).filter(({ demo }) => !demo);
const sections = ['/', '/obzory/', '/podborki/', '/novosti/', '/foto/', '/o-proekte/'];
const routes = new Map([...sections.map((route) => [route, null]), ...articles.map((article) => [article.url, article])]);
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
assert.deepEqual(sitemapUrls.sort(), [...routes.keys()].map((route) => origin + route).sort(), 'Sitemap routes');

const titles = new Set();
const links = new Set();
for (const [route, article] of routes) {
  const canonical = origin + route;
  const html = await read(`.${route}index.html`);
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert(title && !titles.has(title), `${route}: missing or duplicate title`);
  titles.add(title);
  assert(/name="description" content="[^"]+"/.test(html) && /<h1[\s>]/.test(html), `${route}: description or H1`);
  assert(html.includes(`rel="canonical" href="${canonical}"`)
    && html.includes(`property="og:url" content="${canonical}"`)
    && !/name="robots" content="[^"]*noindex/.test(html), `${route}: canonical or indexability`);
  const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert(image && image.startsWith(`${origin}/assets/`) && /property="og:image:alt" content="[^"]+"/.test(html), `${route}: social image`);
  links.add(new URL(image).pathname);
  assert.equal(html.includes('action="/api/feedback"'), server, `${route}: form must match deployment mode`);
  for (const [, link] of html.matchAll(/(?:href|src)="(\/[^/"#?][^"#?]*|\/)"/g)) links.add(link);

  if (article || route === '/') {
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)?.[1] ?? 'null');
    const graph = data?.['@graph'];
    if (article) {
      const schema = graph?.find((item) => item['@type'] === (article.type === 'news' ? 'NewsArticle' : 'Article'));
      const breadcrumbs = graph?.find((item) => item['@type'] === 'BreadcrumbList');
      assert(schema?.mainEntityOfPage === canonical && schema.image === image, `${route}: article schema`);
      assert(breadcrumbs?.itemListElement.at(-1)?.item === canonical, `${route}: breadcrumb schema`);
    } else {
      assert(graph?.some((item) => item['@type'] === 'WebSite' && item.url === canonical), 'Home WebSite schema');
    }
  }
}

for (const route of links) {
  const target = new URL(`.${route.endsWith('/') ? route + 'index.html' : route}`, dist);
  assert((await stat(target)).isFile(), `Local link target: ${route}`);
}
console.log(`SEO verified: ${routes.size} canonical sitemap URLs, ${articles.length} articles, ${links.size} local targets.`);
