# PunjabiQuest — Compact Starter

Frontend: Vue 3 + Vite  
Backend: FastAPI

See RUNNING.md

## Quick start

### Backend
cd backend
python -m venv .venv
source .venv/bin/activate   # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
export OPENAI_API_KEY="sk-..."
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

### Frontend (dev)
cd frontend
npm install
npm run dev