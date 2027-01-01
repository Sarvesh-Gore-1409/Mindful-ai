# MindfulStep AI — FastAPI AI/ML Microservice (`ai-service/`)

Independent Python FastAPI service for MindfulStep AI. Spring Boot (`backend/`) remains responsible for authentication, authorization, MySQL persistence, and orchestrating internal calls to this service on `http://127.0.0.1:8000`.

## Architecture & Scope

* **Port:** `127.0.0.1:8000`
* **No MySQL access:** Database ownership stays strictly in `backend/`.
* **Current scope** covers health, service metadata, Gemini generation for Mochi, and structured career assistance.

## Folder Structure

```text
ai-service/
├── app/
│   ├── main.py              # FastAPI app factory, CORS, correlation middleware, lifespan
│   ├── api/                 # API router and versioned endpoints (/api/v1/health, /api/v1/info)
│   ├── core/                # Pydantic Settings, structured JSON logging, exception handlers
│   ├── schemas/             # Standardized ApiResponse[T] and endpoint DTOs
│   ├── services/            # System and inference service modules
│   ├── models/              # Reserved for future Scikit-learn wrappers and local artifacts
│   └── utils/               # Request-ID validation and contextvar helpers
├── tests/                   # Pytest unit and FastAPI TestClient suites
├── requirements.txt
├── pytest.ini
├── .env.example
├── .gitignore
└── README.md
```

## Windows Installation & Setup

> Verified locally using **Python 3.14.5** (note: Python 3.12+ is compatible; if you also have Python 3.12 installed via `py -3.12`, substitute it when creating `.venv`).

From `ai-service/` in Windows PowerShell:

```powershell
# 1. Create an isolated virtual environment (use Python 3.12 or 3.14+)
python -m venv .venv

# 2. Activate the virtual environment
.\.venv\Scripts\Activate.ps1

# 3. Install dependencies
python -m pip install -r requirements.txt

# 4. Copy the environment template for local runs
Copy-Item .env.example .env
```

Set `AI_SERVICE_API_KEY` to the same secret used by Spring Boot. FastAPI reads the process environment or its local `.env` file. The shared key belongs only in server configuration. See the [integration setup and response codes](../docs/api/ai-service-integration.md).

## Running Locally on `127.0.0.1:8000`

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Or run the module entrypoint:

```powershell
.\.venv\Scripts\python.exe -m app.main
```

## Endpoints & Swagger Documentation

| Endpoint | Purpose | Availability |
| --- | --- | --- |
| `GET /api/v1/health` | Service liveness & version | Requires `X-AI-Service-Key` |
| `GET /api/v1/info` | Service name, version, environment, sanitized Gemini readiness | Requires `X-AI-Service-Key` |
| `GET /docs` | Interactive Swagger UI | Non-production (`APP_ENV != production`) |
| `GET /openapi.json` | OpenAPI 3 specification | Non-production (`APP_ENV != production`) |

## Live Mochi

Set `GEMINI_API_KEY` and `GEMINI_ENABLED=true` in this service’s ignored `.env` to use Google. The internal `POST /api/v1/chat/generate` endpoint requires the server-to-server key. See [configuration and chat APIs](../docs/api/mochi-gemini.md).

The authenticated internal `POST /api/v1/career/personalize` endpoint ranks a supplied shortlist or recommends a study pace. See the [career guidance contract](../docs/api/career-guidance.md).

## Testing & Verification

```powershell
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m pip check
```
