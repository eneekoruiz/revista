// Canary health check para producción (RAK$ CLUB / revista)
const BASE_URL = (process.env.TARGET_URL || 'https://revista-omega.vercel.app').replace(/\/+$/, '');
const MAX_RETRIES = parseInt(process.env.MAX_RETRIES || '3', 10);
const RETRY_DELAY_MS = 3000;
const REQUEST_TIMEOUT_MS = 10000;
const LATENCY_WARN_MS = 4000;

const assertHealthyHtml = (label, pattern) => async (res) => {
  if (res.status !== 200) {
    throw new Error(`${label}: expected HTTP 200, got ${res.status}`);
  }
  const html = await res.text();
  if (!pattern.test(html)) {
    throw new Error(`${label}: expected content marker not found`);
  }
  if (/Application error: a (?:server|client)-side exception|MIDDLEWARE_INVOCATION_TIMEOUT/i.test(html)) {
    throw new Error(`${label}: runtime error marker detected`);
  }
};

const TARGETS = [
  {
    name: 'Home (/)',
    url: `${BASE_URL}/`,
    validate: assertHealthyHtml('Home', /RAK|__next/i),
  },
  {
    name: 'Revista (/revista)',
    url: `${BASE_URL}/revista`,
    validate: assertHealthyHtml('Revista', /Revista|RAK|__next/i),
  },
  {
    name: 'Vuelos (/vuelos)',
    url: `${BASE_URL}/vuelos`,
    validate: assertHealthyHtml('Vuelos', /VUELOS|__next/i),
  },
  {
    name: 'Sitemap (/sitemap.xml)',
    url: `${BASE_URL}/sitemap.xml`,
    validate: async (res) => {
      if (res.status !== 200) {
        throw new Error(`Sitemap: expected HTTP 200, got ${res.status}`);
      }
      const xml = await res.text();
      if (!xml.includes('raksclub.com')) {
        throw new Error('Sitemap missing canonical URLs');
      }
    },
  },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function probeTarget(target) {
  const start = Date.now();
  const res = await fetch(target.url, {
    headers: {
      'User-Agent': 'RevistaCanaryWatch/1.0 (+https://github.com/eneekoruiz/revista)',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const elapsed = Date.now() - start;
  await target.validate(res);
  const tag = elapsed > LATENCY_WARN_MS ? 'WARN (slow)' : 'PASS';
  console.log(`${tag} ${target.name}: HTTP ${res.status} in ${elapsed}ms`);
}

async function runAttempt(attempt) {
  console.log(`[Attempt ${attempt}/${MAX_RETRIES}] Probing ${BASE_URL}...`);
  try {
    for (const target of TARGETS) {
      await probeTarget(target);
    }
    return true;
  } catch (err) {
    console.error(`Attempt ${attempt} failed: ${err.message}`);
    return false;
  }
}

async function main() {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    if (await runAttempt(attempt)) {
      console.log('Health check PASSED: revista production routes and sitemap are healthy.');
      process.exit(0);
    }
    if (attempt < MAX_RETRIES) {
      await sleep(RETRY_DELAY_MS);
    }
  }
  console.error(`Health check FAILED after ${MAX_RETRIES} attempts.`);
  process.exit(1);
}

main();
