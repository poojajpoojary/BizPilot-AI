
from pydantic import BaseModel, Field
from typing import Optional, Literal


# 1. Product creation schema
class ProductCreate(BaseModel):
    product_name: str = Field(min_length=1)
    price: float = Field(gt=0)
    stock: float = Field(ge=0)
    unit: str = "pieces"


# 2. Product response schema
class ProductResponse(BaseModel):
    id: int
    product_name: str
    price: float
    stock: float
    unit: str

    class Config:
        from_attributes = True


# 3. AI Agent extracted product details
class OrderItemInput(BaseModel):
    product_name: str = Field(min_length=1)
    quantity: Optional[float] = Field(default=None, gt=0)
    unit: str = "pieces"
    product_details: Optional[str] = None


# 4. AI Agent order request schema
class AIOrderRequest(BaseModel):
    items: list[OrderItemInput]
    status: Literal["complete", "needs_clarification"]
    clarification_question: Optional[str] = None
