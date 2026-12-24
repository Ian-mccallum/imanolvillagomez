# NOL Videography Website

Imanol Villagomez's portfolio site, and the private Studio at `/studio` where he puts new work on it himself. What it is and must not do: [PRODUCT.md](PRODUCT.md).

## Tech Stack

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **React Router** - Client-side routing
- **ESLint + Prettier** - Code quality and formatting
- **Vercel** - Hosting, the `/studio` API (`api/art.ts`), visitor counts
- **Cloudflare R2** - Video files and Studio uploads

## Project Structure

```
api/                 # The Studio's API: one Vercel function, helpers in _lib/
scripts/art-inbox/   # The runner that prepares and publishes Studio drops
src/
├── assets/          # Static assets (images, fonts, etc.)
├── components/      # Reusable components
│   ├── art/        # The Studio (insights/ and library/ inside)
│   ├── video/      # Video and photo grids, fullscreen viewers
│   ├── layout/     # Layout components (Header, Footer, Layout)
│   ├── ui/         # UI components (Button, Input, etc.)
│   └── error/      # Error handling components
├── constants/       # App constants and configuration
├── contexts/        # React Context providers (if needed)
├── hooks/           # Custom React hooks
├── pages/           # Page components
├── services/        # API services and external integrations
├── types/           # TypeScript type definitions
└── utils/           # Utility functions
```

## Getting Started

### Prerequisites

- Node.js 22 (what CI runs) and npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

### Code Quality

```bash
# Types, tests and Studio lint: what CI runs on every pull request
npm run verify

# Lint code
npm run lint

# Format code
npm run format

# Type check
npm run type-check
```

## Environment Variables

Copy the example env file and set values (secrets never go in git):

```bash
cp .env.example .env
```

See **`.env.example`** for **`VITE_R2_PUBLIC_URL`** (public URL for video assets) vs **`R2_*`** variables (upload scripts, and the `/studio` API on Vercel). `/studio` also needs **`ART_KEY`** on Vercel, its Insights page needs the variables listed in the runbook, and the runner needs **`VERCEL_TOKEN`** — see [studio.md](documentation/ops/studio.md).

## Portfolio media — adding new videos & photos

**Start here — the `imanol-publish` skill** (`.claude/skills/imanol-publish/`). One command
takes a video from the client folder to live on R2, with faststart and bitrate checks
that prevent the two ways a video ships broken:

```bash
.claude/skills/imanol-publish/scripts/publish-video.sh "<source>" "<Name.mp4>"
```

**Imanol can also drop work himself** at `/studio` — a runner on a VPS feeds it through the
same skill and hands him a preview to approve. Runbook:
**[documentation/ops/studio.md](documentation/ops/studio.md)**.

**Longhand background:**

- **[documentation/upload-new-work.md](documentation/upload-new-work.md)**

Summary:

1. Portfolio video files are hosted on **Cloudflare R2** (`videos/<filename>.mp4`); the app resolves URLs via **`VITE_R2_PUBLIC_URL`**.
2. Almost all **`public/videos/*.mp4`** are **gitignored** (see `.gitignore`); only **`osamasonpreview.mp4`** may be tracked for local homepage fallback — do **not** commit bulk MP4s.
3. After editing **`src/constants/videos.ts`** and placing files under **`public/videos/`**, run **`scripts/upload-to-r2.js`** (selective uploads recommended via **`newWork/upload-batch.txt`**).
4. **`HEVC / H.265`** exports often fail in Chrome/Firefox; re-encode with **`scripts/reencode-hevc-to-h264-web.sh`** before uploading.
5. Stills live under **`public/images/`**; register them in **`src/constants/photos.ts`** (or linked JSON — see playbook).

One-time Cloudflare setup (bucket, custom domain, CORS): **[documentation/ops/cloudflare-r2-setup.md](documentation/ops/cloudflare-r2-setup.md)** · Full doc index: **[documentation/README.md](documentation/README.md)** · Script catalog: **[scripts/README.md](scripts/README.md)**.

## Features

- ✅ TypeScript strict mode
- ✅ Path aliases for clean imports
- ✅ Error boundary for error handling
- ✅ Responsive layout structure
- ✅ SEO-friendly routing
- ✅ Code quality tools (ESLint, Prettier)
- ✅ Production-ready build configuration
- ✅ Video portfolio gallery with fullscreen modal
- ✅ Contact form with FormSubmit integration and CAPTCHA
- ✅ Thank you page after form submission
- ✅ Scroll-to-top on route changes
- ✅ Custom video rotation support (270° for portrait videos)
- ✅ Animation libraries (Framer Motion)
- ✅ Image gallery with fullscreen viewer
- ✅ `/studio` — private drop page for new work (password / Face ID): upload, preview, publish, edit what's on the site, and see who visits. A VPS runner prepares each drop with an AI agent; nothing goes live until Imanol approves the preview
- ✅ Privacy-friendly visitor counts (Vercel Web Analytics), including which videos people watch

## SEO Features

- ✅ Dynamic page titles with `usePageTitle` hook
- ✅ Comprehensive meta tags (descriptions, Open Graph, Twitter Cards)
- ✅ Structured data (Schema.org) - Person, ProfessionalService, Breadcrumbs, FAQ
- ✅ Canonical URLs for all pages
- ✅ XML sitemap (`/sitemap.xml`), submitted to Google Search Console; Studio drops keep its dates current
- ✅ Robots.txt configuration
- ✅ Optimized alt text for images
- ✅ Semantic HTML structure

## Contact Form

The contact form is fully functional with:
- FormSubmit integration for email delivery
- CAPTCHA protection against bots
- Email: `imanolV20@icloud.com`
- Thank you page with navigation options
