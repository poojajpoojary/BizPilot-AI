
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from database import get_connection, create_database
from inventory import check_stock, create_order, approve_order, get_orders
from backend.ai_assistant import ask_bizpilot

app = FastAPI(title="BizPilot AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request models

class OrderItem(BaseModel):
    name: str
    quantity: int = Field(gt=0)


class OrderRequest(BaseModel):
    customer: str
    items: list[OrderItem]


class StockRequest(BaseModel):
    name: str
    quantity: int = Field(gt=0)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=5000)


# Database startup

@app.on_event("startup")
def startup():
    create_database()


# Basic routes

@app.get("/")
def home():
    return {"message": "BizPilot AI API is running!"}


@app.get("/api/health")
def health():
    return {"status": "healthy"}


# Inventory routes

@app.get("/api/products")
def get_products():
    conn = get_connection()

    try:
        rows = conn.execute(
            "SELECT id, name, price, stock FROM products ORDER BY id"
        ).fetchall()

        return [dict(row) for row in rows]
    finally:
        conn.close()


@app.get("/api/dashboard")
def get_dashboard():
    conn = get_connection()

    try:
        total_products = conn.execute(
            "SELECT COUNT(*) FROM products"
        ).fetchone()[0]

        pending_orders = conn.execute(
            "SELECT COUNT(*) FROM orders WHERE status = 'pending_approval'"
        ).fetchone()[0]

        low_stock = conn.execute(
            "SELECT COUNT(*) FROM products WHERE stock <= 10"
        ).fetchone()[0]

        revenue = conn.execute(
            "SELECT COALESCE(SUM(total), 0) FROM orders WHERE status = 'approved'"
        ).fetchone()[0]

        return {
            "total_products": total_products,
            "pending_orders": pending_orders,
            "low_stock_items": low_stock,
            "today_revenue": revenue,
        }
    finally:
        conn.close()


# Order routes

@app.get("/api/orders")
def list_orders():
    return get_orders()


@app.post("/api/stock/check")
def stock_check(request: StockRequest):
    return check_stock(request.name, request.quantity)


@app.post("/api/orders")
def create_new_order(request: OrderRequest):
    try:
        items = [item.model_dump() for item in request.items]
        return create_order(request.customer, items)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.post("/api/orders/{order_id}/approve")
def approve_existing_order(order_id: int):
    try:
        return approve_order(order_id)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


# Gemini AI assistant route

@app.post("/api/assistant/chat")
def assistant_chat(request: ChatRequest):
    try:
        reply = ask_bizpilot(request.message)

        return {
            "success": True,
            "reply": reply,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except RuntimeError as error:
        raise HTTPException(
            status_code=503,
            detail=str(error),
        )

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="The AI assistant could not process your request. Please try again.",
        )
