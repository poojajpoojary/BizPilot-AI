
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ai_agent.agent import ask_ai

router = APIRouter(
    prefix="/ai",
    tags=["AI Assistant"]
)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)


@router.post("/chat")
def chat_with_ai(request: ChatRequest):

    try:
        answer = ask_ai(request.message)

        if answer.startswith("AI service is temporarily unavailable"):
            raise HTTPException(
                status_code=503,
                detail=answer
            )

        return {
            "success": True,
            "question": request.message,
            "response": answer
        }

    except HTTPException:
        raise

    except Exception as e:
        print(f"AI Route Error: {type(e).__name__}: {e}")

        raise HTTPException(
            status_code=500,
            detail="AI assistant encountered an unexpected error."
        )
