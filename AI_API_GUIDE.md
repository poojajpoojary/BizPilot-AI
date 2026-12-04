# NEXORA – AI API Integration Guide

## 1. Module Information

**Module:** Gemini AI Order Assistant  
**Developer:** Member 1  
**Technology:** Python, FastAPI, Google Gemini AI  
**Purpose:** Understand multilingual customer shopping requests and extract structured product orders.

## 2. Supported Languages

The AI module currently supports:

- English
- Kannada
- Tamil
- Malayalam
- Hindi

Default language: English.

## 3. API Server

Start the AI server using:

```bash
py -3.10 -m uvicorn main:app --reload
```

Local server:

`http://127.0.0.1:8000`

Swagger documentation:

`http://127.0.0.1:8000/docs`

## 4. Available API Endpoints

### A. Get Supported Languages

**Method:** GET

**Endpoint:** `/languages`

Example response:

```json
{
  "languages": [
    "English",
    "Kannada",
    "Tamil",
    "Malayalam",
    "Hindi"
  ],
  "default_language": "English"
}
```

### B. Extract Shopping Order

**Method:** POST

**Endpoint:** `/extract-order`

Purpose: Extract product names, quantities, units and product details from customer messages.

Example request:

```json
{
  "message": "I need 5 notebooks and 2 pens",
  "preferred_language": "English"
}
```

Example response:

```json
{
  "items": [
    {
      "product_name": "notebooks",
      "quantity": 5,
      "unit": null,
      "product_details": null
    },
    {
      "product_name": "pens",
      "quantity": 2,
      "unit": null,
      "product_details": null
    }
  ],
  "status": "complete",
  "clarification_question": null
}
```

Possible status values:

- `complete`
- `needs_clarification`
- `unsupported_category`

### C. Process Complete Shopping Order

**Method:** POST

**Endpoint:** `/process-order`

Purpose:
1. Receive the customer's shopping request.
2. Extract products using Gemini AI.
3. Check quantities and unsupported categories.
4. Send valid extracted orders to Member 2's backend.
5. Return the backend response.

Example request:

```json
{
  "message": "I need 10 notebooks and 5 pens",
  "preferred_language": "English"
}
```

The AI module sends valid orders to Member 2 using:

`POST /orders/quotation`

Configured backend URL:

`http://10.10.13.3:8000/orders/quotation`

The backend must be running and reachable for this integration to work.

## 5. React Frontend Integration – Member 3

The React frontend should call:

`POST http://127.0.0.1:8000/process-order`

Example JavaScript:

```javascript
const response = await fetch(
  "http://127.0.0.1:8000/process-order",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: userMessage,
      preferred_language: selectedLanguage
    })
  }
);

const data = await response.json();
console.log(data);
```

**Important:** When React runs on another laptop, replace `127.0.0.1` with the IP address of the computer running the AI server. The AI server must be accessible over the network, and CORS must be configured if the browser requires it.

## 6. AI-to-Backend Integration – Member 2

The AI module sends the extracted order to:

`POST /orders/quotation`

The extracted order contains:

- `items`
- `product_name`
- `quantity`
- `unit`
- `product_details`
- `status`
- `clarification_question`

Only complete orders with valid positive quantities are submitted.

The AI module does not directly access the database. Member 2's backend handles database operations.

## 7. Unsupported Categories

NEXORA currently excludes:

- Clothing
- Dresses
- Shirts
- Trousers
- Sarees
- Other wearable clothing products

If unsupported products are requested, the AI returns `unsupported_category` and does not submit the order.

## 8. Environment Setup

Install dependencies:

```bash
py -3.10 -m pip install -r requirements.txt
```

Create a `.env` file containing:

```env
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

**Security:** Never upload `.env` or the actual Gemini API key to GitHub.

## 9. Current Development Status

Completed:
- Gemini AI integration
- Structured product extraction
- Quantity and unit extraction
- Clarification for missing quantities
- Unsupported clothing-category handling
- English, Kannada and Tamil extraction tests
- FastAPI endpoints
- Integration with Member 2's quotation endpoint

Planned:
- Malayalam and Hindi testing
- Image-based product understanding
- Voice-note order extraction
- Improved multilingual responses
- Further frontend integration

## 10. Module Responsibility

Member 1 is responsible for Gemini AI processing and structured order extraction.

Member 2 is responsible for backend business logic and database communication.

Member 3 is responsible for the React customer and shop-owner interfaces.

Member 4 is responsible for database coordination, data integrity and testing.