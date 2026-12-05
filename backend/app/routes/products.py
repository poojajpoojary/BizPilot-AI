
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Product
from app.schemas import ProductCreate, ProductResponse
from app.routes.auth import get_current_user, require_owner

router = APIRouter(prefix="/products", tags=["Inventory"])


# --------------------------------------------------
# ADD PRODUCT - OWNER ONLY
# --------------------------------------------------

@router.post("/", response_model=ProductResponse)
def add_product(
    product: ProductCreate,
    current_user=Depends(require_owner),
    db: Session = Depends(get_db),
):
    product_name = product.product_name.strip()

    existing = db.query(Product).filter(
        Product.product_name.ilike(product_name)
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Product already exists",
        )

    new_product = Product(
        product_name=product_name,
        price=product.price,
        stock=product.stock,
        unit=product.unit.strip().lower(),
    )

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return new_product


# --------------------------------------------------
# VIEW ALL PRODUCTS - AUTHENTICATED USERS
# --------------------------------------------------

@router.get("/", response_model=list[ProductResponse])
def get_products(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(Product).order_by(Product.id).all()


# --------------------------------------------------
# VIEW SINGLE PRODUCT - AUTHENTICATED USERS
# --------------------------------------------------

@router.get("/{product_id}", response_model=ProductResponse)
def get_product(
    product_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    return product


# --------------------------------------------------
# UPDATE PRODUCT - OWNER ONLY
# --------------------------------------------------

@router.patch("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    price: float | None = None,
    stock: float | None = None,
    unit: str | None = None,
    current_user=Depends(require_owner),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    if price is not None:
        if price <= 0:
            raise HTTPException(
                status_code=400,
                detail="Price must be positive",
            )

        product.price = price

    if stock is not None:
        if stock < 0:
            raise HTTPException(
                status_code=400,
                detail="Stock cannot be negative",
            )

        product.stock = stock

    if unit is not None:
        if not unit.strip():
            raise HTTPException(
                status_code=400,
                detail="Unit cannot be empty",
            )

        product.unit = unit.strip().lower()

    db.commit()
    db.refresh(product)

    return product
