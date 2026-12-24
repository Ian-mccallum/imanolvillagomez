# /studio — Imanol's drop page

`https://studio.imanolvillagomez.com` opens Imanol’s upload workspace directly.
The existing `www.imanolvillagomez.com/studio` address also works; it stays available
for existing drafts and uploads. A VPS runner prepares each drop with Cursor and
pushes a Vercel preview. Nothing reaches `main` until Imanol explicitly confirms
**Publish to website**.

## For Imanol

1. Sign in with the existing password or a saved passkey. The Studio opens on
   **Home**: drops that need you come first, then what is on its way, then what is
   on your website. **Help → Try a practice drop** offers an optional local tour.
2. **Add work → Choose files** or **Choose folder** (or Cmd/Ctrl+0). Tap **Put in
   order**, then tap the photos first to last. Each file shows its place, and that is
   the order on the site. Each folder becomes an artist with its own name and
   instructions; **Add a note** is there for a single file.
3. **Review & send** asks for the artist and city. New work goes to the top of the
   page unless you choose **Anywhere**. Keep the page open until the upload
   finishes. Limit: 200 files per drop, 5 GB per file.
4. Home shows one next step per drop: open the preview, answer a question, or try
   again without re-uploading. **On your website** has search over the latest 40 drops.
5. Open the preview, choose **Publish to website**, then **Yes, publish this
   version**. Changes requested through **Needs changes** return to the queue
   and require a new preview approval.

`request.json` carries `ordered: true` when the page sent the files in the order
Imanol sees. The runner then tells the AI to keep that order inside each artist's
block and not to ask about it; his written instructions still win. Drops without the
field behave as before.

Unsent work is saved on that device when browser storage is available. Drafts
belong to their website address: a draft at `www` does not move to the studio
subdomain. Finish it at the original address. Refreshing during an upload keeps
the draft files but restarts the upload.

Camera previews infer missing MIME types from filenames. HEIC/HEIF uses a lazy
worker decoder; TIFF uses a lazy decoder; RAW files first try an embedded JPEG.
Heavy conversions run one at a time. Decoding limits (64 MiB conversion input,
24 megapixel TIFF, first 192 MiB RAW scan) protect browser memory. Unsupported,
corrupt or larger files show an explicit fallback and can still be sent. The
original File bytes are uploaded, never the generated thumbnail. Decoder notices
and source links are available under `/licenses/`.

Existing open tabs keep their current code and upload session when a deployment
ships. Do not tell someone to refresh or switch origins during an active upload.
New preview behavior takes effect on their next visit. Generated Vercel portfolio
previews are public; Studio credentials remain production-only. Preview readiness
requires a READY deployment URL matching the exact pushed commit and branch; a
missing/failed deployment produces a retryable failure rather than a dead preview.

The header uses the runner’s real `queue/nol-heartbeat.json`. An idle heartbeat
older than six minutes, a working heartbeat older than four hours, or an error
shows the worker as unavailable. Uploads can still queue while it is offline.
A network refresh failure is shown separately with **Try again**.

### Drop detail and Insights

**View drop** (or a card's thumbnail strip) opens `#drop/<id>`: every file as a
thumbnail with whether it went on the site, the original for viewing or download,
and the drop's history (`history` in `request.json`, written by the API and the
runner; older drops get one rebuilt from their fields). The browser makes each
thumbnail at upload (480px WebP, `inbox/<id>/thumbs/<n>.webp`); a failed one never
blocks the drop. Drops sent before thumbnails existed show their originals when
they're images under 20 MB. Nothing server-side decodes uploads: that would parse
untrusted files as the user holding the secrets.

**Insights** (`#insights/7d|30d|90d`) shows visitors from Vercel Web Analytics.
A daily Vercel cron (`/api/insights-collect`, 09:15 UTC) snapshots today and the
two days before into `analytics/daily/<date>.json` and rebuilds
`analytics/summary.json`, which is all the page reads. It also fills any of the last 31
days it never saved in full, so the first run brings in the whole month and a missed
cron repairs itself. Vercel's Hobby plan refuses anything older, so a gap longer than
that is lost. **Update now** reruns it, at most every 10 minutes.

