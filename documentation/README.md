# Documentation Index

Documentation for the NOL (Imanol) videography portfolio site.

## Start here

| Doc | Purpose |
|-----|---------|
| `imanol-publish` skill (`.claude/skills/imanol-publish/`) | **Start here for new work** — one command for video → R2, plus photos, ordering, deploy |
| [DESIGN.md](../DESIGN.md) | How the Studio looks and speaks |
| [Upload new work](./upload-new-work.md) | Longhand background behind the skill — videos (R2), photos, git policy, scripts |
| [PRODUCT.md](../PRODUCT.md), [AGENTS.md](../AGENTS.md) | What this is and must not do; how agents work and prove changes here |
| [Getting started](./getting-started.md) | Dev environment and first run |
| [Project structure](./project-structure.md) | Repo layout |
| [Architecture](./architecture.md) | System design |
| [Development guide](./development-guide.md) | Workflow and practices |
| [Setup (legacy)](./setup-legacy.md) | Older setup notes (thumbnails, `.mov` era) |

## Operations

See **[documentation/ops/](./ops/)** for hosting, cache, and video pipeline guides.

Highlights:

- [/studio drop page](./ops/studio.md) — Imanol's self-serve uploads → VPS runner → preview → publish; Library and Insights
- [Cloudflare R2 setup](./ops/cloudflare-r2-setup.md)
- [Check the video cache](./ops/verify-cache-configuration.md)

## Plans

See **[documentation/plans/](./plans/)** for feature and optimization plans (SEO, mobile/tablet, etc.).

## Archive

See **[documentation/archive/](./archive/)** for one-off incident writeups, audits, and superseded guides (CORS fixes, Git LFS, video hosting, deployment notes). Kept for history — prefer **ops/** and **upload-new-work** for current workflows.

## Feature specs

Per-feature PRDs and design docs live under **[../features/](../features/)** (use **[../template/](../template/)** to start new ones).

## Repo root

- [Main README](../README.md) — overview, env vars, npm scripts
- [Scripts catalog](../scripts/README.md)
