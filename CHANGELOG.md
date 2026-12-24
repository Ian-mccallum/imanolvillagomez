# Changelog

Notable changes to the NOL portfolio site.

Portfolio media is not versioned here in detail — individual photo and video
additions are listed by delivery, since that is how the work actually arrives.

Format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## 2026-12-23

### Changed

- **Studio opens on Home.** Drops that need Imanol come first, each with one next
  step. The tabs are now Home, Add work, Library and Insights; Help moved to the top bar.
- **Put in order.** Tap photos first to last instead of writing "1st, 2nd, 3rd" in the
  notes. The order goes to the runner with the drop, and new work goes to the top unless
  he chooses Anywhere.
- **Less to fill in.** One Add a note button per file, no title question when every
  artist is named, and plainer words throughout. "Same as last" is gone: it copied the
  previous artist's title onto a new drop.
- **Videos people watch are now counted, not guessed.** A video counts when a visitor keeps
  it open for 3 seconds. Loads from Cloudflare are no longer used: they included the home page
  background and every video next to the one opened. The privacy page says so.

### Fixed

- Home no longer sounds caught up when drops could not be loaded.
- **Insights counts visitors correctly.** It asked Vercel for one day's total in a way that
  always answers 0. The first update now also brings in the last 31 days, and a missed
  day fills itself in later.
- Insights says so when an update fails, instead of showing zeros and "Updated just now".
- **On Google covers the whole period.** It read only three days at a time and showed days
  Google hadn't finished counting as zeros.
- **Library shows how much storage is used.** Cloudflare refused the question it was asked.
- **The sitemap's dates are right, and stay right.** Every page said August 24. Each Studio drop
  now dates Photos or Videos itself, so Google knows when to look again.
- **"Direct or unknown" no longer counts people twice.** Someone who came from Instagram and
  opened a second page was also counted as having no source.

### Added

- **Insights shows how the site does on Google**: visits, how often it appears, what people
  searched, and which pages Google has seen. The sitemap was submitted in Search Console.
- Agent guidance and checks: `PRODUCT.md`, `AGENTS.md`, `npm run verify`, and a CI
  workflow that runs it on every pull request.

### Docs

- The README, setup, structure, architecture, workflow, upload, media and cache guides and the
  Studio runbook match the site again, and this changelog has the entries missing since October.
  Launch-era video guides moved to the archive. The Studio v2 spec and workspace brief are
  marked as history.

## 2026-12-02

### Added

- **BRUTALISMUS 3000** — 10 photos from the Nov 14 shoot (Chicago), at the top of the photo
  grid in the order Imanol asked for (1st through 10th).

## 2026-11-23

### Added

- **SUZY SHEER** — 6 photos from the Nov 8 shoot (Chicago), first when the photo
  grid opens, in the order Imanol asked for (1st through 6th), above PATCH+. No
  tour tag given, so they sit under artist and year.
- **PATCH+** — 5 photos from the Nov 8 shoot (Chicago), in the order Imanol asked
  for (1st through 5th), above ROSACEA BOY. No tour tag given, so they sit under
  artist and year.
- **ROSACEA BOY** — 7 photos from the Nov 8 shoot (Chicago), first when the photo
  grid opens, in the order Imanol asked for (1st through 7th), above OSAMASON. No
  tour tag given, so they sit under artist and year.

## 2026-11-06

### Changed

- Studio keeps the phone awake while uploading, names an untitled drop after its artists, and
  previews can be shared from the phone.

### Added

- **OSAMASON** — 12 photos from the Nov 1 shoot, first when the photo grid opens, in
  the order Imanol asked for (1st through 12th), above BASSVICTIM. No tour tag given, so
  they sit under artist and year.
- **BASSVICTIM** — 6 photos from the Oct 22 shoot, first when the photo grid opens, in
  the order Imanol asked for (1st through 6th), above NATION. No tour tag given, so
  they sit under artist and year.
- **NATION** — 9 photos from the Oct 23 shoot, first when the photo grid opens, in
  the order Imanol asked for (1st through 9th). No tour tag given, so they sit
  under artist and year.

## 2026-11-05

### Added

- **Studio, redesigned.** Drops open to show every file, where it went and what happened. A drop
  can hold several artists.
- **Library**: everything on the site and the video files behind it. Moving, editing, replacing or
  removing work goes out as its own drop, with a preview to approve.
- **Insights**: who visits and what they look at.
- Claude takes over a drop when Cursor can't run.
- **Visitor counts** (Vercel Web Analytics), off for visitors who ask not to be tracked, and a
  rewritten privacy policy.
- **LIGHT REMOVAL** — 10 photos from the Oct 22 shoot, above ESDEEKID so they are
  the first set when the site opens. Repeat frames of the same moment were left out
  (one of the raised-arm pair, two of the three-frame crouch burst, and one of the
  magenta pair). No tour tag given, so they sit under artist and year. Frame order.

