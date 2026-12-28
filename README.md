# Medimate AI — Clinical Triage Assistant

Medimate is a deployment-ready clinical triage and patient education web app powered by **NVIDIA NIM** (`meta/llama-3.3-70b-instruct` by default), a modular **FastAPI** backend, and a responsive **React + TypeScript + Tailwind CSS** frontend.

> **Medical Disclaimer:** Medimate provides informational symptom triage only and is not a substitute for professional medical diagnosis or emergency care.

## Project Structure

```text
medimate/
├── backend/          # FastAPI API, NVIDIA NIM client, safety guardrails, SQLAlchemy DB, pytest suite
├── frontend/         # React 18 + Vite + TypeScript + Tailwind CSS UI
├── ml/               # Archived offline model training & evaluation scripts
├── docs/             # Research, algorithm, design & strategy documents
├── Dockerfile        # Multi-stage production container (Node build + slim Python runtime)
├── docker-compose.yml
└── .env.example
```

## Quick Start (Local Development)

### 1. Configure Environment
Copy `.env.example` to `.env` and add your **NVIDIA NIM** API key from [build.nvidia.com](https://build.nvidia.com/):

```bash
cp .env.example .env
```

### 2. Run Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Health check: `http://localhost:8000/api/health`

### 3. Run Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to FastAPI.

## Production Deployment (Docker)

```bash
docker compose up --build -d
```

The unified container builds the React SPA and serves both the UI and API on `http://localhost:8000`.

## Running Tests

```bash
cd backend
pytest -v
```
