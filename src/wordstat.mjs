import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

const configFile = new URL('../.env.wordstat.local', import.meta.url);
const endpoint = 'https://searchapi.api.cloud.yandex.net/v2/wordstat/topRequests';
const usage = 'npm run --silent wordstat -- "<фраза>" [код региона, 51 для Самары] [число фраз, 1–2000]';

async function loadConfig() {
  let contents;
  try {
    contents = await readFile(configFile, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('Создайте локальный файл .env.wordstat.local по инструкции в README.');
    throw new Error('Не удалось прочитать локальный файл .env.wordstat.local.');
  }
  const { YANDEX_WORDSTAT_API_KEY: apiKey, YANDEX_WORDSTAT_FOLDER_ID: folderId } = parseEnv(contents);
  if (!/^[A-Za-z0-9_-]{20,}$/.test(apiKey ?? '') || !/^[a-z0-9]{1,50}$/.test(folderId ?? '')) {
    throw new Error('Проверьте значения YANDEX_WORDSTAT_API_KEY и YANDEX_WORDSTAT_FOLDER_ID.');
  }
  return { apiKey, folderId };
}

async function getTop({ phrase, region, numPhrases }) {
  const { apiKey, folderId } = await loadConfig();
  const query = { phrase, numPhrases, regions: [region], devices: ['DEVICE_ALL'] };
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Api-Key ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...query, folderId }),
      redirect: 'error',
      signal: AbortSignal.timeout(25_000)
    });
  } catch (error) {
    const code = error.cause?.code ?? error.name;
    throw new Error(`Запрос к Wordstat не завершился (${code}).`);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const requestId = response.headers.get('x-request-id');
    const details = [payload?.message, requestId && `запрос ${requestId}`]
      .filter((value) => typeof value === 'string' && value).join(' · ')
      .replaceAll(apiKey, '[скрыто]').replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, 550);
    throw new Error(`Wordstat вернул HTTP ${response.status}${details ? `. ${details}` : ''}`);
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)
    || (payload.results != null && !Array.isArray(payload.results))
    || (payload.associations != null && !Array.isArray(payload.associations))) {
    throw new Error('Wordstat вернул ответ в неожиданном формате.');
  }
  return {
    fetchedAt: new Date().toISOString(),
    query,
    totalCount: payload.totalCount ?? '0',
    results: payload.results ?? [],
    associations: payload.associations ?? []
  };
}

const args = process.argv.slice(2);
const [phrase = '', region = '51', limit = '20'] = args;
const numPhrases = Number(limit);
if (args.length === 1 && (phrase === '--help' || phrase === '-h')) {
  console.log(usage);
} else if (args.length > 3 || !phrase.trim() || [...phrase.trim()].length > 400
  || !/^\d+$/.test(region) || !/^\d+$/.test(limit) || numPhrases < 1 || numPhrases > 2000) {
  console.error(usage);
  process.exitCode = 2;
} else {
  try {
    const result = await getTop({ phrase: phrase.trim(), region, numPhrases });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
