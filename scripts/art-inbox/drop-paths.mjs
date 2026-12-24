import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// What a drop may change. Also what counts as the site's content moving under a preview.
export const ALLOWED = [
  /^public\/images\/(?:[^/]+\/)*[^/]+\.(?:jpe?g|png|webp|avif)$/i, // photos and their small copies
  /^src\/constants\/data\/[\w-]+\.json$/, // per-shoot photo data, photo-meta.json
  /^src\/constants\/(?:videos|photos)\.ts$/, // entries, tour tags, pins
  /^src\/assets\/posters\/[^/]+\.jpg$/, // video grid stills
  /^CHANGELOG\.md$/, // drops note themselves here
  /^public\/sitemap\.xml$/, // only as dateSitemap writes it
];

/** On every git call the runner makes: no hooks, no monitor, and the "ours" that .gitattributes asks for. */
export const GIT_SAFE = ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', '-c', 'merge.ours.driver=true'];

export const isDropPath = (path) => ALLOWED.some((re) => re.test(path));

/**
 * Site content `main` changed since `branch` forked from it. Non-empty means the preview
 * was built on an older site (another drop went live) and no longer shows what would ship.
 */
export function contentMovedSince(git, branch, main = 'origin/main') {
  const base = git('merge-base', branch, main);
  return git('diff', '--name-only', '-z', base, main).split('\0').filter((p) => p && isDropPath(p));
}

// shortcut: videos.ts also holds /other's lost files, whose date stays put; split them if drops start adding those
const PAGES = [
  [/^src\/constants\/(?:photos\.ts|data\/)/, '/work/photos'],
  [/^src\/constants\/videos\.ts$/, '/work/videos'],
];

/**
 * Stages main's sitemap with today's date on the pages the staged drop changes, so Google knows
 * to look again. Starts from main's copy, so nothing the agent wrote there survives, and goes
 * through git rather than writing into the tree, where the agent could have left a symlink.
 */
export function dateSitemap(git, main = 'origin/main', today = new Date().toISOString().slice(0, 10)) {
  const base = git('merge-base', main, 'HEAD');
  const changed = git('diff', '--cached', '--name-only', base).split('\n');
  let xml = git('show', `${base}:public/sitemap.xml`) + '\n'; // the runner's git() trims
  for (const [re, page] of PAGES)
    if (changed.some((p) => re.test(p))) xml = xml.replace(new RegExp(`(${page}</loc>\\s*<lastmod>)[^<]*`), (_, head) => head + today);
  const dir = mkdtempSync(join(tmpdir(), 'nol-sitemap-'));
  try {
    writeFileSync(join(dir, 'sitemap.xml'), xml);
    const blob = git('hash-object', '-w', '--no-filters', join(dir, 'sitemap.xml'));
    git('update-index', '--add', '--cacheinfo', `100644,${blob},public/sitemap.xml`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  git('checkout', '-q', '--', 'public/sitemap.xml');
}
