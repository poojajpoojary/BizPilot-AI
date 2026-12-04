
import os
import requests

from typing import Optional, List
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from dotenv import load_dotenv
from google import genai
from google.genai import types


# --------------------------------------------------
# 1. LOAD ENVIRONMENT VARIABLES
# --------------------------------------------------

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    raise ValueError(
        "GEMINI_API_KEY is missing from the .env file."
    )

client = genai.Client(api_key=GEMINI_API_KEY)


# --------------------------------------------------
# 2. BACKEND CONFIGURATION
# --------------------------------------------------

BACKEND_URL = "http://10.10.13.3:8000/orders/quotation"

GEMINI_MODEL = "gemini-3.5-flash-lite"

app = FastAPI(
    title="NEXORA AI Order Assistant",
    description=(
        "AI-powered multilingual smart shopping "
        "and order management assistant."
    ),
    version="4.1"
)


# --------------------------------------------------
# 3. DATA MODELS
# --------------------------------------------------

class CustomerMessage(BaseModel):
    message: str = Field(
        min_length=1,
        description="Customer's shopping request."
    )


class OrderItem(BaseModel):
    product_name: str

    quantity: Optional[float] = None

    unit: Optional[str] = None

    product_details: Optional[str] = None


class OrderExtraction(BaseModel):
    items: List[OrderItem]

    status: str

    clarification_question: Optional[str] = None


# --------------------------------------------------
# 4. GEMINI AI ORDER EXTRACTION
# --------------------------------------------------

def extract_order(message: str):

    if not message or not message.strip():
        raise HTTPException(
            status_code=400,
            detail="Please enter a shopping request."
        )

    prompt = f"""
You are the AI shopping assistant for NEXORA.

NEXORA is an AI-powered multilingual smart shopping
and order management system.

SUPPORTED PRODUCT CATEGORIES:

NEXORA supports:

- Groceries
- Electronics
- Stationery
- Household products
- Hardware
- Beauty products
- Furniture
- Construction materials
- Kitchen products
- Other non-clothing products

UNSUPPORTED CATEGORIES:

NEXORA DOES NOT support:

- Clothing
- Dresses
- Shirts
- Trousers
- Sarees
- Other wearable clothing products

IMPORTANT CATEGORY RULES:

1. If a customer requests an unsupported clothing
   product, do not treat it as a valid order.

2. If the message contains both supported and
   unsupported products, do not submit the order
   to the backend. Ask the customer to remove
   the unsupported products.

3. Explain politely that NEXORA does not currently
   support clothing or dresses.

4. Never silently remove unsupported products.

YOUR TASK:

Understand the customer's shopping request and
extract product information accurately.

LANGUAGE SUPPORT:

Customers may communicate in:

- English
- Kannada
- Tamil
- Malayalam
- Hindi

Understand the customer's message even when
it contains multiple languages or mixed-language
expressions.

Return clarification questions in the same
language used by the customer whenever possible.

PRODUCT EXTRACTION RULES:

1. Identify every requested product.

2. Extract the quantity for each product.

3. Quantities may be whole numbers or decimals.

Examples:

- 5 notebooks = quantity 5
- 2.5 kg rice = quantity 2.5, unit kg
- 1.5 litres milk = quantity 1.5, unit litres
- 0.75 kg sugar = quantity 0.75, unit kg
- 3 packets of biscuits = quantity 3, unit packets

4. Always return quantity as a JSON number,
   not a string.

5. If quantity is missing, return null.

6. Identify the appropriate unit when possible:
   pieces, kg, grams, litres, ml, packets,
   boxes, metres, etc.

7. Never invent quantities.

8. Preserve product brands, sizes, colours,
   specifications and other useful descriptions
   in product_details.

9. If a product quantity is missing or unclear,
   set status to "needs_clarification".

10. Ask a clear question about the missing
    quantity or information.

11. If all requested products are supported
    and all quantities are clear and positive,
    set status to "complete".

12. If no recognizable product order is found,
    return an empty items list and set status
    to "needs_clarification".

13. If unsupported clothing products are found,
    set status to "unsupported_category".

14. If the customer requests both supported and
    unsupported products, do not mark the order
    as complete.

CUSTOMER MESSAGE:

{message}

Return only structured JSON matching the
required response schema.
"""

    try:

        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=OrderExtraction
            )
        )

        if not response.text:
            raise ValueError(
                "Gemini returned an empty response."
            )

        result = OrderExtraction.model_validate_json(
            response.text
        )

        return result

    except HTTPException:
        raise

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=f"Gemini extraction failed: {str(e)}"
        )


