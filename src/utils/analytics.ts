import { inject, pageview } from '@vercel/analytics';
import { SITE_HOSTS, optedOut, reportableUrl, watchPath, type PrivacySignals } from './analyticsFilter';

const signals = () => navigator as Navigator & PrivacySignals;
/** Videos waiting to be reported; each manual `pageview` call uses up one. */
const watched: string[] = [];

/** Vercel Web Analytics on the public site only; never loads on the studio host or previews. */
export function startAnalytics() {
  if (!SITE_HOSTS.includes(location.hostname) || optedOut(signals())) return;
  inject({
    mode: 'production',
    beforeSend: (event) => {
      const path = watched.shift();
      const url = reportableUrl(path ? new URL(path, event.url).href : event.url, signals());
      return url ? { ...event, url } : null;
    },
  });
}

/** Count a video as watched. Does nothing where analytics doesn't run (previews, the Studio, opted-out visitors). */
export function countVideo(videoUrl: string) {
  if (!window.va) return;
  watched.push(watchPath(videoUrl));
  // no `path` here: Vercel's script would keep it and report every later page as this video
  pageview({});
}
