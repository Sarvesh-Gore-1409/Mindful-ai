# Contributing to MindfulStep AI

Thank you for contributing to **MindfulStep AI**. Please follow these engineering conventions to keep the monorepo clean, secure, and maintainable.

## Development Workflow

1. Follow the phase-wise development plan tracked in [docs/development-progress.md](docs/development-progress.md).
2. Always branch off `develop` for new work; never commit directly to `main`.
3. Complete and verify each step locally before opening a pull request.

## Branch Naming Conventions

* `main` — Stable, verified releases only
* `develop` — Active integration branch
* `feature/<short-description>` — New feature implementation (e.g., `feature/jwt-auth`)
* `fix/<short-description>` — Bug fixes (e.g., `fix/activity-duration`)
* `docs/<short-description>` — Documentation updates
* `refactor/<short-description>` — Code structure improvements without behavior change
* `release/<version>` — Release preparation
* `hotfix/<short-description>` — Urgent production fixes

## Commit Message Conventions

Use **Conventional Commits**:

```text
<type>(<optional-scope>): <short imperative summary>
```

Examples:
* `chore: initialize MindfulStep AI monorepo foundation`
* `feat(auth): implement user registration`
* `fix(activity): correct session duration`
* `docs: update architecture documentation`
* `test: add backend integration tests`
* `refactor: improve service structure`

## Pull Request & Code Review Guidelines

* Keep PRs focused on a single feature, fix, or documentation update.
* Describe **what** changed, **why**, and **how it was verified**.
* Ensure all automated tests, linters, and builds pass before requesting review.
* Maintain clear boundaries between `frontend/`, `backend/`, `ai-service/`, and `browser-extension/`.

## Testing Expectations

* **Backend:** Unit and integration tests for services, security rules, and REST controllers.
* **Frontend:** Component and integration tests under `frontend/tests/`.
* **AI Service:** Pytest unit tests for preprocessing, inference, and FastAPI endpoints.
* **Extension:** Unit tests for aggregation, storage, and consent checks.

## Secret Management

* **Never** commit `.env` files, database passwords, JWT signing secrets, or Gemini API keys.
* Always provide `.env.example` templates with placeholder values only.

## Documentation Requirements

* Update architecture docs in `docs/architecture/` when introducing new modules or cross-service contracts.
* Update `docs/development-progress.md` at the completion of each step.