**Which videos people watch** is counted by the public site, not by Cloudflare: opening
one video also loads its neighbours, and the home page background loads on every visit,
so file loads can't say what was watched. `FullscreenModal` calls `countVideo` once a video
has been open for 3 seconds, which sends Vercel a page view of a made-up path,
`/watch/<file>`. The collector takes those back out of the pages and page views. Vercel's
own dashboard still shows them as pages.

**How they find you** doesn't match Vercel's dashboard on purpose. Only a visitor's first page
carries where they came from, and Vercel counts them again as "no source" on the next page. The
Studio shows "Direct or unknown" as the visitors left over after the known sources.

**On Google** reads up to 90 days from Search Console on every run and saves the days that
changed. Google answers 0 for days it hasn't finished counting
(`firstIncompleteDate`); those stay empty until it has.

### Library and site edits

The build writes `dist/site-manifest.json` (`scripts/build-manifest.mjs`): every photo
and video the site shows, in order, plus video files code references directly. The
Library reads it from production (`SITE_ORIGIN`) to show what's on the site and which
R2 videos are in use. Only **unused** video files can be renamed, trashed (to
`trash/<date>/`, purged by an R2 lifecycle rule after 30 days), restored or uploaded
directly; the server rechecks use on every change and refuses all changes when it
can't read the manifest. Every change writes `audit/<yyyy-mm>/…json` (Library →
Activity).

Anything visible on the site (remove, edit details, reorder, replace) is an **edit
drop** (`kind: 'edit'`, `ops`): validated against the manifest, queued like any drop,
applied by the AI as exactly those changes, checked by reading the branch's data files
(removed ids gone, new values present), previewed, and published only with **Publish
to website**. A replaced video gets a new file name; the old one moves to trash once
the edit is live.

**Send again** copies chosen files of an earlier drop into a new drop inside R2.

The AI reports where each file went (`placements` in `result.json`); the runner keeps
a claim only if the branch's diff contains that photo/video id
(`scripts/art-inbox/placements.mjs`). Drop detail shows these as On site / Not used.

## Pieces

| Piece | Where |
|---|---|
| Page | `src/pages/StudioPage.tsx`, `src/components/art/` (tour: `Tour.tsx`) |
| API (Vercel function) | `api/art.ts` (internal name kept) — auth, presigned uploads, queue actions |
| Queue storage | R2 `inbox/<id>/request.json` + `inbox/<id>/files/*` |
| Auth storage | R2 `auth/passkeys.json`, `auth/fails.json` |
| Runner | `scripts/art-inbox/run.mjs`: laptop user timer `art-inbox.timer`, or VPS timer `nol-studio.timer` |
| VPS setup | `scripts/art-inbox/vm/setup.sh`, `vm/nolai-run` (the only thing the runner may run as nolai), `vm/doctor.sh` |
| Runner working dir | `.art-inbox/` (gitignored): `req/<id>/` downloads + `result.json`, `wt/<id>/` worktrees, `logs/` |

### Auth

- Password (`ART_KEY`) or a saved passkey is traded for a 12h HMAC-signed session
  token, kept in `sessionStorage`. The password itself is never stored client-side.
- 8 wrong passwords lock password entry for 15 minutes; passkeys still work.
- Safari only allows WebAuthn straight from a tap, so the page fetches the passkey
  challenge *before* the tap (`prepareSave` / `prepareUnlock` in `artApi.ts`) and
  the tap calls the OS prompt with nothing awaited first. Keep it that way.
- Passkeys are bound to `imanolvillagomez.com` — they won't work on `*.vercel.app`
  previews or localhost.

### What a drop may change

The AI worker does not commit or upload. The runner commits whatever it changed, then refuses to push
(drop → `failed`, details to Ian) if the branch touches anything outside:

- photos under `public/images/` (jpg/png/webp/avif, including `sized/`)
- `src/constants/data/*.json`, `src/constants/videos.ts`, `src/constants/photos.ts`
- `src/assets/posters/*.jpg`, `CHANGELOG.md`
- `public/sitemap.xml`, but only as the runner writes it: anything the AI changed there is discarded

Added lines in `videos.ts`/`photos.ts` can't contain imports, URLs, `fetch`, `window`,
`document`, `process.env`, `import.meta` and similar: a new entry only needs the helpers
already imported there. The one import allowed is a new shoot's data file
(`import x from '@/constants/data/photos-shoot-YYYYMMDD.json';`). Anything else (a component, config, the runner) is Ian's job.

