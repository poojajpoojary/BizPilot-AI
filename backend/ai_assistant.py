
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

from .database import get_connection

# Load the API key from backend/.env
ENV_FILE = Path(__file__).resolve().parent / ".env"
load_dotenv(ENV_FILE)

API_KEY = os.getenv("GEMINI_API_KEY")

MODEL_NAME = "gemini-3.5-flash-lite"

def get_inventory_context():
    """Read current product names, prices and stock from SQLite."""
    conn = get_connection()

    try:
        products = conn.execute(
            "SELECT name, price, stock FROM products ORDER BY name"
        ).fetchall()

        if not products:
            return "No products are currently available."

        return "\n".join(
            f"- {product['name']}: Rs. {product['price']}, "
            f"stock: {product['stock']} units"
            for product in products
        )
    finally:
        conn.close()


def ask_bizpilot(message):
    """Send a customer or owner message to Gemini."""

    if not API_KEY:
        raise RuntimeError(
            "Gemini API key not found. Check backend/.env"
        )

    if not message or not message.strip():
        raise ValueError("Please enter a message.")

    inventory = get_inventory_context()

    client = genai.Client(api_key=API_KEY)

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=message,
            config=types.GenerateContentConfig(
                system_instruction=f"""
You are BizPilot AI, a helpful business operations
assistant for Indian small businesses.

Use Indian Rupees (Rs.) when discussing prices.

Current inventory:
{inventory}

Your responsibilities:
1. Understand customer product requests.
2. Identify products and requested quantities.
3. Check the supplied inventory information.
4. Calculate estimated quotations accurately.
5. Clearly explain when stock is insufficient.
6. Ask for clarification if a product is unclear.
7. Be polite, concise and easy to understand.

Important safety rules:
- Never claim an order has been created or approved.
- Never claim inventory has been updated.
- Never deduct or modify stock.
- The business owner must approve an order separately.
- Treat the inventory above as the source of truth.
"""
            ),
        )

        if not response.text:
            raise RuntimeError("Gemini returned an empty response.")

        return response.text

    finally:
        client.close()
