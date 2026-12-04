
from fastapi import FastAPI

from app.database import engine, Base
from app import models
from app.routes import products, orders, ai


# Create database tables
Base.metadata.create_all(bind=engine)


# Create FastAPI application
app = FastAPI(
    title="BizPilot AI",
    description="Intelligent Business Operations Copilot",
    version="1.0.0"
)


# Register API routers
app.include_router(products.router)
app.include_router(orders.router)
app.include_router(ai.router)


# Home endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to BizPilot AI",
        "status": "Backend is running successfully"
    }


# Health check endpoint
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "database": "connected"
    }
