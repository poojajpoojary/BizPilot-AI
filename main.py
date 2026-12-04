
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

SUPPORTED_LANGUAGES = [
    "English",
    "Kannada",
    "Tamil",
    "Malayalam",
    "Hindi"
]

app = FastAPI(
    title="NEXORA AI Order Assistant",
    description=(
        "AI-powered multilingual smart shopping "
        "and order management system."
    ),
    version="5.0"
)


# --------------------------------------------------
# 3. DATA MODELS
# --------------------------------------------------

class CustomerMessage(BaseModel):
    message: str = Field(min_length=1)

    preferred_language: str = Field(
        default="English",
        description=(
            "Customer's selected language: English, "
            "Kannada, Tamil, Malayalam or Hindi."
        )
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
# 4. LANGUAGE VALIDATION
# --------------------------------------------------

def validate_language(language: str):

    normalized_language = language.strip().lower()

    for supported_language in SUPPORTED_LANGUAGES:

        if normalized_language == supported_language.lower():
            return supported_language

    raise HTTPException(
        status_code=400,
        detail=(
            "Unsupported language. Please select "
            "English, Kannada, Tamil, Malayalam or Hindi."
        )
    )


# --------------------------------------------------
# 5. GEMINI AI ORDER EXTRACTION
# --------------------------------------------------

def extract_order(message: str, preferred_language: str):

    if not message or not message.strip():

        raise HTTPException(
            status_code=400,
            detail="Please enter a shopping request."
        )

    language = validate_language(preferred_language)

    prompt = f"""
You are the AI shopping assistant for NEXORA.

NEXORA is an AI-powered multilingual smart shopping
and order management system.

CUSTOMER'S SELECTED LANGUAGE:
{language}

IMPORTANT LANGUAGE INSTRUCTIONS:

1. Understand the customer's message even if it
   contains mixed languages.

2. Respond to the customer using their selected
   language: {language}.

3. All clarification questions must be written
   in {language}.

4. If the customer asks a question, explain politely
   in {language}.

5. Product names must be preserved accurately
   in the extraction.

6. Do not translate product names in a way that
   changes their actual meaning.

SUPPORTED PRODUCT CATEGORIES:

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

UNSUPPORTED PRODUCT CATEGORIES:

- Clothing
- Dresses
- Shirts
- Trousers
- Sarees
- Other wearable clothing products

CATEGORY RULES:

1. NEXORA does not support clothing or dresses.

2. If a customer requests clothing, set status
   to "unsupported_category".

3. If supported and unsupported products are
   requested together, set status to
   "unsupported_category".

4. Do not silently remove unsupported products.

5. Ask the customer to remove unsupported products.
   Write the clarification question in {language}.

PRODUCT EXTRACTION RULES:

1. Identify every requested product.

2. Extract the quantity for each product.

3. Quantities can be whole numbers or decimals.

Examples:

- 5 notebooks = quantity 5
- 2.5 kg rice = quantity 2.5, unit kg
- 1.5 litres milk = quantity 1.5, unit litres
- 0.75 kg sugar = quantity 0.75, unit kg

4. Return quantity as a JSON number, not a string.

5. If quantity is missing, return null.

6. Identify units when possible:
   pieces, kg, grams, litres, ml, packets,
   boxes, metres, etc.

7. Never invent missing quantities.

8. Preserve brands, sizes, colours and
   specifications in product_details.

9. If a quantity is missing or unclear, set
   status to "needs_clarification".

10. Ask a clear question in {language}.

11. If all products are supported and all
    quantities are clear and positive, set
    status to "complete".

12. If no recognizable product order is found,
    return an empty items list and set status
    to "needs_clarification".

13. Use only these status values:
    "complete",
    "needs_clarification",
    "unsupported_category".

CUSTOMER MESSAGE:

{message}

Return only structured JSON matching
the required response schema.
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
# 6. ROOT ENDPOINT
# --------------------------------------------------

@app.get("/")
def home():

    return {
        "message": "NEXORA AI Order Assistant is running.",
        "version": "5.0",
        "supported_languages": SUPPORTED_LANGUAGES,
        "clothing_supported": False
    }


# --------------------------------------------------
# 7. AVAILABLE LANGUAGES ENDPOINT
# --------------------------------------------------

@app.get("/languages")
def get_languages():

    return {
        "languages": SUPPORTED_LANGUAGES,
        "default_language": "English"
    }


# --------------------------------------------------
# 8. AI EXTRACTION ENDPOINT
# --------------------------------------------------

@app.post(
    "/extract-order",
    response_model=OrderExtraction
)
def extract_order_endpoint(customer: CustomerMessage):

    language = validate_language(
        customer.preferred_language
    )

    result = extract_order(
        customer.message,
        language
    )

    return result


# --------------------------------------------------
# 9. COMPLETE AI + BACKEND INTEGRATION
# --------------------------------------------------

@app.post("/process-order")
def process_order(customer: CustomerMessage):

    # STEP 1: Validate selected language

    language = validate_language(
        customer.preferred_language
    )

    # STEP 2: Extract order using Gemini

    result = extract_order(
        customer.message,
        language
    )

    # STEP 3: Check unsupported categories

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
            ),
            "preferred_language": language,
            "backend_submitted": False
        }

    # STEP 4: Check whether clarification is needed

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
            "preferred_language": language,
            "backend_submitted": False
        }

    # STEP 5: Validate extracted products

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

    # STEP 6: Send order to Member 2 backend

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
                "Check Member 2's server and network."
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

    # STEP 7: Read backend response

    try:

        backend_data = response.json()

    except ValueError:

        raise HTTPException(
            status_code=502,
            detail=(
                "Backend returned an invalid JSON response."
            )
        )

    # STEP 8: Return final response

    return {
        "message": "Order processed successfully.",
        "ai_extraction": result.model_dump(),
        "preferred_language": language,
        "backend_submitted": True,
        "backend_response": backend_data
    }


# --------------------------------------------------
# 10. RUN APPLICATION
# --------------------------------------------------

if __name__ == "__main__":

    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        reload=True
    )
