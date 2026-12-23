# Agents

**Running a Studio drop?** (Your prompt names the `imanol-publish` skill and a `result.json` to write.) Follow that prompt and the [publish skill](.claude/skills/imanol-publish/SKILL.md) only. Don't run git commands that write, and skip the rest of this file.

Profile: web
Prove it: `npm run verify` (types, tests, Studio lint). Then use the changed flow in the browser the way a visitor or Imanol would, at 390px wide first. A change to media, `vite.config.ts` or `scripts/prepare-media.mjs` also needs `npm run build`. CI runs `verify` on every pull request; Vercel builds the preview.
Try the Studio safely: `STUDIO_FIXTURE=1 npm run dev -- --port 5175`, then `/studio`, password `fixture`. It is in memory and never touches real drops.
Git: `main` is what's live. Work on a branch, open a pull request, merge on green CI and Ian's yes. Only the Studio runner pushes to `main`, and only what Imanol approved.
Public repo: no keys, client messages, private notes or raw deliveries in any commit. A new root folder is ignored until `.gitignore` lists it.
Leave alone: `.env`, `.art-inbox/`, client delivery folders at the root, and the VPS runner unless asked. Anything PRODUCT.md forbids.

Goal: Imanol puts new work on his site from his phone without needing Ian.
Users: visitors, Imanol (Studio), Ian (builder).

Read before changing:
- What it is and must not do: [PRODUCT.md](PRODUCT.md)
- Studio look and copy: [DESIGN.md](DESIGN.md)
- Studio, runner and VPS: [documentation/ops/studio.md](documentation/ops/studio.md). Check `origin/main` and the real VPS before changing how the runner is started.
- Adding or reordering work: [the publish skill](.claude/skills/imanol-publish/SKILL.md)
- Everything else: [documentation/README.md](documentation/README.md)

After a change: add it to [CHANGELOG.md](CHANGELOG.md). Review it against [.harness/review.md](.harness/review.md). Mistakes and the check that now catches each go in `.harness/rules.md` (kept on Ian's machine, not in git).
