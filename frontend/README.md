# MindfulStep AI — Frontend Application

## 1. Overview & Technology Stack

The MindfulStep AI frontend is a **React + TypeScript + Vite** single-page application structured with a **feature-based modular architecture**.

- **Node.js & npm:** `v24.16.0` / `npm 11.13.0`
- **Core:** React `19.3.x`, TypeScript `5.9.x` (strict mode), Vite `8.4.x`
- **Routing & Data:** React Router DOM, Axios, TanStack Query, Zustand
- **Forms & Validation:** React Hook Form, Zod, `@hookform/resolvers`
- **Visualization & Icons:** Recharts, Lucide React
- **Testing & Quality:** Vitest, React Testing Library, jsdom, ESLint, Prettier

> **Deferred to Step 7 & Step 8:** Tailwind CSS and `shadcn/ui` will be configured in **Step 7**; live Spring Boot backend integration will be verified in **Step 8**.

---

## 2. Installation & Local Development

```powershell
cd "D:\Mindful AI\MindfulStep-AI\frontend"

# Reproducible install
npm ci

# Start dev server on http://localhost:5173
npm run dev
```

---

## 3. Environment Variables

See [.env.example](.env.example). All `VITE_*` variables are validated at startup in [src/config/env.ts](src/config/env.ts) using Zod.

- **Security Rule:** All `VITE_*` variables are embedded in the client bundle—**never** place database passwords, JWT secrets, or Gemini API keys in frontend env files.

---

## 4. Folder Structure & Architecture

- `src/app/providers/` — `AppProviders` (`ErrorBoundary` + `QueryProvider`)
- `src/app/router/` — `AppRouter` with lazy-loaded routes and `Outlet` layouts
- `src/components/common/` — `LoadingSpinner`, `ErrorMessage`, `EmptyState`, `ErrorBoundary`, `PagePlaceholder`
- `src/components/layout/` — `PublicLayout`, `DashboardLayout`, `AdminLayout`, `Header`, `Footer`, `Sidebar`
- `src/pages/` — `landing/`, `auth/`, `dashboard/`, `admin/`, `errors/`
- `src/features/` — Planned domain modules (`onboarding`, `activity`, `detox`, `gamification`, `career`, `roadmap`, `chatbot`, `productivity`, `analytics`, `consent`)
- `src/services/api/` — Axios `apiClient` + error normalization (`client.ts`) and `health.service.ts`
- `src/hooks/` — TanStack Query hooks (`useBackendHealth`)
- `src/store/` — Zustand client UI state (`useUIStore`)
- `src/lib/` — `query-client.ts` and Zod validation schemas (`lib/validation/`)
- `src/config/` — Zod-validated environment config (`env.ts`)
- `src/types/` — Shared TypeScript interfaces (`api.types.ts`)

---

## 5. Available Scripts

| Command                 | Purpose                                                      |
| :---------------------- | :----------------------------------------------------------- |
| `npm run dev`           | Start Vite dev server on `http://localhost:5173`             |
| `npm run typecheck`     | Run strict TypeScript check (`tsc -b`)                       |
| `npm run lint`          | Run ESLint (`eslint .`)                                      |
| `npm run format:check`  | Verify Prettier formatting                                   |
| `npm run test`          | Run Vitest unit & component tests                            |
| `npm run test:coverage` | Run Vitest with V8 coverage report                           |
| `npm run build`         | Typecheck and build production bundle to `dist/`             |
| `npm run preview`       | Preview production bundle locally on `http://localhost:4173` |

> **Note:** `vite preview` is for local build verification only; production static hosting must configure SPA fallback routing to `index.html`.

---

## 6. Troubleshooting Guide

| Issue                            | Resolution                                                                                                               |
| :------------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| **Node.js incompatibility**      | Use Node `24 LTS` (`node --version`).                                                                                    |
| **PowerShell execution policy**  | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` if `npm.ps1` is blocked.                                       |
| **Port `5173` already in use**   | Identify owning PID via `Get-NetTCPConnection -LocalPort 5173` (`strictPort: true` prevents silent port switching).      |
| **Import alias `@/` fails**      | Confirm both `tsconfig.app.json` (`paths`) and `vite.config.ts`/`vitest.config.ts` (`resolve.alias`) map `@` -> `./src`. |
| **Invalid env error at startup** | Check `VITE_API_BASE_URL` is a valid URL and `VITE_API_TIMEOUT` is `1000–60000` ms.                                      |
| **SPA 404 on refresh in prod**   | Configure host rewrite rules to serve `index.html` for unknown client routes.                                            |
