import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { isIP } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFeedbackMailer, isMailbox } from './feedback-mail.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const port = Number(process.env.PORT ?? 4173);
const host = process.env.HOST ?? '127.0.0.1';
const siteOrigin = URL.parse(process.env.SITE_URL ?? '')?.origin;
const trustLayeroProxy = process.env.TRUST_LAYERO_PROXY === '1';
const sendFeedback = createFeedbackMailer(process.env);
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml'
};
const limits = new Map();
const windowMs = 10 * 60 * 1000;

function send(response, status, contentType, body, head = false) {
  response.writeHead(status, {
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  response.end(head ? undefined : body);
}

function json(response, status, result) {
  response.setHeader('Cache-Control', 'no-store');
  return send(response, status, 'application/json; charset=utf-8', JSON.stringify(result));
}

async function handleFeedback(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return json(response, 405, { error: 'method' });
  }
  const origin = request.headers.origin;
  const source = origin && URL.parse(origin);
  if (origin && (!source || (source.host !== request.headers.host && source.origin !== siteOrigin))) {
    return json(response, 403, { error: 'origin' });
  }
  const contentType = request.headers['content-type']?.split(';')[0];
  if (!['application/json', 'application/x-www-form-urlencoded'].includes(contentType)) {
    return json(response, 415, { error: 'format' });
  }
  let body = '';
  request.setEncoding('utf8');
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 16000) return json(response, 413, { error: 'size' });
  }
  let fields;
  try {
    fields = contentType === 'application/json' ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
  } catch {
    return json(response, 400, { error: 'format' });
  }
  const clean = (key) => typeof fields?.[key] === 'string' ? fields[key].trim() : '';
  const name = clean('name');
  const email = clean('email');
  const message = clean('message');
  if (!name || name.length > 100 || !isMailbox(email)
    || email.length > 200 || message.length < 10 || message.length > 3000) {
    return json(response, 400, { error: 'fields' });
  }
  if (clean('website')) return json(response, 201, { received: true });
  if (!sendFeedback) return json(response, 503, { error: 'mail_unavailable' });

  const now = Date.now();
  for (const [address, entry] of limits) {
    if (now >= entry.expires) limits.delete(address);
  }
  const realIp = request.headers['x-real-ip'];
  const address = trustLayeroProxy && typeof realIp === 'string' && isIP(realIp)
    ? realIp : request.socket.remoteAddress;
  const entry = limits.get(address) ?? { count: 0, expires: now + windowMs };
  if (entry.count >= 5) return json(response, 429, { error: 'rate' });
  entry.count++;
  limits.set(address, entry);

  try {
    await sendFeedback({ name, email, message });
  } catch (error) {
    const code = typeof error.code === 'string' && /^[A-Z0-9_]{1,30}$/.test(error.code) ? ` ${error.code}` : '';
    const responseCode = Number.isInteger(error.responseCode) ? ` (SMTP ${error.responseCode})` : '';
    console.error(`Feedback email delivery failed${code}${responseCode}.`);
    return json(response, 502, { error: 'mail_delivery' });
  }
  return json(response, 201, { received: true });
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/api/feedback') {
      await handleFeedback(request, response);
      return;
    }
    const head = request.method === 'HEAD';
    if (request.method !== 'GET' && !head) {
      response.setHeader('Allow', 'GET, HEAD');
      send(response, 405, 'text/plain; charset=utf-8', 'Метод не поддерживается.');
      return;
    }

    let pathname;
    try { pathname = decodeURIComponent(url.pathname); }
    catch { send(response, 400, 'text/plain; charset=utf-8', 'Некорректный адрес.', head); return; }
    if (/[\\:\0]/.test(pathname)) {
      send(response, 400, 'text/plain; charset=utf-8', 'Некорректный адрес.', head);
      return;
    }
    let file = path.resolve(root, '.' + pathname);
    const relative = path.relative(root, file);
    if (relative.split(path.sep)[0] === '..' || path.isAbsolute(relative)) {
      send(response, 404, 'text/plain; charset=utf-8', 'Страница не найдена.', head);
      return;
    }
    try {
      const requested = await stat(file);
      if (requested.isDirectory()) {
        if (!pathname.endsWith('/')) {
          response.writeHead(308, { Location: url.pathname + '/' + url.search }).end();
          return;
        }
        file = path.join(file, 'index.html');
      } else if (path.basename(file) === 'index.html') {
        const directory = path.dirname(relative);
        const canonicalPath = directory === '.' ? '/' : `/${directory.split(path.sep).map(encodeURIComponent).join('/')}/`;
        response.writeHead(308, { Location: canonicalPath + url.search }).end();
        return;
      }
      const contentType = mime[path.extname(file)] ?? 'application/octet-stream';
      const status = file === path.join(root, '404.html') ? 404 : 200;
      send(response, status, contentType, await readFile(file), head);
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
      send(response, 404, mime['.html'], await readFile(path.join(root, '404.html')), head);
    }
  } catch (error) {
    console.error(error.message);
    if (!response.headersSent) json(response, 500, { error: 'server' });
    else response.end();
  }
});

server.listen(port, host, () => console.log(`Мясное Самарское Медиа · http://${host}:${port}/`));
