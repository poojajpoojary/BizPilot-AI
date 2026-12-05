import os

from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware

from app.database import engine, Base
from app import models
from app.routes import products, orders, auth, ai

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="BizPilot AI",
    description="Intelligent Business Operations Copilot",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(ai.router)

app.include_router(
    products.router,
    dependencies=[Depends(auth.get_current_user)]
)

app.include_router(
    orders.router,
    dependencies=[Depends(auth.get_current_user)]
)

@app.get("/")
def home():
    return {
        "message": "Welcome to BizPilot AI",
        "status": "Backend is running successfully"
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "database": "connected"
    }