## 2026-11-04

### Changed

- The Studio has its own address, `studio.imanolvillagomez.com`, and Cursor prepares the drops.

## 2026-10-20

### Changed

- **The runner moved from Ian's laptop to a VPS**, so drops no longer wait for the laptop to be on.
  The AI holds none of the site's keys; the runner commits, checks and uploads.
- When a drop fails, Imanol is told to text Ian instead of seeing the error.

### Added

- Imanol can delete a drop that didn't ship.

## 2026-10-08

### Changed

- **Photo and video grids load much less.** Photos load small copies made by the build, and
  videos show a still until opened or hovered.

## 2026-09-30

### Added

- **ESDEEKID** — 8 photos from the Sept 26 show (Chicago), at the top of the photo
  grid in the order Imanol asked for. No tour tag given, so they sit under artist and year.

## 2026-09-28

### Added

- **`/studio` drop page** (was `/art`) — Imanol uploads new work himself (files or whole folders,
  per-folder and per-file names/instructions, title/city/placement with one-tap
  repeats). Password or Face ID / Touch ID; files go straight to R2.
- **Laptop runner** (`scripts/art-inbox/`) — picks drops up every 10 minutes, runs
  the `imanol-publish` skill headless on an `art/<id>` branch, posts questions or a
  Vercel preview link back to the page; **hold to ship** pushes it to `main`.
- Dev-only `/api` middleware so `npm run dev` serves the API locally.
- First-visit **welcome to the studio** screen (CRT turn-on) and a guided practice
  tour that runs the whole flow locally — nothing uploads.
- New **404**: the studio's WebGL light field, a torn `404`, and a way home.
- Runbook: `documentation/ops/studio.md`.

### Changed

- R2 CORS now allows `PUT` from the site origins (for `/studio` uploads).

## 2026-09-09

### Added

- **YE** work from the September delivery: 7 photos from the September 3 stadium
  show (globe stage), tagged `YE LIVE IN CHICAGO`. First YE work on the site, and
  the first tour label that is not in the `ARTIST - TOUR NAME` form — the client's
  wording was used verbatim.
  - Files `shoot-20260903-ye-01..06.jpg` and `-08.png`; data in
    `src/constants/data/photos-shoot-20260903.json`.
  - **`-07` is intentionally skipped, not a lost file.** That URL was requested
    while the deploy was still building, and because `vercel.json` applies
    `max-age=31536000, immutable` to everything under `/images/`, Cloudflare
    cached the resulting 404 for a year. The asset was renamed to `-08.png` to
    get an uncached URL. See Known issues.
  - Photos only — this delivery contained no video.
  - The shoot leads the grid on recency alone (2026, first entry in
    `photosChronological`); no pin list was reintroduced.
  - Lead frame is the black-and-white masked portrait (`-07.png`) per client
    direction, so the JSON array order diverges from the `NN` ingest suffix — as
    with the August deliveries.

### Fixed

- **A 404 under `/images/` was cached for a year.** The `vercel.json` header rule
  `source: "/images/(.*)"` matches on the request path, so Vercel stamped
  `cache-control: public, max-age=31536000, immutable` onto *error* responses as
  well as real files. Anything that requested an image URL before that image was
  deployed — a crawler, a preview, or a deploy-verification script — got a 404
  that Cloudflare then served for a year. Confirmed on
  `shoot-20260903-ye-07.png`: origin returned 200 on every cache-busted request
  while the plain URL kept returning a cached `x-vercel-error: NOT_FOUND`.

  Vercel's `headers` config cannot condition on response status, so a 404 cannot
  be exempted directly and the only lever is the TTL. Images are now served
  `public, max-age=86400, stale-while-revalidate=2592000`:

  - Real images stay fast. `stale-while-revalidate` serves from cache
    instantly for 30 days and refreshes in the background, so a visitor never
    waits on revalidation — the practical difference from `immutable` is
    negligible, since these files are content-named and never change in place.
  - A poisoned 404 now self-heals in about a day instead of persisting for a
    year.

  The rule is also scoped to real image extensions, so any other path under
  `/images/` falls back to Vercel's conservative default rather than inheriting a
  long TTL.

  **The process rule still stands regardless:** don't request a new asset URL
  until the deploy is live. Confirm via an already-published asset or the built
  JS bundle hash, then check the new ones. The TTL fix bounds the damage; it
  doesn't make probing ahead of a deploy free.

  Note the `/videos/osamasonpreview.mp4` rule deliberately keeps
  `max-age=31536000, immutable`. It names one exact, long-committed file rather
  than a wildcard, so it carries none of the same exposure, and a video benefits
  more from the long TTL.

---

## 2026-08-24

### Added

- **Nine Vicious** work from the client delivery: 5 photos and the `SAY WHAT?`
  video (`NINE VICIOUS - EMOTIONS TOUR`, caption `SAY WHAT? | CHICAGO`).
