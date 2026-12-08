# MindfulStep AI — Frontend Application

## 1. Overview & Technology Stack

The MindfulStep AI frontend is a **React + TypeScript + Vite** single-page application structured with a **feature-based modular architecture**.

- **Node.js & npm:** `v24.16.0` / `npm 11.13.0`
- **Core:** React `19.3.x`, TypeScript `5.9.x` (strict mode), Vite `8.4.x`
- **Routing & Data:** React Router DOM, Axios, TanStack Query, Zustand
- **Forms & Validation:** React Hook Form, Zod, `@hookform/resolvers`
- **Design and visualization:** Tailwind CSS 4.3.5, shadcn/ui (Radix Nova), Geist, Recharts, Lucide React
- **Testing & Quality:** Vitest, React Testing Library, jsdom, ESLint, Prettier

Start at `/` and choose **Start Your Mindful Journey**, or open `/dashboard` to explore the Student preview. Onboarding and Settings let you switch to the Knowledge Worker experience. The prototype runs with sample data, scripted guidance, and local state. Dashboard Settings checks Spring Boot liveness. The health check does not affect local prototype state.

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

See [.env.example](.env.example). All `VITE_*` variables are validated at startup in [src/config/env.ts](src/config/env.ts) using Zod. Configure `VITE_API_BASE_URL` before a production build and set `VITE_API_TIMEOUT_MS` between 1000 and 60000. `VITE_ENABLE_INTEGRATION_DIAGNOSTICS=true` enables `/dev/integration` in Vite development builds. The AI Service check uses Spring Boot endpoints and needs no AI service key or URL in React. See the [integration guide](../docs/architecture/frontend-backend-integration.md).

- **Security Rule:** All `VITE_*` variables are embedded in the client bundle—**never** place database passwords, JWT secrets, or Gemini API keys in frontend env files.

---

## 4. Folder Structure & Architecture

- `src/app/providers/` — `AppProviders` (`ErrorBoundary` + `QueryProvider`)
- `src/app/router/` — `AppRouter` with lazy-loaded routes and `Outlet` layouts
- `src/components/common/` — `LoadingSpinner`, `ErrorMessage`, `EmptyState`, `ErrorBoundary`, `PagePlaceholder`
- `src/components/layout/` — `PublicLayout`, `DashboardLayout`, `AdminLayout`, `Header`, `Footer`, `Sidebar`
- `src/pages/` — `landing/`, `onboarding/`, `auth/`, `dashboard/`, `admin/`, `errors/`
- `src/components/ui/` and `src/components/charts/` — shadcn/ui primitives and reusable analytics panels
- `src/features/` — Local wellness, goal discovery, career and roadmap, assistant, analytics, and privacy interactions
- `src/services/api/` — Axios `apiClient` + error normalization (`client.ts`) and `health.service.ts`
- `src/hooks/` — TanStack Query hooks (`useBackendHealth`)
- `src/store/` — Zustand UI and in-memory prototype state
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
| **PowerShell execution policy**  | Use `npm.cmd` (for example, `npm.cmd run dev`) if PowerShell blocks `npm.ps1`.                                           |
| **Port `5173` already in use**   | Identify owning PID via `Get-NetTCPConnection -LocalPort 5173` (`strictPort: true` prevents silent port switching).      |
| **Import alias `@/` fails**      | Confirm both `tsconfig.app.json` (`paths`) and `vite.config.ts`/`vitest.config.ts` (`resolve.alias`) map `@` -> `./src`. |
| **Invalid env error at startup** | Check `VITE_API_BASE_URL` is a valid URL and `VITE_API_TIMEOUT_MS` is `1000–60000` ms.                                   |
| **SPA 404 on refresh in prod**   | Configure host rewrite rules to serve `index.html` for unknown client routes.                                            |
