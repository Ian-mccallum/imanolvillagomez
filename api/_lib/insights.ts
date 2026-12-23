import { GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { Bucket, getJson, putJson, s3 } from './storage.js';
import { gscConfigured, inspectSome, searchDays } from './gsc.js';
import { cloudflareConfigured, storage, videoLoads } from './cloudflare.js';
import type { DaySnapshot, InsightsSummary, SourceState } from '../../src/components/art/insights/model.js';

const DAILY = 'analytics/daily/';
const SUMMARY = 'analytics/summary.json';
const LOCK = 'analytics/lock.json';
const KEEP_DAYS = 90;
/** Vercel's Hobby plan answers for the latest 31 days and refuses anything older. */
const VERCEL_DAYS = 31;
const PROJECT = process.env.VERCEL_PROJECT_ID || 'prj_r9omRaiVco4DyAD0zQnxo9Ti2cLr';

type Row = Record<string, string | number>;

/** Visits per UTC day from `since` to `until`, split by `by` when given. */
async function vercel(since: string, until: string, by?: string, limit = 100): Promise<Row[]> {
  const q = new URLSearchParams({
    projectId: PROJECT,
    since: `${since}T00:00:00.000Z`,
    until: `${until}T23:59:59.999Z`,
    limit: String(limit),
  });
  // always grouped by day: Vercel's `count` endpoint rounds a single day down to nothing and answers 0
  q.append('by', 'day');
  if (by) q.append('by', by);
  if (process.env.VERCEL_TEAM_ID) q.set('teamId', process.env.VERCEL_TEAM_ID);
  const res = await fetch(`https://api.vercel.com/v1/query/web-analytics/visits/aggregate?${q}`, {
    headers: { Authorization: `Bearer ${process.env.VERCEL_ANALYTICS_TOKEN}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Vercel ${res.status}`);
  return (await res.json()).data;
}

const on = (rows: Row[], date: string) => rows.filter((r) => String(r.timestamp).startsWith(date));

const top = (rows: Row[], key: string) =>
  rows
    .filter((r) => r[key] !== 'Others' && Number(r.pageviews) > 0)
    .map((r) => ({ key: String(r[key] ?? ''), visitors: Number(r.visitors) || 0, views: Number(r.pageviews) }))
    .sort((a, b) => b.views - a.views);

/** Site traffic for each UTC day in the range, keyed by date. */
export async function trafficDays(since: string, until: string) {
  const [totals, pages, referrers, countries, devices] = await Promise.all([
    vercel(since, until),
    vercel(since, until, 'requestPath', 30),
    vercel(since, until, 'referrerHostname', 15),
    vercel(since, until, 'country', 15),
    vercel(since, until, 'deviceType', 5),
  ]);
  const out: Record<string, NonNullable<DaySnapshot['traffic']>> = {};
  for (const t of totals) {
    const date = String(t.timestamp).slice(0, 10);
    out[date] = {
      visitors: Number(t.visitors) || 0,
      views: Number(t.pageviews) || 0,
      pages: top(on(pages, date), 'requestPath'),
      referrers: top(on(referrers, date), 'referrerHostname'),
      countries: top(on(countries, date), 'country'),
      devices: top(on(devices, date), 'deviceType'),
    };
  }
  return out;
}

const dayOf = (offset: number, now = Date.now()) =>
  new Date(now - offset * 86400e3).toISOString().slice(0, 10);

/**
 * Add one source's numbers to a saved day, keeping the others'. Unlike getJson, a read that
 * fails throws: taking it for a new day would erase what the other sources saved.
 */
async function saveDay(date: string, part: Partial<DaySnapshot>) {
  const Key = `${DAILY}${date}.json`;
  let day: DaySnapshot = { date };
  try {
    const saved = await s3.send(new GetObjectCommand({ Bucket, Key }));
    day = JSON.parse(await saved.Body!.transformToString());
  } catch (e) {
    if ((e as Error).name !== 'NoSuchKey') throw e;
  }
  await putJson(Key, { ...day, ...part });
}

/**
 * Snapshot today (partial) and the two days before it, plus any day Vercel still has that was
 * never saved in full, then rebuild the summary the Insights page reads. Each source fails on its own;
 * a failure keeps the last good data.
 */
export async function collect(now = Date.now()): Promise<InsightsSummary> {
  const previous = await getJson<InsightsSummary>(SUMMARY);
  const sources: Record<string, SourceState> = {};
  const vercelReady = !!process.env.VERCEL_ANALYTICS_TOKEN;
  sources.vercel = vercelReady ? { ok: true } : { ok: false, connected: false };
  if (vercelReady) {
    try {
      const saved = new Set(previous?.days.filter((d) => d.traffic && !d.partial).map((d) => d.date));
      const wanted = Array.from({ length: VERCEL_DAYS }, (_, i) => dayOf(i, now)).filter(
        (date, i) => i < 3 || !saved.has(date)
      );
      const traffic = await trafficDays(wanted[wanted.length - 1], wanted[0]);
      // let every write finish, even after one fails, so none lands on top of the next source's
      const saves = await Promise.allSettled(
        wanted
          .filter((date) => traffic[date])
          .map((date) => saveDay(date, { traffic: traffic[date], partial: date === wanted[0] }))
      );
      for (const save of saves) if (save.status === 'rejected') throw save.reason;
      sources.vercel.dataThrough = wanted[0];
    } catch (e) {
      sources.vercel = { ok: false, connected: true, error: e instanceof Error ? e.message : 'failed' };
    }
  }
  // Google reports search a day or two late, so recheck the last three days every run.
  sources.gsc = gscConfigured() ? { ok: true } : { ok: false, connected: false };
  let index: InsightsSummary['index'];
  if (gscConfigured()) {
    try {
      const days = [1, 2, 3].map((o) => dayOf(o, now));
      const search = await searchDays(days);
      for (const date of days) await saveDay(date, { search: search[date] });
      sources.gsc.dataThrough = days[0];
      index = await inspectSome(process.env.SITE_ORIGIN || 'https://www.imanolvillagomez.com');
    } catch (e) {
      sources.gsc = { ok: false, connected: true, error: e instanceof Error ? e.message : 'failed' };
    }
  }
  sources.cloudflare = cloudflareConfigured() ? { ok: true } : { ok: false, connected: false };
  let bucket: InsightsSummary['storage'];
  if (cloudflareConfigured()) {
    try {
      for (const offset of [0, 1]) {
        const date = dayOf(offset, now);
        await saveDay(date, { videos: await videoLoads(date) });
        sources.cloudflare.dataThrough ??= date;
      }
      bucket = (await storage()) ?? undefined;
    } catch (e) {
      sources.cloudflare = { ok: false, connected: true, error: e instanceof Error ? e.message : 'failed' };
    }
  }
  const summary = await buildSummary(sources, previous, now);
  summary.index = index ?? previous?.index;
  summary.storage = bucket ?? previous?.storage;
  await putJson(SUMMARY, summary);
  return summary;
}

async function buildSummary(
  sources: Record<string, SourceState>,
  previous: InsightsSummary | null,
  now: number
): Promise<InsightsSummary> {
  const out = await s3.send(new ListObjectsV2Command({ Bucket, Prefix: DAILY }));
  const cutoff = dayOf(KEEP_DAYS, now);
  const keys = (out.Contents ?? [])
    .map((o) => o.Key!)
    .filter((k) => k.slice(DAILY.length, -5) >= cutoff)
    .sort();
  const days = (await Promise.all(keys.map((k) => getJson<DaySnapshot>(k)))).filter(
    Boolean
  ) as DaySnapshot[];
  // a source that failed this run keeps the date its last good data reached
  for (const [name, state] of Object.entries(sources))
    if (!state.ok && state.connected) state.dataThrough ??= previous?.sources?.[name]?.dataThrough;
  return { updatedAt: new Date(now).toISOString(), sources, days };
}

export const readSummary = () => getJson<InsightsSummary>(SUMMARY);

/** On-demand refresh at most every 10 minutes; the daily cron is never limited. */
export async function refreshAllowed(now = Date.now()) {
  const lock = await getJson<{ at: number }>(LOCK);
  if (lock && now - lock.at < 10 * 60e3) return false;
  await putJson(LOCK, { at: now });
  return true;
}
