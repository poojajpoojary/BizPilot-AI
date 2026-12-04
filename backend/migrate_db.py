from sqlalchemy import inspect, text
from app.database import engine

inspector = inspect(engine)

with engine.begin() as connection:

    product_columns = [
        column["name"]
        for column in inspector.get_columns("products")
    ]

    if "unit" not in product_columns:
        connection.execute(text(
            "ALTER TABLE products ADD COLUMN unit VARCHAR NOT NULL DEFAULT 'pieces'"
        ))
        print("Added unit column to products.")

    order_item_columns = [
        column["name"]
        for column in inspector.get_columns("order_items")
    ]

    if "unit" not in order_item_columns:
        connection.execute(text(
            "ALTER TABLE order_items ADD COLUMN unit VARCHAR NOT NULL DEFAULT 'pieces'"
        ))
        print("Added unit column to order_items.")

print("Database migration completed successfully!")