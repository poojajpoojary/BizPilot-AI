
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Product, Order, OrderItem, Payment, User
from app.schemas import AIOrderRequest
from app.routes.auth import get_current_user, require_owner

router = APIRouter(
    prefix="/orders",
    tags=["Customer Orders"]
)


# --------------------------------------------------
# NORMALIZE PRODUCT UNITS
# --------------------------------------------------

def normalize_unit(unit: str) -> str:
    value = unit.strip().lower()

    aliases = {
        "piece": "pieces",
        "pieces": "pieces",
        "pc": "pieces",
        "pcs": "pieces",
        "kg": "kg",
        "kilogram": "kg",
        "kilograms": "kg",
        "g": "g",
        "gram": "g",
        "grams": "g",
        "l": "litres",
        "liter": "litres",
        "liters": "litres",
        "litre": "litres",
        "litres": "litres",
        "ml": "ml",
        "millilitre": "ml",
        "millilitres": "ml",
        "milliliter": "ml",
        "milliliters": "ml"
    }

    return aliases.get(value, value)


# --------------------------------------------------
# ORDER ACCESS VALIDATION
# --------------------------------------------------

def get_accessible_order(
    order_id: int,
    current_user: User,
    db: Session
):
    query = db.query(Order).filter(Order.id == order_id)

    if current_user.role == "customer":
        query = query.filter(
            Order.customer_id == current_user.id
        )

    order = query.first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    return order


# --------------------------------------------------
# FORMAT ORDER RESPONSE
# --------------------------------------------------

def format_order(order: Order, db: Session):
    items = db.query(OrderItem).filter(
        OrderItem.order_id == order.id
    ).all()

    return {
        "order_id": order.id,
        "customer_id": order.customer_id,
        "customer_message": order.customer_message,
        "total_amount": order.total_amount,
        "order_status": order.order_status,
        "order_date": order.order_date,
        "items": [
            {
                "product_name": item.product_name,
                "quantity": item.quantity,
                "unit": item.unit,
                "price": item.price,
                "amount": item.amount
            }
            for item in items
        ]
    }


# --------------------------------------------------
# 1. GENERATE QUOTATION
# --------------------------------------------------

