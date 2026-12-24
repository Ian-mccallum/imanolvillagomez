import { mkdtempSync, mkdirSync, readFileSync, symlinkSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { contentMovedSince, dateSitemap, GIT_SAFE, isDropPath } from './drop-paths.mjs';

assert.ok(isDropPath('src/constants/photos.ts'));
assert.ok(isDropPath('public/images/sized/a-960.webp'));
assert.ok(!isDropPath('src/App.tsx'));
assert.ok(!isDropPath('scripts/art-inbox/run.mjs'));

const repo = mkdtempSync(join(tmpdir(), 'nol-paths-'));
const git = (...args) =>
  execFileSync('git', [...GIT_SAFE, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd: repo,
    encoding: 'utf8',
  }).trim();
const write = (path, text) => {
  mkdirSync(join(repo, path, '..'), { recursive: true });
  writeFileSync(join(repo, path), text);
};
try {
  git('init', '-q', '-b', 'main');
  write('src/constants/photos.ts', 'export const photos = [];\n');
  write('src/App.tsx', 'export {};\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  git('switch', '-q', '-c', 'art/drop-b');
  write('src/constants/photos.ts', 'export const photos = ["b"];\n');
  git('commit', '-qam', 'drop b');
  git('switch', '-q', 'main');

  write('src/App.tsx', 'export const x = 1;\n');
  git('commit', '-qam', 'code only');
  assert.deepEqual(contentMovedSince(git, 'art/drop-b', 'main'), []);
  console.log('PASS code-only change on main keeps the preview valid');

  write('src/constants/photos.ts', 'export const photos = ["a"];\n');
  write('public/images/a.jpg', 'jpg');
  git('add', '-A');
  git('commit', '-q', '-m', 'drop a went live');
  assert.deepEqual(contentMovedSince(git, 'art/drop-b', 'main').sort(), ['public/images/a.jpg', 'src/constants/photos.ts']);
  console.log('PASS another drop going live makes the preview stale');

  // the real sitemap, and git called the way run.mjs calls it: from outside the drop's worktree
  write('public/sitemap.xml', readFileSync(new URL('../../public/sitemap.xml', import.meta.url), 'utf8'));
  write('.gitattributes', readFileSync(new URL('../../.gitattributes', import.meta.url), 'utf8'));
  write('src/constants/data/a.json', '[]\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'sitemap');
  const wt = join(repo, '.wt', 'drop');
  git('worktree', 'add', '-q', '-b', 'art/drop-c', wt, 'main');
  const gitw = (...args) => git(`--git-dir=${join(repo, '.git/worktrees/drop')}`, `--work-tree=${wt}`, ...args);
  const file = join(wt, 'public/sitemap.xml');
  const dates = () => Object.fromEntries([...readFileSync(file, 'utf8').matchAll(/villagomez\.com([^<]*)<\/loc>\s*<lastmod>([^<]+)/g)].map((m) => [m[1], m[2]]));
  const before = dates();
  assert.equal(Object.keys(before).length, 8);
  const stage = (path, text) => {
    writeFileSync(join(wt, path), text);
    gitw('add', '-A');
    dateSitemap(gitw, 'main', '2030-01-02');
    return gitw('status', '--porcelain').split('\n').filter(Boolean).map((l) => l.replace(/^\S+\s+/, ''));
  };
  assert.deepEqual(stage('CHANGELOG.md', 'note\n'), ['CHANGELOG.md']);
  assert.deepEqual(dates(), before);
  assert.deepEqual(stage('src/constants/photos.ts', 'export const photos = ["c"];\n'), ['CHANGELOG.md', 'public/sitemap.xml', 'src/constants/photos.ts']);
  assert.deepEqual(dates(), { ...before, '/work/photos': '2030-01-02' });
  assert.equal(gitw('diff', '--cached', '--numstat', '--', 'public/sitemap.xml'), '1\t1\tpublic/sitemap.xml');
  gitw('commit', '-q', '-m', 'drop c');
  assert.deepEqual(stage('CHANGELOG.md', 'note\n'), [], 'a rerun that changes nothing has nothing to commit');
  assert.deepEqual(stage('src/constants/videos.ts', 'export const videos = [];\n'), ['public/sitemap.xml', 'src/constants/videos.ts']);
  assert.deepEqual(dates(), { ...before, '/work/photos': '2030-01-02', '/work/videos': '2030-01-02' });
  console.log("PASS a drop dates only the pages it changed");

  stage('public/sitemap.xml', '<loc>https://elsewhere.example</loc>');
  assert.ok(!readFileSync(file, 'utf8').includes('elsewhere'));
  const outside = join(repo, 'outside.txt');
  writeFileSync(outside, 'keep');
  rmSync(file);
  symlinkSync(outside, file);
  gitw('add', '-A');
  dateSitemap(gitw, 'main', '2030-01-02');
  assert.equal(readFileSync(outside, 'utf8'), 'keep');
  assert.match(gitw('ls-files', '-s', 'public/sitemap.xml'), /^100644 /);
  assert.equal(dates()['/work/photos'], '2030-01-02');
  console.log("PASS nothing the agent leaves in the sitemap survives");

  // another photo drop goes live on another day, then this one moves onto it as restack() does
  gitw('reset', '-q', '--hard', 'main');
  assert.deepEqual(stage('src/constants/data/a.json', '["d"]\n'), ['public/sitemap.xml', 'src/constants/data/a.json']);
  gitw('commit', '-q', '-m', 'drop d');
  const d = gitw('rev-parse', 'HEAD');
  assert.deepEqual(stage('src/constants/data/a.json', '[]\n'), ['public/sitemap.xml', 'src/constants/data/a.json']);
  assert.deepEqual(dates(), before, 'a rerun that takes the change back takes the date back');
  gitw('reset', '-q', '--hard', d);
  write('public/sitemap.xml', readFileSync(file, 'utf8').replace('2030-01-02', '2030-01-05'));
  write('src/constants/photos.ts', 'export const photos = ["e"];\n');
  git('commit', '-qam', 'drop e went live');
  gitw('reset', '-q', '--hard', `${d}~1`);
  stage('src/constants/videos.ts', 'export const videos = ["f"];\n');
  assert.deepEqual(dates(), { ...before, '/work/videos': '2030-01-02' }, "another drop's photos are not this one's change");
  gitw('reset', '-q', '--hard', d);
  gitw('rebase', '-q', '--autostash', 'main');
  assert.equal(readFileSync(join(wt, 'src/constants/data/a.json'), 'utf8'), '["d"]\n');
  assert.equal(dates()['/work/photos'], '2030-01-05');
  dateSitemap(gitw, 'main', '2030-01-09');
  assert.deepEqual(dates(), { ...before, '/work/photos': '2030-01-09' });
  console.log('PASS two photo drops on different days do not conflict');
} finally {
  rmSync(repo, { recursive: true, force: true });
}
