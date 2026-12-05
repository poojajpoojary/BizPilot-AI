# BizPilot AI

BizPilot AI is a React dashboard backed by a FastAPI service for product
inventory, quotations, owner-approved orders, and payment tracking.

## What is connected

- Inventory is loaded from `GET /products/`; products can be added with
  `POST /products/` and stock is updated with `PATCH /products/{id}`.
- Customer orders are checked and saved by `POST /orders/quotation`.
- Orders, approvals, and rejections use the existing `/orders/` routes.
- Payment history and recording use `/orders/{id}/payments`.
- Frontend API requests use `VITE_API_BASE_URL` (see `.env.example`).
- Backend CORS allows the Vite localhost origins by default. Set
  `CORS_ORIGINS` to a comma-separated list when using different origins.

## Run the backend

From the project root:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API and interactive documentation are available at
`http://127.0.0.1:8000` and `http://127.0.0.1:8000/docs`.
The SQLite database is created in the backend working directory.

## Run the frontend

In a second terminal, from the project root:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`. Change `VITE_API_BASE_URL` in
`.env` if the backend runs at a different address.

## Current backend gaps

There is no natural-language AI chat/agent implementation or chat endpoint in
the current backend. The order form provides basic local product/quantity
extraction, then sends the structured request to `/orders/quotation` for
backend price, unit, and stock validation. A real AI chat requires an agent
implementation and a backend endpoint that accepts chat messages and returns
assistant replies/actions. Approval/rejection actions are currently presented
for explicitly saved orders; the backend does not return AI-suggested actions.

The backend also has no customer enquiry or follow-up endpoints. Those
workflows cannot yet be connected to real backend data.

## Checks

Run the frontend lint and production build from the project root:

```powershell
npm run lint
npm run build
```