@router.post("/quotation")
def generate_quotation(
    request: AIOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    if request.status == "needs_clarification":
        return {
            "status": "needs_clarification",
            "clarification_question": request.clarification_question,
            "order_saved": False
        }

    if not request.items:
        raise HTTPException(
            status_code=400,
            detail="No products found in the request"
        )

    prepared_items = []
    quotation = []

    # Validate every requested product
    for item in request.items:

        if item.quantity is None:
            return {
                "status": "needs_clarification",
                "clarification_question":
                    f"Please specify the quantity for {item.product_name}",
                "order_saved": False
            }

        requested_unit = normalize_unit(item.unit)

        if not requested_unit:
            quotation.append({
                "product": item.product_name,
                "status": "Invalid unit"
            })
            continue

        if item.product_details:
            quotation.append({
                "product": item.product_name,
                "quantity": item.quantity,
                "product_details": item.product_details,
                "status": "Product details need inventory verification"
            })
            continue

        product_name = item.product_name.strip()

        product = db.query(Product).filter(
            Product.product_name.ilike(product_name)
        ).first()

        # Match common plural names
        if not product and product_name.lower().endswith("ies"):
            singular_name = product_name[:-3] + "y"

            product = db.query(Product).filter(
                Product.product_name.ilike(singular_name)
            ).first()

        elif (
            not product
            and product_name.lower().endswith("s")
            and not product_name.lower().endswith("ss")
        ):
            singular_name = product_name[:-1]

            product = db.query(Product).filter(
                Product.product_name.ilike(singular_name)
            ).first()

        if not product:
            quotation.append({
                "product": product_name,
                "quantity": item.quantity,
                "unit": requested_unit,
                "status": "Product not found"
            })
            continue

        inventory_unit = normalize_unit(product.unit)

        if requested_unit != inventory_unit:
            quotation.append({
                "product": product.product_name,
                "requested_unit": requested_unit,
                "inventory_unit": inventory_unit,
                "status": "Unit mismatch"
            })
            continue

        prepared_items.append({
            "product": product,
            "quantity": item.quantity,
            "unit": inventory_unit
        })

    if len(prepared_items) != len(request.items):
        return {
            "status": "incomplete",
            "quotation": quotation,
            "total_amount": None,
            "order_saved": False,
            "message": "Some products need verification."
        }

    # Combine duplicate product quantities
    total_quantities = {}

    for item in prepared_items:
        product_id = item["product"].id

        total_quantities[product_id] = (
            total_quantities.get(product_id, 0)
            + item["quantity"]
        )

    # Validate available stock and calculate quotation
    total = 0

    for item in prepared_items:

        product = item["product"]
        quantity = item["quantity"]

        if product.stock < total_quantities[product.id]:
            quotation.append({
                "product": product.product_name,
                "quantity": quantity,
                "unit": item["unit"],
                "available_stock": product.stock,
                "status": "Insufficient stock"
            })
            continue

        amount = product.price * quantity
        total += amount

        quotation.append({
            "product": product.product_name,
            "quantity": quantity,
            "unit": item["unit"],
            "price_per_unit": product.price,
            "amount": amount,
            "status": "Available"
        })

    if any(item["status"] != "Available" for item in quotation):
        return {
            "status": "incomplete",
            "quotation": quotation,
            "total_amount": None,
            "order_saved": False,
            "message": "Some products are unavailable."
        }

    # Use the logged-in customer's identity
    if current_user.role == "customer":
        customer_label = f"Customer: {current_user.name} | "
        customer_id = current_user.id
    else:
        customer_name = (
            request.customer_name.strip()
            if request.customer_name
            else ""
        )

        customer_label = (
            f"Customer: {customer_name} | "
            if customer_name
            else ""
        )

        customer_id = None

    customer_message = (
        customer_label
        + "AI Agent order: "
        + ", ".join(
            f'{item["quantity"]} {item["unit"]} '
            f'{item["product"].product_name}'
            for item in prepared_items
        )
    )

    # Save order
    try:
        new_order = Order(
            customer_id=customer_id,
            customer_message=customer_message,
            total_amount=total,
            order_status="Pending Approval"
        )

        db.add(new_order)
        db.flush()

        for product_id, quantity in total_quantities.items():

            matching_item = next(
                item
                for item in prepared_items
                if item["product"].id == product_id
            )

            product = matching_item["product"]

            db.add(OrderItem(
                order_id=new_order.id,
                product_id=product.id,
                product_name=product.product_name,
                quantity=quantity,
                unit=matching_item["unit"],
                price=product.price,
                amount=product.price * quantity
            ))

        db.commit()
        db.refresh(new_order)

        return {
            "order_id": new_order.id,
            "quotation": quotation,
            "total_amount": total,
            "order_status": new_order.order_status,
            "owner_approval_required": True,
            "stock_deducted": False
        }

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not save the order"
        )


# --------------------------------------------------
# 2. APPROVE ORDER - OWNER ONLY
# --------------------------------------------------

