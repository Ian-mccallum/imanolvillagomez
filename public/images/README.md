# Images Directory

This directory contains image assets that are served directly from the public folder.

## Usage

Images in this directory can be referenced directly in your code:

```tsx
// In HTML/JSX
<img src="/images/logo.png" alt="Logo" />

// Or with require/import in component code
<img src="/images/hero-image.jpg" alt="Hero" />
```

## Naming Convention

**New work uses the shoot convention** — this is what to follow when adding photos:

```
shoot-<YYYYMMDD>-<artist>-<NN>.jpg
```

- `YYYYMMDD` — the date the photos were **taken**, not the delivery date.
- `<artist>` — lowercase, no spaces (`rommulas`, `dgnr8`, `ninevicious`, `ye`).
- `<NN>` — zero-padded, assigned once at ingest in ascending camera frame order.

Examples: `shoot-20260903-ye-01.jpg`, `shoot-20260814-dgnr8-03.jpg`.
`.png` is fine where the source was a PNG (e.g. `shoot-20260903-ye-08.png`) —
deliverables are not re-encoded.

> **`NN` is an identifier, not a position.** Display order is the shoot JSON's
> array order. The two start out matching and deliberately diverge whenever a
> client asks for a specific frame to lead. Renaming files to reorder would churn
> every entry and achieve nothing — reorder the JSON instead.

### Legacy convention

Pre-2026 archive stills use `{artistname}-{number}.jpeg` (`yunglean-1.jpeg`,
`osamason-3.jpeg`, `thehellp-4.jpeg`). These are stable — don't rename them.

## What's on the site

`src/constants/photos.ts` and the JSON files it imports are the list. The Studio's Library shows
the same thing with thumbnails.

## Image References

Photos are registered per shoot in `src/constants/data/photos-shoot-<YYYYMMDD>.json`
and imported into `src/constants/photos.ts`, which attaches the tour label and
concatenates shoots newest-first. Only the pre-2026 archive is inlined directly in
`photos.ts`.

> **The JSON date and the filename date can differ.** The data file is named for the
> **delivery**, the image files for the **shoot** — one drop can carry several shoot
> dates. `photos-shoot-20260822.json` holds `shoot-20260820-rommulas-*` alongside
> `shoot-20260814-dgnr8-*`. Don't infer one name from the other.

Each photo entry includes:
- `id`: Unique identifier, continuing the global `photo-2026-NNN` sequence
- `imageUrl`: Path to image (e.g., `/images/shoot-20260903-ye-01.jpg`)
- `client`: Artist/client name — rendered **verbatim**, not auto-uppercased
- `year`: Year of the photo (drives the newest-first sort)

Tour labels live in `photos.ts`, not the JSON, and drive the Tour filter — a typo
creates a duplicate filter entry rather than an error.

See the `imanol-publish` skill (`.claude/skills/imanol-publish/references/photos.md`)
for the full ingest procedure.

## Small copies

Add the original only. `npm run build` makes the WebP copies visitors load (`sized/`) and records
each photo's size and colour. Commit what it makes, and don't edit `sized/` by hand.
