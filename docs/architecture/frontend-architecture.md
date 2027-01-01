# Frontend Architecture — MindfulStep AI

## 1. Feature-Based Modular Architecture
The frontend (`frontend/`) is built with **React**, **TypeScript** (strict mode), and **Vite**, separating presentation layouts, reusable UI primitives, server-state caching, client-side UI state, and typed API services.

```mermaid
flowchart TB
    Entry["main.tsx (StrictMode)"] --> Providers["AppProviders (ErrorBoundary + QueryProvider)"]
    Providers --> Router["AppRouter (BrowserRouter + Lazy Routes)"]
    Router --> Public["PublicLayout (Header + Outlet + Footer)"]
    Router --> Dash["DashboardLayout (Sidebar + Outlet + Footer)"]
    Router --> Admin["AdminLayout (Outlet)"]
    Dash --> Store["Zustand (UI and isolated preview stores)"]
    Dash --> Charts["Recharts (fictional sample data)"]
    Hooks["TanStack Query Hooks (useBackendHealth)"] --> Services["Axios apiClient + Zod Validation"]
    Services -->|"REST / JSON (Step 8+)"| Backend["Spring Boot Backend (:8080/api/v1)"]
```

---

## 2. State, Routing, & Error Boundaries

* **Server State (TanStack Query):** `QueryProvider` creates a stable `QueryClient` (`staleTime: 60s`, `gcTime: 5m`, no retries on `400/401/403/404/409` or mutations). Dashboard Settings enables a live health query. Opt-in development diagnostics add manual health, readiness, and system information checks.
* **Client UI State (Zustand):** `useUIStore` manages `sidebarOpen`. In-memory preview stores manage onboarding, focus, intervention, rewards, and wellness preferences. Theme is the only persisted UI setting.
* **Routing & Layouts:** Semantic HTML (`header`, `nav`, `aside`, `main`, `footer`) with lazy-loaded route chunks and `Suspense` (`LoadingSpinner`).
* **Error Handling:** `ErrorBoundary` catches unexpected React render errors; `normalizeApiError` in `services/api/client.ts` sanitizes network/timeout/HTTP errors (`400`, `401`, `403`, `404`, `409`, `429`, `500`, `503`) without exposing stack traces or SQL details.
* **Step 6 foundation:** App shell, layouts, service layer, health hook, validation, and baseline Vitest suite are recorded in commit `aa91c0d`.
* **Step 7 prototype:** Tailwind CSS v4 and shadcn/ui style the landing page, onboarding, and feature layouts. Dashboard routes exercise browser preferences, detox, focus, breaks, rewards, career exploration, roadmaps, assistant, analytics, settings, and privacy. Admin sections show development previews.
* **Integration boundary:** Authentication, browser monitoring, website enforcement, consent persistence, and external AI remain deferred. Sample datasets live in feature modules. See [Frontend and backend integration](frontend-backend-integration.md) for live query behavior and the local startup sequence.

See [Design system](design-system.md), [User interaction flow](user-interaction-flow.md), and [Contextual intervention flow](contextual-intervention-flow.md).