**Videos:** the runner hands Claude no R2 keys. `publish-video.sh` runs in staged mode
(`ART_STAGED_UPLOADS=1`): it encodes and checks faststart, then leaves the file in the
worktree's `public/videos/`. After Claude finishes, the runner uploads every new `.mp4` there
to `videos/<name>` (names `[A-Za-z0-9._-]`, plain files only), skips one already up at the same
size (a rerun), and refuses to replace a different live video. Then it checks the public URL
answers a range request.

**Sitemap dates**: when it commits a drop, the runner sets that day's date in `public/sitemap.xml`
on Photos or Videos, whichever the drop changed, so Google knows to look again. When a drop moves onto a newer `main`,
`.gitattributes` keeps `main`'s sitemap instead of conflicting, and the runner dates it again.
Pages changed by hand are dated by hand.

**Approval** ships the exact commit Imanol previewed (`previewSha`): the runner rebases it in a
fresh worktree only it touches, rechecks the paths, and pushes to `main`.

### Statuses

`pending` (queued) → `working` → `question` | `preview` | `failed` →
`approved` (shipping) → `live`. Imanol can confirm **Delete drop** for any drop the studio isn't
working on or publishing (`pending`, `question`, `preview`, `failed`, `live`): it goes `removed`
(hidden from the page), and the next run deletes its `art/<id>` branch, worktree, R2 `inbox/<id>/`
and any videos it uploaded that `main` doesn't use. Deleting a live drop never touches the site:
its photos are in `main` and its videos are still referenced there. Each run also
prunes worktrees whose drop is gone from R2. A `working` drop older than 3.5h (laptop slept
mid-run, VPS restarted) goes back to `pending`.

## Setup

### Vercel environment (Production + Preview)

`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
`R2_BUCKET_NAME`, `R2_PUBLIC_URL` are configured for both environments. `ART_KEY`
is currently Production only; preview deployments intentionally cannot sign in to
the live Studio. Exercise authenticated UI with an isolated local fixture and
smoke-test the production API after release. Mark `ART_KEY` and the secret as Sensitive.
Redeploy after changing them.

Deployment Protection → Vercel Authentication must be **off** for previews, or
Imanol hits a Vercel login on every preview link.

### Insights environment (Production only)

| Variable | Value |
|---|---|
| `VERCEL_ANALYTICS_TOKEN` | a Vercel token limited to this project; make it at vercel.com/account/tokens (the CLI's own login can't create one) |
| `CRON_SECRET` | 32+ random characters; Vercel sends it to the cron |
| `VERCEL_PROJECT_ID` / `VERCEL_TEAM_ID` | optional; the project id defaults to `imanolvillagomez`'s |
| `GSC_SERVICE_ACCOUNT_JSON` | the service account key JSON (raw or base64); its email needs access to the Search Console property (see below) |
| `GSC_SITE` | `sc-domain:imanolvillagomez.com` (domain property) |
| `CF_ANALYTICS_TOKEN` / `CF_ZONE_ID` | Cloudflare token with Account Analytics: Read + Zone Analytics: Read; the zone id of imanolvillagomez.com. Used for the storage size in Library |
| `SITE_ORIGIN` | optional; defaults to `https://www.imanolvillagomez.com` |

Add one with `vercel env add <name> -e production --sensitive --project imanolvillagomez`,
then redeploy: a running deployment keeps its old values. To collect straight away
instead of waiting for 09:15 UTC, run
`vercel crons run /api/insights-collect --project imanolvillagomez`.

Each source is optional: without its variables its card says Ian is connecting it, and
a failed run keeps the last good numbers. Search Console data lags 2–3 days, and the
collector inspects 20 sitemap pages per run. The sitemap was submitted in Search Console on
December 23, 2026; Google rereads it by itself.

Giving the service account access: Search Console → Settings → Users and permissions →
Add user, as **Full**. In December 2026 that form refused new service accounts with "email not
found". The way around it is to let the account verify the domain itself: with its own key, ask the
Site Verification API for a `DNS_TXT` token, add that as a second TXT record at `@`, call
`webResource.insert`, then Search Console's `sites.add` for `sc-domain:imanolvillagomez.com`.
That makes it an owner, and it stays one only while its TXT record is there.