# --------------------------------------------------
# 5. ROOT ENDPOINT
# --------------------------------------------------

@app.get("/")
def home():

    return {
        "message": "NEXORA AI Order Assistant is running.",
        "version": "4.1",
        "supported_languages": [
            "English",
            "Kannada",
            "Tamil",
            "Malayalam",
            "Hindi"
        ],
        "clothing_supported": False
    }


# --------------------------------------------------
# 6. AI EXTRACTION ENDPOINT
# --------------------------------------------------

@app.post(
    "/extract-order",
    response_model=OrderExtraction
)
def extract_order_endpoint(customer: CustomerMessage):

    result = extract_order(customer.message)

    return result


# --------------------------------------------------
# 7. COMPLETE AI + BACKEND INTEGRATION
# --------------------------------------------------

@app.post("/process-order")
def process_order(customer: CustomerMessage):

    # STEP 1: Extract customer order using Gemini

    result = extract_order(customer.message)

    # STEP 2: Check unsupported categories

    if result.status == "unsupported_category":

        return {
            "message": (
                "Clothing and dresses are not "
                "supported by NEXORA."
            ),
            "items": [
                item.model_dump()
                for item in result.items
            ],
            "status": result.status,
            "clarification_question": (
                result.clarification_question
                or "Please request a supported product."
            ),
            "backend_submitted": False
        }

    # STEP 3: Check whether clarification is needed

    if result.status != "complete":

        return {
            "message": "More information is required.",
            "items": [
                item.model_dump()
                for item in result.items
            ],
            "status": result.status,
            "clarification_question": (
                result.clarification_question
            ),
            "backend_submitted": False
        }

    # STEP 4: Validate extracted items

    if not result.items:

        return {
            "message": "No valid products were found.",
            "status": "needs_clarification",
            "backend_submitted": False
        }

    for item in result.items:

        if item.quantity is None or item.quantity <= 0:

            return {
                "message": (
                    "A valid positive quantity is required."
                ),
                "ai_extraction": result.model_dump(),
                "backend_submitted": False
            }

    # STEP 5: Submit structured JSON to Member 2 backend

    try:

        response = requests.post(
            BACKEND_URL,
            json=result.model_dump(),
            timeout=30
        )

        response.raise_for_status()

    except requests.exceptions.Timeout:

        raise HTTPException(
            status_code=504,
            detail="Backend request timed out."
        )

    except requests.exceptions.ConnectionError:

        raise HTTPException(
            status_code=503,
            detail=(
                "Cannot connect to the backend. "
                "Check that Member 2's server is running "
                "and both computers are connected "
                "to the same network."
            )
        )

    except requests.exceptions.HTTPError:

        raise HTTPException(
            status_code=response.status_code,
            detail=f"Backend error: {response.text}"
        )

    except requests.exceptions.RequestException as e:

        raise HTTPException(
            status_code=500,
            detail=f"Backend request failed: {str(e)}"
        )

    # STEP 6: Read backend response

    try:

        backend_data = response.json()

    except ValueError:

        raise HTTPException(
            status_code=502,
            detail=(
                "Backend returned an invalid JSON response."
            )
        )

    # STEP 7: Return final result

    return {
        "message": "Order processed successfully.",
        "ai_extraction": result.model_dump(),
        "backend_submitted": True,
        "backend_response": backend_data
    }


# --------------------------------------------------
# 8. RUN APPLICATION
# --------------------------------------------------

if __name__ == "__main__":

    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        reload=True
    )
