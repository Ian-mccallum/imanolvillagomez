# Architecture

This document describes the architecture and design decisions of the NOL Videography application.

## Overview

The NOL Videography website is built as a modern single-page application (SPA) using React 18 with TypeScript. The architecture follows enterprise-level best practices with clear separation of concerns, type safety, and scalability in mind.

## Technology Stack

### Core

- **React 18.3+** - UI library with hooks and modern patterns
- **TypeScript 5.5+** - Type safety and developer experience
- **Vite 5.4+** - Fast build tool and development server

### Routing

- **React Router 6.26+** - Client-side routing and navigation

### Styling

- **Tailwind CSS 3.4+** - Utility-first CSS framework
- **PostCSS** - CSS processing
- **Autoprefixer** - CSS vendor prefixing

### Code Quality

- **ESLint** - Linting and code quality
- **Prettier** - Code formatting
- **TypeScript Strict Mode** - Enhanced type checking

## Architectural Principles

### 1. Separation of Concerns

The codebase is organized into distinct layers:

- **Presentation Layer** - Components and pages (UI)
- **Business Logic Layer** - Hooks, utilities, and services
- **Data Layer** - API services and data fetching
- **Configuration Layer** - Constants and environment variables

### 2. Component Composition

Components are designed to be:
- **Reusable** - Can be used across different contexts
- **Composable** - Can be combined to build complex UIs
- **Isolated** - Minimal dependencies and clear interfaces

### 3. Type Safety

TypeScript strict mode ensures:
- **Compile-time safety** - Catch errors before runtime
- **Better IDE support** - Autocomplete and refactoring
- **Self-documenting code** - Types serve as documentation

### 4. Scalability

The architecture supports:
- **Feature additions** - Easy to add new pages and features
- **Team collaboration** - Clear structure reduces conflicts
- **Maintainability** - Organized codebase is easier to maintain

## Directory Structure Philosophy

The project follows a **feature-based organization** with clear boundaries:

```
src/
├── components/     # Shared UI components
├── pages/          # Route-level components
├── hooks/          # Reusable logic (state, side effects)
├── services/       # External integrations (APIs)
├── utils/          # Pure utility functions
├── types/          # TypeScript definitions
├── constants/      # Configuration and constants
└── contexts/       # Global state management (if needed)
```

See [Project Structure](./project-structure.md) for detailed explanations.

## Data Flow

### Unidirectional Data Flow

```
User Action → Event Handler → State Update → Re-render → UI Update
```

### Service Layer Pattern

API calls are centralized in the `services/` directory:

```
Component → Hook → Service → API → Response → State → Component Update
```

This pattern provides:
- Centralized error handling
- Consistent API interface
- Easy testing and mocking
- Request/response transformation

## The Studio and publishing

```
Studio page → api/art.ts → R2 inbox → runner (VPS) + AI agent → art/<id> branch → Vercel preview
                                                    Imanol approves → main → live site
```

- `api/art.ts` is the only server code on Vercel; its helpers are in `api/_lib/`.
- Insights reads daily snapshots a Vercel cron keeps in R2, never live third-party calls.
- Full detail: [/studio runbook](./ops/studio.md).

## State Management

### Current Approach

- **Local State** - `useState` for component-specific state
- **Shared State** - React Context API (when needed)
- **Server State** - Direct API calls with hooks

### Future Considerations

For complex state management needs, consider:
- Zustand (lightweight state management)
- React Query (server state management)
- Redux Toolkit (complex global state)

## Routing Architecture

### Route Structure

- **Layout Routes** - Shared layout with header/footer
- **Nested Routes** - Pages nested within layouts
- **Private route** - `/studio` signs in with a password or passkey (`api/art.ts`)

```
/              HomePage
/work          WorkHubPage
/work/videos   VideosPage
/work/photos   PhotosPage
/other         OtherPage (lost files)
/about         AboutPage
/contact       ContactPage
/thank-you     ThankYouPage
/privacy       PrivacyPage
/studio        StudioPage (private, outside the layout; /art redirects here)
```

Routes are defined in `src/App.tsx`. `studio.imanolvillagomez.com` opens the Studio directly.

## Error Handling

### Error Boundary

Global error boundary catches React errors:

- Prevents white screen of death
- Provides user-friendly error messages
- Logs errors for debugging

### API Error Handling

API service layer handles:
- Network errors
- HTTP error status codes
- Response parsing errors
- Timeout handling (can be extended)

## Performance Considerations

### Code Splitting

- The Studio is loaded on demand (`React.lazy` in `src/App.tsx`), so visitors never download it
- The public pages ship in one bundle

### Optimization

- React.memo for expensive components (when needed)
- useMemo/useCallback for expensive computations (when needed)
- Photos load small WebP copies and videos show stills in the grids; `scripts/prepare-media.mjs` makes both before every build

### Build Optimization

- Vite optimizations (tree-shaking, minification)
- Production builds are optimized automatically

## Security

### Current Measures

- Environment variables for sensitive data
- No sensitive data in client code
- HTTPS in production
- The AI agent that prepares drops holds no storage, Vercel, Google or Cloudflare keys; the runner checks which files it changed

### Future Enhancements

- Content Security Policy (CSP) headers
- XSS protection (React handles most cases)
- CSRF protection (if backend requires)

## Browser Support

Target browsers:
- Modern browsers (last 2 versions)
- Chrome, Firefox, Safari, Edge
- Mobile browsers (iOS Safari, Chrome Mobile)

## Future Architecture Considerations

As the project grows, consider:

1. **End-to-end tests** - `npm run verify` covers types, the API, the runner and Insights, not the pages in a browser
2. **Monitoring** - Error tracking and performance monitoring
3. **Accessibility** - WCAG compliance
4. **Internationalization** - Multi-language support (if needed)

Already in place: visitor counts (Vercel Web Analytics) and CI (`.github/workflows/ci.yml`).

## Design Patterns Used

- **Component Pattern** - Reusable UI components
- **Service Pattern** - API abstraction layer
- **Hook Pattern** - Reusable stateful logic
- **Error Boundary Pattern** - Error handling
- **Layout Pattern** - Shared page structure
