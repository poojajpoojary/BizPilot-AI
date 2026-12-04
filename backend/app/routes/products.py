
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Product
from app.schemas import ProductCreate, ProductResponse

router = APIRouter(prefix="/products", tags=["Inventory"])


@router.post("/", response_model=ProductResponse)
def add_product(product: ProductCreate, db: Session = Depends(get_db)):

    existing = db.query(Product).filter(
        Product.product_name.ilike(product.product_name.strip())
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Product already exists"
        )

    new_product = Product(
        product_name=product.product_name.strip(),
        price=product.price,
        stock=product.stock,
        unit=product.unit.strip().lower()
    )

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return new_product


@router.get("/", response_model=list[ProductResponse])
def get_products(db: Session = Depends(get_db)):
    return db.query(Product).order_by(Product.id).all()


@router.get("/{product_id}", response_model=ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db)):

    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    return product


@router.patch("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    price: float | None = None,
    stock: float | None = None,
    unit: str | None = None,
    db: Session = Depends(get_db)
):

    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    if price is not None:
        if price <= 0:
            raise HTTPException(
                status_code=400,
                detail="Price must be positive"
            )
        product.price = price

    if stock is not None:
        if stock < 0:
            raise HTTPException(
                status_code=400,
                detail="Stock cannot be negative"
            )
        product.stock = stock

    if unit is not None:
        if not unit.strip():
            raise HTTPException(
                status_code=400,
                detail="Unit cannot be empty"
            )
        product.unit = unit.strip().lower()

    db.commit()
    db.refresh(product)

    return product
