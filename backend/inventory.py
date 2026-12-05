from database import get_connection
import sqlite3


def check_stock(product_name, quantity):
    if not isinstance(quantity, int) or quantity <= 0:
        return {"available": False, "message": "Quantity must be a positive whole number"}

    conn = get_connection()
    product = conn.execute(
        "SELECT * FROM products WHERE name = ? COLLATE NOCASE",
        (product_name,)
    ).fetchone()
    conn.close()

    if product is None:
        return {"available": False, "message": f"{product_name} not found"}

    return {
        "available": product["stock"] >= quantity,
        "product": product["name"],
        "price": product["price"],
        "requested_quantity": quantity,
        "available_stock": product["stock"],
        "message": "Stock available" if product["stock"] >= quantity else "Insufficient stock"
    }


def create_order(customer, items):
    if not customer or not customer.strip():
        raise ValueError("Customer name is required")

    if not items:
        raise ValueError("At least one product is required")

    conn = get_connection()

    try:
        conn.execute("BEGIN IMMEDIATE")

        validated_items = []
        total = 0

        for item in items:
            name = item.get("name", "").strip()
            quantity = item.get("quantity")

            if not name:
                raise ValueError("Product name is required")

            if not isinstance(quantity, int) or isinstance(quantity, bool) or quantity <= 0:
                raise ValueError(f"Invalid quantity for {name}")

            product = conn.execute(
                "SELECT * FROM products WHERE name = ? COLLATE NOCASE",
                (name,)
            ).fetchone()

            if product is None:
                raise ValueError(f"Product not found: {name}")

            if product["stock"] < quantity:
                raise ValueError(
                    f"Insufficient stock for {name}. Available: {product['stock']}"
                )

            line_total = product["price"] * quantity
            total += line_total

            validated_items.append({
                "product_id": product["id"],
                "name": product["name"],
                "quantity": quantity,
                "price": product["price"],
                "line_total": line_total
            })

        cursor = conn.execute(
            """INSERT INTO orders (customer, total, status)
               VALUES (?, ?, 'pending_approval')""",
            (customer.strip(), total)
        )

        order_id = cursor.lastrowid

        for item in validated_items:
            conn.execute(
                """INSERT INTO order_items
                   (order_id, product_id, quantity, price)
                   VALUES (?, ?, ?, ?)""",
                (order_id, item["product_id"], item["quantity"], item["price"])
            )

        conn.execute(
            "INSERT INTO activity_logs (action, details) VALUES (?, ?)",
            ("ORDER_CREATED", f"Order #{order_id} created for {customer}. Total Rs.{total}")
        )

        conn.commit()

        return {
            "order_id": order_id,
            "customer": customer.strip(),
            "items": validated_items,
            "total": total,
            "status": "pending_approval",
            "message": "Quotation created. Waiting for owner approval."
        }

    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def approve_order(order_id):
    conn = get_connection()

    try:
        conn.execute("BEGIN IMMEDIATE")

        order = conn.execute(
            "SELECT * FROM orders WHERE id = ?",
            (order_id,)
        ).fetchone()

        if order is None:
            raise ValueError("Order not found")

        if order["status"] != "pending_approval":
            raise ValueError("Order is not awaiting approval")

        items = conn.execute(
            """SELECT oi.product_id, oi.quantity, p.name, p.stock
               FROM order_items oi
               JOIN products p ON p.id = oi.product_id
               WHERE oi.order_id = ?""",
            (order_id,)
        ).fetchall()

        if not items:
            raise ValueError("Order has no items")

        for item in items:
            if item["stock"] < item["quantity"]:
                raise ValueError(
                    f"Insufficient stock for {item['name']}. "
                    f"Available: {item['stock']}"
                )

        for item in items:
            conn.execute(
                "UPDATE products SET stock = stock - ? WHERE id = ?",
                (item["quantity"], item["product_id"])
            )

        conn.execute(
            "UPDATE orders SET status = 'approved' WHERE id = ?",
            (order_id,)
        )

        conn.execute(
            "INSERT INTO activity_logs (action, details) VALUES (?, ?)",
            ("ORDER_APPROVED", f"Order #{order_id} approved and stock deducted")
        )

        conn.commit()

        return {
            "order_id": order_id,
            "status": "approved",
            "message": "Order approved. Inventory updated successfully."
        }

    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_orders():
    conn = get_connection()

    rows = conn.execute(
        "SELECT * FROM orders ORDER BY id DESC"
    ).fetchall()

    orders = []

    for row in rows:
        items = conn.execute(
            """SELECT p.name, oi.quantity, oi.price
               FROM order_items oi
               JOIN products p ON p.id = oi.product_id
               WHERE oi.order_id = ?""",
            (row["id"],)
        ).fetchall()

        orders.append({
            "id": row["id"],
            "customer": row["customer"],
            "total": row["total"],
            "status": row["status"],
            "items": [dict(item) for item in items]
        })

    conn.close()
    return orders
