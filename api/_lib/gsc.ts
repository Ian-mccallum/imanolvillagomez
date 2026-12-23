import { createSign } from 'node:crypto';
import { getJson, putJson } from './storage.js';
import type { IndexState, SearchDay } from '../../src/components/art/insights/model.js';

const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const INDEX = 'analytics/index.json';
const INSPECT_PER_RUN = 20;

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

export const gscConfigured = () => !!process.env.GSC_SERVICE_ACCOUNT_JSON && !!process.env.GSC_SITE;

function account(): ServiceAccount {
  const raw = process.env.GSC_SERVICE_ACCOUNT_JSON ?? '';
  return JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
}

const b64 = (v: object | Buffer) =>
  (Buffer.isBuffer(v) ? v : Buffer.from(JSON.stringify(v))).toString('base64url');

/** A signed service-account assertion (RS256), exchanged for a one-hour access token. */
export function assertion(sa: ServiceAccount, now = Math.floor(Date.now() / 1000)) {
  const head = b64({ alg: 'RS256', typ: 'JWT' });
  const claims = b64({
    iss: sa.client_email,
    scope: SCOPE,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  });
  const sig = createSign('RSA-SHA256').update(`${head}.${claims}`).sign(sa.private_key);
  return `${head}.${claims}.${b64(sig)}`;
}

async function token() {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: assertion(account()),
    }),
    signal: AbortSignal.timeout(8000),
  });
  // never echo Google's body: it can quote the request
  if (!res.ok) throw new Error(`Google sign-in ${res.status}`);
  return (await res.json()).access_token as string;
}

async function google(tok: string, url: string, body: unknown, ms = 8000) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  });
  if (!res.ok) throw new Error(`Search Console ${res.status}`);
  return res.json();
}

const site = () => encodeURIComponent(process.env.GSC_SITE ?? '');

/**
 * Search results by day: totals, top searches and top pages. Google reports a few days late and answers 0
 * for days it hasn't finished, so only finished days are returned.
 */
export async function searchDays(since: string, until: string): Promise<Record<string, SearchDay>> {
  type Row = { keys: string[]; clicks: number; impressions: number; position: number };
  const tok = await token();
  const url = `https://www.googleapis.com/webmasters/v3/sites/${site()}/searchAnalytics/query`;
  const byDay = async (...by: string[]): Promise<{ rows?: Row[]; metadata?: { firstIncompleteDate?: string } }> =>
    google(tok, url, { startDate: since, endDate: until, dimensions: ['date', ...by], rowLimit: 25000, dataState: 'all' });
  const [totals, queries, pages] = await Promise.all([byDay(), byDay('query'), byDay('page')]);
  const round = (n: number) => Math.round(n * 10) / 10;
  const unfinished = totals.metadata?.firstIncompleteDate ?? '9999';
  const top = (rows: Row[] = [], day: string) =>
    rows
      .filter((r) => r.keys[0] === day)
      .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
      .slice(0, 25)
      .map((r) => ({ key: r.keys[1], clicks: r.clicks, impressions: r.impressions, position: round(r.position) }));
  return Object.fromEntries(
    (totals.rows ?? []).filter((r) => r.keys[0] < unfinished).map(({ keys: [day], clicks, impressions, position }) => [
      day,
      { clicks, impressions, position: impressions ? round(position) : null, queries: top(queries.rows, day), pages: top(pages.rows, day) },
    ])
  );
}

/** Check a rotating slice of the sitemap with URL Inspection; returns the running picture and how many checks failed. */
export async function inspectSome(origin: string): Promise<{ state: IndexState; failed: number }> {
  const state = (await getJson<IndexState>(INDEX)) ?? { pages: {}, cursor: 0, updatedAt: '' };
  const xml = await fetch(`${origin}/sitemap.xml`, { signal: AbortSignal.timeout(5000) }).then((r) =>
    r.ok ? r.text() : ''
  );
  const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]).slice(0, 500);
  if (!urls.length) return { state, failed: 0 };
  const tok = await token();
  const batch = Array.from({ length: Math.min(INSPECT_PER_RUN, urls.length) }, (_, i) => urls[(state.cursor + i) % urls.length]);
  let failed = 0;
  // one check takes Google about 6 seconds; ten at a time stays inside the function's 60 and far under the 600/minute quota
  for (let i = 0; i < batch.length; i += 10) {
    const checks = await Promise.allSettled(
      batch.slice(i, i + 10).map(async (url) => {
        const r = await google(tok, 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
          inspectionUrl: url,
          siteUrl: process.env.GSC_SITE,
        }, 20_000);
        const s = r.inspectionResult?.indexStatusResult ?? {};
        state.pages[url] = {
          verdict: String(s.verdict ?? 'VERDICT_UNSPECIFIED'),
          coverage: String(s.coverageState ?? ''),
          lastCrawl: s.lastCrawlTime,
          checkedAt: new Date().toISOString(),
        };
      })
    );
    failed += checks.filter((c) => c.status === 'rejected').length;
  }
  for (const url of Object.keys(state.pages)) if (!urls.includes(url)) delete state.pages[url];
  state.cursor = (state.cursor + INSPECT_PER_RUN) % urls.length;
  state.updatedAt = new Date().toISOString();
  await putJson(INDEX, state);
  return { state, failed };
}