@router.post("/{order_id}/approve")
def approve_order(
    order_id: int,
    current_user: User = Depends(require_owner),
    db: Session = Depends(get_db)
):

    order = db.query(Order).filter(
        Order.id == order_id
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.order_status != "Pending Approval":
        raise HTTPException(
            status_code=409,
            detail=f"Order cannot be approved. Current status: {order.order_status}"
        )

    items = db.query(OrderItem).filter(
        OrderItem.order_id == order_id
    ).all()

    if not items:
        raise HTTPException(
            status_code=400,
            detail="Order has no items"
        )

    try:
        products_to_update = []

        for item in items:
            product = db.query(Product).filter(
                Product.id == item.product_id
            ).with_for_update().first()

            if not product or product.stock < item.quantity:
                raise HTTPException(
                    status_code=409,
                    detail=f"Insufficient stock for {item.product_name}"
                )

            products_to_update.append(
                (product, item.quantity)
            )

        for product, quantity in products_to_update:
            product.stock -= quantity

        order.order_status = "Confirmed"

        db.commit()
        db.refresh(order)

        return {
            "message": "Order approved successfully",
            "order_id": order.id,
            "order_status": order.order_status,
            "stock_deducted": True
        }

    except Exception:
        db.rollback()
        raise


# --------------------------------------------------
# 3. REJECT ORDER - OWNER ONLY
# --------------------------------------------------

@router.post("/{order_id}/reject")
def reject_order(
    order_id: int,
    current_user: User = Depends(require_owner),
    db: Session = Depends(get_db)
):

    order = db.query(Order).filter(
        Order.id == order_id
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.order_status != "Pending Approval":
        raise HTTPException(
            status_code=409,
            detail=f"Order cannot be rejected. Current status: {order.order_status}"
        )

    order.order_status = "Rejected"

    db.commit()
    db.refresh(order)

    return {
        "message": "Order rejected successfully",
        "order_id": order.id,
        "order_status": order.order_status,
        "stock_deducted": False
    }


# --------------------------------------------------
# 4. VIEW ORDERS
# OWNER: ALL ORDERS
# CUSTOMER: OWN ORDERS ONLY
# --------------------------------------------------

@router.get("/")
def get_all_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    query = db.query(Order)

    if current_user.role == "customer":
        query = query.filter(
            Order.customer_id == current_user.id
        )

    orders = query.order_by(
        Order.id.desc()
    ).all()

    return [
        format_order(order, db)
        for order in orders
    ]


# --------------------------------------------------
# 5. VIEW INDIVIDUAL ORDER
# --------------------------------------------------

@router.get("/{order_id}")
def get_order(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    order = get_accessible_order(
        order_id,
        current_user,
        db
    )

    return format_order(order, db)


# --------------------------------------------------
# 6. RECORD PAYMENT - OWNER ONLY
# --------------------------------------------------

@router.post("/{order_id}/payments")
def record_payment(
    order_id: int,
    amount_paid: float,
    payment_method: str = "Cash",
    current_user: User = Depends(require_owner),
    db: Session = Depends(get_db)
):

    order = db.query(Order).filter(
        Order.id == order_id
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found"
        )

    if order.order_status != "Confirmed":
        raise HTTPException(
            status_code=409,
            detail="Payment allowed only for confirmed orders"
        )

    if amount_paid <= 0:
        raise HTTPException(
            status_code=400,
            detail="Payment must be greater than zero"
        )

    if not payment_method.strip():
        raise HTTPException(
            status_code=400,
            detail="Payment method cannot be empty"
        )

    payments = db.query(Payment).filter(
        Payment.order_id == order_id
    ).all()

    total_paid = sum(
        payment.amount_paid
        for payment in payments
    )

    balance = order.total_amount - total_paid

    if amount_paid > balance:
        raise HTTPException(
            status_code=400,
            detail=f"Payment exceeds remaining balance: {balance}"
        )

    try:
        new_payment = Payment(
            order_id=order_id,
            amount_paid=amount_paid,
            payment_method=payment_method.strip()
        )

        db.add(new_payment)
        db.commit()
        db.refresh(new_payment)

        total_paid += amount_paid
        remaining_balance = order.total_amount - total_paid

        return {
            "message": "Payment recorded successfully",
            "order_id": order_id,
            "amount_paid_now": amount_paid,
            "total_paid": total_paid,
            "remaining_balance": remaining_balance,
            "payment_status": (
                "Paid" if remaining_balance == 0 else "Partial"
            )
        }

    except Exception:
        db.rollback()
        raise


# --------------------------------------------------
# 7. VIEW PAYMENT HISTORY
# OWNER: ALL ORDERS
# CUSTOMER: OWN ORDERS ONLY
# --------------------------------------------------

@router.get("/{order_id}/payments")
def get_payment_history(
    order_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    order = get_accessible_order(
        order_id,
        current_user,
        db
    )

    payments = db.query(Payment).filter(
        Payment.order_id == order_id
    ).all()

    total_paid = sum(
        payment.amount_paid
        for payment in payments
    )

    balance = order.total_amount - total_paid

    return {
        "order_id": order_id,
        "order_amount": order.total_amount,
        "total_paid": total_paid,
        "remaining_balance": balance,
        "payment_status": (
            "Paid" if balance == 0
            else "Partial" if total_paid > 0
            else "Pending"
        ),
        "payments": [
            {
                "payment_id": payment.id,
                "amount_paid": payment.amount_paid,
                "payment_method": payment.payment_method,
                "payment_date": payment.payment_date
            }
            for payment in payments
        ]
    }
