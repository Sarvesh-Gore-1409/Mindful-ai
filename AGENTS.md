# MindfulStep AI — Engineering, Testing, and Git Workflow (`AGENTS.md`)

This document defines the permanent development, testing, Git commit, and GitHub push standards for the **MindfulStep AI** monorepo.

---

## 1. Repository & Branching Strategy

* **`main`**: Stable, verified, production-ready releases only. Never commit or push directly to `main` without explicit authorization.
* **`develop`**: Active integration branch for verified development work.
* **Feature / Task Branches**: `feature/*`, `fix/*`, `refactor/*`, `docs/*`, `test/*`, `hotfix/*` (branched from `develop`).
* **Prohibited Operations**: Never run `git reset --hard`, `git clean -fd`, `git push --force`, `git branch -D`, or `git commit --amend` without explicit user authorization.

---

## 2. Pre-Task Inspection

Before starting any task, inspect the repository state:
```powershell
git status
git branch --show-current
git remote -v
git log -5 --oneline
```
Do not overwrite, discard, or commit unrelated user changes, and never initialize nested `.git` repositories inside `frontend/`, `backend/`, `ai-service/`, or `browser-extension/`.

---

## 3. Mandatory Verification Before Committing

Run all applicable checks for every modified component (do not skip failing tests):

* **Frontend (`frontend/`):**
  ```powershell
  npm run typecheck
  npm run lint
  npm run test
  npm run build
  ```
* **Backend (`backend/`):**
  ```powershell
  .\mvnw.cmd clean verify
  ```
* **AI Service (`ai-service/`):**
  ```powershell
  python -m pytest
  python -m pip check
  ```
* **Database (`backend/src/main/resources/db/migration/`):**
  * Never modify an already-applied Flyway `V*__*.sql` migration; create a new forward migration instead.
* **Browser Extension (`browser-extension/`):**
  * Validate `manifest.json` (Manifest V3), consent enforcement, and domain-level minimization.

---

## 4. Security & `.gitignore` Rules

Never commit:
* `.env` files, database passwords, JWT signing secrets, Gemini API keys, GitHub tokens, or `*.pem`/`*.key`/`*.p12`/`*.jks`
* `node_modules/`, `dist/`, `coverage/`, `.vite/`, `backend/target/`, `.venv/`, `__pycache__/`, `database/backups/*` (except `.gitkeep`)
* Raw browsing histories, user PII, or private chat records

Always run `git diff --cached --stat` and `git diff --cached --check` before committing.

---

## 5. Conventional Commits & Push Workflow

Use **Conventional Commits**: `<type>(<scope>): <short imperative summary>`
* **Types:** `feat`, `fix`, `refactor`, `style`, `docs`, `test`, `chore`, `build`, `ci`, `perf`, `revert`
* **Scopes:** `landing`, `ui`, `auth`, `gen-z`, `millennial`, `dashboard`, `chatbot`, `avatar`, `career`, `timetable`, `screen-time`, `games`, `roadmap`, `focus`, `detox`, `gamification`, `progress`, `frontend`, `backend`, `database`, `ai-service`, `extension`, `security`, `api`, `testing`, `deployment`, `docs`

**Approval Gate:**
1. Present a pre-commit summary (branch, changed files, test results, security check, proposed commit message) and wait for explicit approval before running `git commit`.
2. Verify remote synchronization (`git remote -v`, `git fetch origin`, `git status -sb`) and wait for explicit push approval before running `git push`.
3. Provide a final commit & push report with the actual commit hash, branch, test results, and remote status.
