# BizPilot AI

**Intelligent Business Operations Copilot**

BizPilot AI is an AI-powered business operations assistant designed to simplify business workflows, manage inventory, and handle customer orders.

## Features

- **Inventory Management:** Add, view, and update product details and stock.
- **Customer Orders:** Generate quotations from customer requirements.
- **Order Approval:** Approve or reject pending orders.
- **Stock Management:** Update inventory when orders are approved.
- **AI Assistance:** Understand customer requests and assist with business operations.

## Technology Stack

### Frontend
- React
- Vite
- JavaScript
- CSS

### Backend
- Python
- FastAPI
- SQLAlchemy
- SQLite
- Pydantic

## Project Structure

```text
BizPilot-AI/
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── models.py
│   │   └── schemas.py
│   ├── migrate_db.py
│   ├── requirements.txt
│   └── .gitignore
│
└── README.md
```

## Running the Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Backend API documentation:

http://127.0.0.1:8000/docs

## Running the Frontend

```bash
cd frontend
npm install
npm run dev
```

## Project Status

Frontend and backend development are in progress. API integration is the next step.
