
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai

# Load environment variables
BASE_DIR = Path(__file__).resolve().parent
ENV_FILE = BASE_DIR / ".env"

load_dotenv(ENV_FILE, override=True)

# Gemini configuration
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv(
    "GEMINI_MODEL",
    "gemini-3.5-flash-lite"
)

if not GEMINI_API_KEY:
    raise ValueError(
        "GEMINI_API_KEY is missing from ai_agent/.env"
    )

# Initialize Gemini client
client = genai.Client(api_key=GEMINI_API_KEY)


def ask_ai(question: str) -> str:

    if not question or not question.strip():
        return "Please enter a valid question."

    prompt = f"""
    You are BizPilot AI, an intelligent business operations assistant.

    Help users with:
    - Inventory management
    - Stock monitoring
    - Customer orders
    - Sales and business operations
    - Business insights

    Give clear, practical and simple answers.

    User question: {question}
    """

    try:
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt
        )

        if response.text:
            return response.text

        return "Gemini returned an empty response. Please try again."

    except Exception as e:
        print(f"Gemini API Error: {type(e).__name__}: {e}")

        return (
            "AI service is temporarily unavailable. "
            "Please try again later."
        )
