# Getting Started

This guide will help you set up the NOL Videography project on your local machine and get started with development.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** 22 ([Download](https://nodejs.org/)), the version CI runs
- **npm** (comes with Node.js)
- **Git** ([Download](https://git-scm.com/))
- A code editor (VS Code recommended)

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd nol
```

### 2. Install Dependencies

```bash
npm install
```

This will install all project dependencies defined in `package.json`.

### 3. Environment Setup

Copy the example environment file and configure your local environment:

```bash
cp .env.example .env
```

Edit `.env` using **`/.env.example`** as the checklist. Minimum for portfolio video URLs from Cloudflare:

- **`VITE_R2_PUBLIC_URL`** — public HTTPS base for MP4 URLs (same host as your R2/custom domain serving videos; **no trailing slash**).
- **`R2_*`** — only needed to run **`node scripts/upload-to-r2.js`** locally.

Do **not** commit `.env`.

**Adding new reels or shoots:** follow **[upload-new-work.md](./upload-new-work.md)** (videos, optional photos, selective R2 upload, Vercel env).

### 4. Start Development Server

```bash
npm run dev
```

The development server will start at `http://localhost:5173` (or the next available port).

## Available Scripts

### Development

- `npm run dev` - Start the development server with hot module replacement
- `npm run preview` - Preview the production build locally

### Build & Quality

- `npm run build` - Build the project for production (outputs to `dist/`)
- `npm run lint` - Run ESLint to check for code quality issues
- `npm run format` - Format code using Prettier
- `npm run type-check` - Run TypeScript compiler in check mode (no emit)
- `npm run verify` - Types, tests and Studio lint: what CI runs on every pull request

### The Studio

`STUDIO_FIXTURE=1 npm run dev -- --port 5175`, then open `/studio` and sign in with `fixture`. It runs in memory. Plain `npm run dev` uses the real storage in `.env`.

## Project Structure Overview

```
src/
├── components/    # Reusable React components
├── pages/         # Page-level components
├── hooks/         # Custom React hooks
├── utils/         # Utility functions
├── types/         # TypeScript type definitions
├── constants/     # Application constants
├── services/      # API services
├── contexts/      # React Context providers
└── assets/        # Static assets (images, fonts, etc.)
```

For detailed information, see [Project Structure](./project-structure.md).

## Your First Change

1. Open `src/pages/HomePage.tsx`
2. Modify the content
3. Save the file
4. See your changes instantly in the browser (hot reload)

## Next Steps

- Read the [Architecture](./architecture.md) documentation to understand the system design
- Review the [Development Guide](./development-guide.md) for best practices
- Read [AGENTS.md](../AGENTS.md) for how changes are proven and published
- Read the [/studio runbook](./ops/studio.md) before touching the Studio or its runner

## Getting Help

- See [Troubleshooting](./development-guide.md#troubleshooting) for common issues
- Review existing code and the [documentation index](./README.md)