### R2 CORS

The bucket's CORS rule must allow `PUT` from the site origins (uploads go
straight from the browser to R2), including `https://studio.imanolvillagomez.com`.
The studio DNS CNAME is `98c50231f0162084.vercel-dns-017.com` (DNS only); the domain
is attached to the existing Vercel project. See
[cloudflare-r2-setup.md](./cloudflare-r2-setup.md).

### Laptop

`.env` needs the `R2_*` values, `ART_KEY`, and `VERCEL_TOKEN` (a Vercel token
scoped to the team — the runner uses it to find each preview URL). `gh` must be
logged in and `git config user.name/email` set. Then, once:

```bash
./scripts/art-inbox/install.sh
```

That installs `art-inbox.timer`: it runs ~90s after login and every 10 minutes.

### The VPS

The runner is active on the Fortivus Studio VPS (OVH VPS-1, 2 vCPU / 4GB / 40GB).
Its address is in `.harness/vps.md`, kept on Ian's machine because this repository is public.
Fortivus's `scripts/studio/vm/setup.sh` owns the box (Node 24, pinned Claude Code, firewall,
swap, updates); NOL's setup only checks for it, adds ffmpeg, and never touches Fortivus's
users, config or service. See `~/Coding/fortivus/docs/studio.md` → "The VM".

| | `nol` | `nolai` |
|---|---|---|
| Runs | `run.mjs` (`nol-studio.timer`, every 2 min) | Cursor and its builds, via `/usr/local/bin/nolai-run` |
| Has | R2, Vercel keys (root-only `/etc/nol-studio/env`), the GitHub deploy key | the selected AI provider login (`/etc/nol-studio/nolai.env`) |
| Can write | the checkout `/srv/nol` | `.art-inbox/wt/`, `.art-inbox/req/`, `node_modules/.vite-temp/` |

Both runners live in `studios.slice` (3.4GB cap for the pair, set up by NOL's setup.sh; Fortivus
joins through the drop-in `fortivus-studio.service.d/10-studios-slice.conf`). Nick comes first:
NOL runs with `Nice=10`, half the CPU weight, idle IO and `OOMScoreAdjust=500`, so a squeeze
slows NOL and, at worst, kills a NOL step (the drop fails and can be resent), never Fortivus's.
There's deliberately no lock between them: a NOL drop can run for hours, and Fortivus caps
each AI step at 25 minutes.

The worktree's `.env` holds only public values (`VITE_*`, `R2_PUBLIC_URL`). Neither NOL user
can read Fortivus's secrets and vice versa; `nol-studio-doctor` checks both directions. With
`ART_SYNC=1` the checkout follows `origin/main` (and reruns `npm ci` when the lockfile
changes), so merging to main updates the runner and skill. Optional `/etc/nol-studio/env`
values: `RESEND_API_KEY` + `ART_EMAIL_FROM` + `ART_EMAIL_TO` email Ian what the laptop shows
as popups; `ART_HEALTHCHECK_URL` is pinged after every run.

