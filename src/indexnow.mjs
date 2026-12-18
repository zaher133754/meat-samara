import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const origin = 'https://meatsamara.ru';
const keyLocation = `${origin}/indexnow-key.txt`;
const key = (await readFile(new URL('public/indexnow-key.txt', root), 'utf8')).trim();
const sectionPaths = { review: 'obzory', guide: 'podborki', news: 'novosti' };
const sitemapUrls = (xml) => new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url));
const expected = sitemapUrls(await readFile(new URL('sitemap.xml', dist), 'utf8'));
if (!expected.has(`${origin}/`) || [...expected].some((url) => new URL(url).origin !== origin)) {
  throw new Error('Build the site with SITE_URL=https://meatsamara.ru before sending IndexNow URLs.');
}

const articlesByUrl = (content) => new Map(content.articles.filter((article) => article.status !== 'draft' && !article.demo)
  .map((article) => [`${origin}/${sectionPaths[article.type]}/${article.slug}/`, article]));
const content = JSON.parse(await readFile(new URL('content/site.json', root), 'utf8'));
const current = articlesByUrl(content);
const before = process.env.INDEXNOW_PREVIOUS_SHA;
if (before && !/^[\da-f]{40}$/i.test(before)) throw new Error('Invalid previous commit.');
const previousFile = (name) => execFileSync('git', ['show', `${before}:${name}`], {
  cwd: fileURLToPath(root), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']
});

let oldKey;
if (before && !/^0+$/.test(before)) {
  try { oldKey = previousFile('public/indexnow-key.txt').trim(); }
  catch { /* First installation of the ownership file. */ }
}

const submitted = new Set();
if (oldKey !== key) {
  for (const url of expected) submitted.add(url);
} else {
  const previous = articlesByUrl(JSON.parse(previousFile('content/site.json')));
  for (const url of new Set([...previous.keys(), ...current.keys()])) {
    if (JSON.stringify(previous.get(url)) === JSON.stringify(current.get(url))) continue;
    submitted.add(url);
    submitted.add(new URL('../', url).href);
    submitted.add(`${origin}/`);
  }
}
if (!submitted.size) {
  console.log('No published articles changed.');
  process.exit(0);
}

function articleMarkup(html) {
  const json = html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)?.[1];
  const article = json && JSON.parse(json)['@graph']?.find((node) => ['Article', 'NewsArticle'].includes(node['@type']));
  return article ? JSON.stringify(article) : '';
}
const pages = await Promise.all([...submitted].map(async (url) => {
  const markup = current.has(url)
    ? articleMarkup(await readFile(new URL(`.${new URL(url).pathname}index.html`, dist), 'utf8')) : '';
  return { url, markup, present: expected.has(url) };
}));

const get = (url) => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
async function deployed() {
  const [liveKey, liveMap] = await Promise.all([get(keyLocation), get(`${origin}/sitemap.xml`)]);
  if (!liveKey.ok || !liveMap.ok || (await liveKey.text()).trim() !== key) return false;
  const publishedUrls = sitemapUrls(await liveMap.text());
  for (const page of pages) {
    if (publishedUrls.has(page.url) !== page.present) return false;
    if (!page.markup && page.present) continue;
    const response = await get(page.url);
    if (page.present ? !response.ok || articleMarkup(await response.text()) !== page.markup
      : ![404, 410].includes(response.status)) return false;
  }
  return true;
}

let ready = false;
for (let attempt = 0; attempt < 20 && !ready; attempt++) {
  try { ready = await deployed(); }
  catch { /* The new deployment may still be starting. */ }
  if (!ready) {
    console.log('Waiting for the published site to match the update.');
    await pause(15000);
  }
}
if (!ready) throw new Error('The changed URLs or ownership file are not live yet.');

const urls = [...submitted];
for (let offset = 0; offset < urls.length; offset += 10000) {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(origin).hostname, key, keyLocation, urlList: urls.slice(offset, offset + 10000) }),
    signal: AbortSignal.timeout(15000)
  });
  if (![200, 202].includes(response.status)) throw new Error(`IndexNow returned HTTP ${response.status}.`);
  console.log(`IndexNow accepted ${Math.min(10000, urls.length - offset)} URLs (HTTP ${response.status}).`);
}