- **`imanol-publish` skill** (`.claude/skills/imanol-publish/`) — one command takes a
  client video from the delivery folder to live on R2, handling codec conversion,
  faststart, upload and URL verification, plus reference docs for photos and
  troubleshooting.
- `CHANGELOG.md` (this file).

### Changed

- **Site-wide ordering is now purely newest → oldest.** Removed the pin lists from
  `photos.ts` and `videos.ts` entirely; order comes from the stable year sort plus
  each shoot's position in the source array.
  - Photos: ROMMULAS → DGNR8 → NINE VICIOUS → Sofaygo → SahBabii → Don Toliver → …
  - Videos: ROMMULAS (`PROBLEMA`) → NINE VICIOUS (`SAY WHAT?`) → …
  - Note: Don Toliver was previously pinned to the top and now sits in its real
    June date position.
- **Lead photo per artist** set from client direction — Rommulas, DGNR8 and Nine
  Vicious each now open with a specific chosen frame. Display order is the shoot
  JSON's array order; the `NN` filename suffix is a stable ingest identifier and no
  longer implies position.
- **Caption legend hidden** on the Videos and Photos pages. The `VideoFormatLegend`
  component is deliberately kept and ready to re-enable via `SubpageHeader`'s `aside`
  prop — it is not dead code.
- **Page headings flush left.** The Videos/Photos headers and filter bars previously
  sat in a centred `container` (capped at 1536px) while the grid ran nearly
  full-width, leaving the title indented ~165px from the content on wide screens.
  Header, filter bar and grid now share one width.

### Fixed

- **404 pages advertised themselves as indexable.** `useMetaTags` hardcoded
  `robots: index, follow` on every route, so every mistyped or stale URL — all of
  which render the 404 — invited itself into the search index. Added a `noindex`
  option, applied to the 404 and the thank-you page. The tag is still written on
  every page rather than skipped, so a noindex page can't leak its setting onto the
  next route in this single-page app.
- **`/about` had no SEO at all** — no title, description, canonical or breadcrumb
  data, and it was missing from `sitemap.xml`. In a single-page app that means it
  silently inherited whatever metadata the previously-viewed page had left behind.
  Now wired up like every other route and listed in the sitemap.
- **Duplicate `<h1>` elements** on `/about` (2) and `/other` (3). The Lost Files hero
  stacks the same words three times for its offset visual; the repeats are now
  decorative `div`s hidden from assistive tech, leaving one real heading. Styling and
  animation are untouched, so the effect is unchanged.
- **Stale sitemap.** Every `lastmod` read `2025-01-15`, which tells crawlers nothing
  has changed on pages that update most often.
- **SEO pointed at a domain that doesn't exist.** `BASE_URL` was
  `https://nolvideography.com`, which does not resolve — so canonical tags, Open
  Graph metadata, structured data, `sitemap.xml` and `robots.txt` were all sending
  search engines and link previews to a dead host. Now `https://www.imanolvillagomez.com`
  (the site 307-redirects the apex to `www`, so `www` is canonical).
  `useMetaTags` kept its own second copy of `BASE_URL`, meaning a domain change in
  one place would silently leave canonical tags on the old host — it now imports the
  single definition from `constants/seo.ts`.
- **Videos stalling for viewers on large clips.** `VIKING`, `MM3` and `PROBLEMA` were
  published as untouched 4K camera masters at 37–41 Mbps — more sustained throughput
  than an ordinary connection can hold, so playback started and then hung. Re-encoded
  to ~15 Mbps (matching `TheHellpPromo`, the 4K clip that always streamed fine),
  keeping full resolution: **667MB → 275MB total, a 59% cut**. `publish-video.sh` now
  warns above ~16 Mbps so this cannot ship unnoticed again.
- **Client deliveries no longer risk breaking the push.** `.gitignore` previously
  named each staging folder, so every new drop was unprotected until someone
  remembered to add it — and one >100MB file caught in a commit makes GitHub reject
  the entire push. Root-level directories are now ignored by default with the
  project's own directories allowlisted, so an unfamiliar client folder is invisible
  to git the moment it appears.

---

## 2026-08-23

### Added

- **Rommulas and DGNR8** work from the 8.22.26 delivery: 20 photos and the
  `PROBLEMA` video (`ROMMULAS - RHEA SILVIA TOUR`, `DGNR8 - US TOUR`).

### Changed

- Featured items pinned above the recency sort (superseded on 2026-08-24).

### Fixed

- **Photos page column order.** The grid used CSS multi-column, which fills column 1
  top-to-bottom before starting column 2 — so the newest photos stacked vertically
  instead of forming the top row. Now distributed round-robin across columns, making
  sort order read as an actual first row.
- **Black-frame thumbnails.** Added an optional `thumbnailTime` field on videos so a
  clip that opens on black can show a real frame instead (used for the NETTSPEND
  Milwaukee reel).