Install (the VPS's SSH key is `~/.ssh/fortivus_vm`):

```bash
scp -i ~/.ssh/fortivus_vm -r scripts/art-inbox/vm ubuntu@<vm>:~/nol-vm
ssh -i ~/.ssh/fortivus_vm ubuntu@<vm>
sudo env GIT_NAME="Ian McCallum" GIT_EMAIL="<GitHub email>" bash ~/nol-vm/setup.sh
```

The first run prints a deploy key for `Ian-mccallum/imanolvillagomez` (write access). Fill
both env files (a bucket-scoped R2 token, not the laptop's; `claude setup-token` for nolai),
rerun, then cut over: `systemctl --user disable --now art-inbox.timer` on the laptop, and
`sudo env LAPTOP_RUNNER_STOPPED=yes bash ~/nol-vm/setup.sh --start` on the VPS. Never run both.

### Cursor or Codex on the VPS

The root-owned `nolai-run` wrapper selects its backend using `ART_AGENT` in
`/etc/nol-studio/nolai.env`: `cursor`, `codex`, or `claude` (the default).
Cursor and Codex read `.claude/skills/imanol-publish/SKILL.md` directly and use the
same result JSON, staged uploads, file checks and preview approval flow.

The active VPS was switched to **Cursor** on November 4, 2026. Cursor CLI
`2026.10.22-27dcf5f` is installed for `nolai`. Authenticate as that user with
`sudo -u nolai -H env NO_OPEN_BROWSER=1 /home/nolai/.local/bin/agent login`;
`agent status` checks the account. Codex is installed but needs a separate NOL
worker login before selecting `ART_AGENT=codex`.

Cursor runs with its sandbox enabled. Ubuntu's user namespace restrictions need
an AppArmor profile for its exact `cursorsandbox` executable. The installed
`/etc/apparmor.d/nol-cursor-sandbox` uses Ubuntu's `bwrap-userns-restrict` policy,
with only the executable and profile names changed; child capabilities stay denied.
Cursor updates itself (no off switch) into a new `versions/<v>/` directory, so the
profile matches `/home/nolai/.local/share/cursor-agent/versions/*/cursorsandbox`.
This grants nothing extra: nolai owns those files either way. A profile pinned to
one version broke every drop after an update on Nov 5, 2026 (drops failed in
seconds with "Sandbox mode is enabled but not available" in the drop's log).
`nol-studio-doctor` fails if the profile isn't the versioned glob.
The global `kernel.apparmor_restrict_unprivileged_userns` remains enabled.

When switching providers, stop `nol-studio.timer`, wait for any active service to
finish, install the updated root-owned wrapper, authenticate the selected provider,
then restart the timer. Keep the laptop timer off. Verify a sandboxed prompt and
result-file write before resuming. Do not send real drops through an exhausted
provider.

**Claude backup:** when Cursor or Codex exits without writing `result.json`
(self-update, sandbox, login, quota), `nolai-run` runs Claude Code in the same
worktree with the original prompt, on the subscription token in `nolai.env`
(API keys are always unset, so it never bills usage credits). If that also
exits within two minutes without a result, the runner keeps the drop `pending`,
stops taking new drops that run, marks the worker unavailable and emails Ian.

## Operating it

Before changing a runner, fetch `origin` and compare this checkout with
`origin/main`. Read the current main-branch runbook and check the VPS timer via SSH;
a disabled laptop timer is expected after VPS cutover. Never enable the laptop
runner until the VPS runner is confirmed stopped.

```bash
# watch the runner
tail -f .art-inbox/runner.log

# run now instead of waiting for the timer (blocks until Claude finishes)
systemctl --user start art-inbox.service

# test the plumbing without running Claude
ART_DRY=1 node scripts/art-inbox/run.mjs
```

Per drop, `.art-inbox/req/<id>/` holds `files/` and `result.json` while it runs (cleared
after, downloads can be GBs) and `.art-inbox/logs/<id>-claude.log` keeps Claude's output.
For the full step-by-step, `claude --resume` from `.art-inbox/wt/<id>`.

On the VPS: `journalctl -u nol-studio -f`, `sudo systemctl start nol-studio` (run now),
`sudo nol-studio-doctor` (isolation and config checks).

### Local development

`npm run dev` serves `/api/art` through a dev-only Vite middleware
(`vite.config.ts`) using `.env`, so `/studio` works on localhost against the
real R2 bucket.

`STUDIO_FIXTURE=1 npm run dev` (launch config `studio-fixture`, port 5175) runs
the same API against an in-memory bucket seeded from `fixtures/studio/seed.mjs`:
sign in with `fixture`. Uploads, thumbnails, drop detail and Insights all work
there without touching production. Use it for UI work and browser checks.

### Cleaning up a test drop

Delete `inbox/<id>/` in R2, the `art/<id>` branch on GitHub, then locally:

```bash
git worktree remove --force .art-inbox/wt/<id>
git branch -D art/<id>
rm -rf .art-inbox/req/<id>
```

A staged video the runner already uploaded stays at `videos/<name>` in R2; delete it there too.

## Limits

- 5 GB per file (single presigned PUT).
- On the laptop, it must be awake; drops wait until the next run. The VPS checks every 2 min.
- A 4K `--web-encode` on the VPS takes about 9 min per minute of footage and peaks near 2GB
  (measured Oct 19, 2026: 10s of 4K in 90s, 1.96GB). A plain build as nolai: 19s, ~480MB.
- The runner commits with hooks disabled — the repo has stale git-lfs hooks and no
  LFS content.
