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
    Dash --> Store["Zustand (useUIStore - sidebarOpen)"]
    Hooks["TanStack Query Hooks (useBackendHealth)"] --> Services["Axios apiClient + Zod Validation"]
    Services -->|"REST / JSON (Step 8+)"| Backend["Spring Boot Backend (:8080/api/v1)"]
```

---

## 2. State, Routing, & Error Boundaries

* **Server State (TanStack Query):** `QueryProvider` creates a stable `QueryClient` (`staleTime: 60s`, `gcTime: 5m`, no retries on `400/401/403/404/409` or mutations). `useBackendHealth(enabled = false)` stays disabled until Step 8.
* **Client UI State (Zustand):** `useUIStore` manages `sidebarOpen` without duplicating server data or storing secrets.
* **Routing & Layouts:** Semantic HTML (`header`, `nav`, `aside`, `main`, `footer`) with lazy-loaded route chunks and `Suspense` (`LoadingSpinner`).
* **Error Handling:** `ErrorBoundary` catches unexpected React render errors; `normalizeApiError` in `services/api/client.ts` sanitizes network/timeout/HTTP errors (`400`, `401`, `403`, `404`, `409`, `429`, `500`, `503`) without exposing stack traces or SQL details.
* **Implemented vs. Planned:**
  * *Implemented (Step 6):* App shell, layouts, 17 planned routes (placeholders), `apiClient`, `health.service.ts`, `useBackendHealth`, `useUIStore`, Zod env/form validation, Vitest suite.
  * *Planned (Step 7+):* Tailwind CSS, `shadcn/ui`, live backend integration (Step 8), JWT auth, and all 13 feature modules.
