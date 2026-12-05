from pydantic import BaseModel, Field, field_validator
from typing import Optional, Literal


# Product creation
class ProductCreate(BaseModel):
    product_name: str = Field(min_length=1)
    price: float = Field(gt=0)
    stock: float = Field(ge=0)
    unit: str = "pieces"


# Product response
class ProductResponse(BaseModel):
    id: int
    product_name: str
    price: float
    stock: float
    unit: str

    class Config:
        from_attributes = True


# AI extracted product details
class OrderItemInput(BaseModel):
    product_name: str = Field(min_length=1)
    quantity: Optional[float] = Field(default=None, gt=0)
    unit: str = "pieces"
    product_details: Optional[str] = None


# AI order request
class AIOrderRequest(BaseModel):
    items: list[OrderItemInput]
    status: Literal["complete", "needs_clarification"]
    clarification_question: Optional[str] = None
    customer_name: Optional[str] = None


# Registration
class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    role: Literal["owner", "customer"]

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value):
        value = value.strip()

        if not value:
            raise ValueError("Name cannot be empty")

        return value

    @field_validator("email")
    @classmethod
    def validate_email(cls, value):
        value = value.strip().lower()

        if "@" not in value or "." not in value.split("@")[-1]:
            raise ValueError("Enter a valid email address")

        return value


# Login
class LoginRequest(BaseModel):
    email: str
    password: str
    role: Optional[Literal["owner", "customer"]] = None

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        return value.strip().lower()


# Authentication response
class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    id: int
    name: str
    email: str
    role: Literal["owner", "customer"]


# Password change
class PasswordResetRequest(BaseModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)