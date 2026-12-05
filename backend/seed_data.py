from database import get_connection

products = [
    ("Notebook", 50, 100),
    ("Blue Pen", 10, 200),
    ("Pencil", 5, 150),
    ("Eraser", 5, 80),
    ("Scale", 15, 60),
    ("Marker", 25, 50),
    ("A4 Paper Pack", 120, 40),
    ("File Folder", 30, 70),
    ("Stapler", 80, 25),
    ("Highlighter", 35, 45)
]

def add_products():
    conn = get_connection()
    cursor = conn.cursor()

    for name, price, stock in products:
        cursor.execute("""
            INSERT OR IGNORE INTO products (name, price, stock)
            VALUES (?, ?, ?)
        """, (name, price, stock))

    conn.commit()
    conn.close()
    print("Sample products added successfully!")

def show_products():
    conn = get_connection()
    rows = conn.execute("SELECT * FROM products").fetchall()

    print("\n===== BIZPILOT AI INVENTORY =====")
    for row in rows:
        print(
            f"{row['id']}. {row['name']} | "
            f"Price: Rs.{row['price']} | Stock: {row['stock']}"
        )

    conn.close()

if __name__ == "__main__":
    add_products()
    show_products()
