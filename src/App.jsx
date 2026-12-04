
import { useState } from "react";
import "./App.css";

const initialProducts = [
  { id: 1, name: "Notebook", category: "Stationery", price: 50, stock: 100 },
  { id: 2, name: "Blue Pen", category: "Stationery", price: 10, stock: 50 },
  { id: 3, name: "White Paper", category: "Paper", price: 5, stock: 200 },
  { id: 4, name: "Marker", category: "Stationery", price: 30, stock: 8 },
  { id: 5, name: "File Folder", category: "Office", price: 25, stock: 35 },
];

const initialOrders = [
  {
    id: 101,
    customer: "Rahul Sharma",
    item: "10 Notebooks",
    amount: 500,
    status: "Pending",
  },
  {
    id: 102,
    customer: "Anita Rao",
    item: "5 Blue Pens",
    amount: 50,
    status: "Approved",
  },
  {
    id: 103,
    customer: "Kiran Kumar",
    item: "20 White Papers",
    amount: 100,
    status: "Approved",
  },
];

const menuItems = [
  { name: "Dashboard", icon: "▦" },
  { name: "New Order", icon: "＋" },
  { name: "Inventory", icon: "▤" },
  { name: "Quotations", icon: "▧" },
  { name: "Approvals", icon: "✓" },
  { name: "Order History", icon: "◷" },
];

function understandCustomerMessage(message, products) {
  const text = message.toLowerCase();

  const aliases = {
    "Notebook": ["notebook", "notebooks"],
    "Blue Pen": ["blue pen", "blue pens"],
    "White Paper": ["white paper", "white papers"],
    "Marker": ["marker", "markers"],
    "File Folder": ["file folder", "file folders"],
  };

  const extractedItems = [];

  products.forEach((product) => {
    const productAliases = aliases[product.name] || [
      product.name.toLowerCase()
    ];

    for (const alias of productAliases) {
      const escapedAlias = alias.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const regex = new RegExp(
        "(\\d+)\\s*(?:x\\s*)?" + escapedAlias + "\\b",
        "i"
      );

      const match = text.match(regex);

      if (match) {
        const quantity = Number(match[1]);

        extractedItems.push({
          productId: product.id,
          name: product.name,
          quantity: quantity,
          unitPrice: product.price,
          total: quantity * product.price,
          availableStock: product.stock,
          inStock: quantity <= product.stock,
        });

        break;
      }
    }
  });

  return {
    items: extractedItems,
    total: extractedItems.reduce(
      (sum, item) => sum + item.total,
      0
    ),
    allAvailable: extractedItems.every(
      (item) => item.inStock
    ),
    foundProducts: extractedItems.length > 0,
  };
}

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [products, setProducts] = useState(initialProducts);
  const [orders, setOrders] = useState(initialOrders);
  const [customer, setCustomer] = useState("");
  const [request, setRequest] = useState("");
  const [message, setMessage] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const pendingCount = orders.filter(
    (o) => o.status === "Pending"
  ).length;

  const approvedCount = orders.filter(
    (o) => o.status === "Approved"
  ).length;

  const totalValue = orders
    .filter((o) => o.status === "Approved")
    .reduce((sum, o) => sum + o.amount, 0);

  const lowStock = products.filter((p) => p.stock <= 10);

  function handleAnalyze() {
    if (!request.trim()) {
      setMessage("Please enter a customer order request.");
      setAnalysis(null);
      return;
    }

    const result = understandCustomerMessage(request, products);
    setAnalysis(result);

    if (!result.foundProducts) {
      setMessage("No matching products found. Try: 10 notebooks and 5 blue pens.");
    } else if (!result.allAvailable) {
      setMessage("Some requested products have insufficient stock.");
    } else {
      setMessage("Order details extracted successfully!");
    }
  }

  function addOrder(e) {
    e.preventDefault();

    if (!customer.trim() || !request.trim()) {
      setMessage("Please enter customer name and order details.");
      return;
    }

    // Re-analyze the latest request at submission time.
    const result = understandCustomerMessage(request, products);
    setAnalysis(result);

    if (!result.foundProducts) {
      setMessage("No matching products found. Try: 10 notebooks and 5 blue pens.");
      return;
    }

    if (!result.allAvailable) {
      setMessage("This order cannot be submitted because some products are out of stock.");
      return;
    }

    const newOrder = {
      id: Date.now(),
      customer: customer.trim(),
      item: result.items
        .map((item) => `${item.quantity} ${item.name}`)
        .join(", "),
      amount: result.total,
      items: result.items,
      status: "Pending",
    };

    setOrders((old) => [...old, newOrder]);
    setCustomer("");
    setRequest("");
    setAnalysis(null);
    setMessage("Order successfully submitted for owner approval.");
    setActivePage("Approvals");
  }

  function updateStatus(id, status) {
    setOrders((old) =>
      old.map((order) =>
        order.id === id ? { ...order, status } : order
      )
    );
  }

  function updateStock(id, amount) {
    setProducts((old) =>
      old.map((product) =>
        product.id === id
          ? { ...product, stock: Math.max(0, product.stock + amount) }
          : product
      )
    );
  }

  function renderStatus(status) {
    return (
      <span className={`status ${status.toLowerCase()}`}>
        {status}
      </span>
    );
  }

  function OrderTable({ data }) {
    return (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Order details</th>
              <th>Amount</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty">
                  No orders available.
                </td>
              </tr>
            ) : (
              data.map((order) => (
                <tr key={order.id}>
                  <td>#{String(order.id).slice(-5)}</td>
                  <td>{order.customer}</td>
                  <td>{order.item}</td>
                  <td>
                    {order.amount > 0
                      ? `₹${order.amount.toLocaleString("en-IN")}`
                      : "Awaiting quotation"}
                  </td>
                  <td>{renderStatus(order.status)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  function Dashboard() {
    return (
      <>
        <div className="welcome">
          <div>
            <span className="eyebrow">BUSINESS OVERVIEW</span>
            <h2>Welcome to BizPilot AI 👋</h2>
            <p>Here's what's happening with your business today.</p>
          </div>
          <button
            className="primary-button"
            onClick={() => setActivePage("New Order")}
          >
            + Create New Order
          </button>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon blue">▦</div>
            <p>Total Orders</p>
            <h2>{orders.length}</h2>
            <small>All recorded orders</small>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">◷</div>
            <p>Pending Approvals</p>
            <h2>{pendingCount}</h2>
            <small>Waiting for your review</small>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">✓</div>
            <p>Approved Orders</p>
            <h2>{approvedCount}</h2>
            <small>Successfully approved</small>
          </div>

          <div className="stat-card">
            <div className="stat-icon purple">₹</div>
            <p>Approved Order Value</p>
            <h2>₹{totalValue.toLocaleString("en-IN")}</h2>
            <small>Based on demo order data</small>
          </div>
        </div>

        <div className="dashboard-grid">
          <section className="content-card recent-card">
            <div className="section-heading">
              <div>
                <h3>Recent Orders</h3>
                <p>Latest customer order activity</p>
              </div>
              <button
                className="text-button"
                onClick={() => setActivePage("Order History")}
              >
                View all →
              </button>
            </div>
            <OrderTable data={orders.slice(-5).reverse()} />
          </section>

          <section className="content-card">
            <div className="section-heading">
              <div>
                <h3>Low Stock Alerts</h3>
                <p>Products that need attention</p>
              </div>
            </div>

            {lowStock.length === 0 ? (
              <p className="empty">All products have sufficient stock.</p>
            ) : (
              lowStock.map((product) => (
                <div className="stock-alert" key={product.id}>
                  <div>
                    <strong>{product.name}</strong>
                    <small>Only {product.stock} units left</small>
                  </div>
                  <span className="status rejected">Low Stock</span>
                </div>
              ))
            )}

            <button
              className="outline-button full-button"
              onClick={() => setActivePage("Inventory")}
            >
              Manage Inventory
            </button>
          </section>
        </div>
      </>
    );
  }

  function NewOrder() {
    return (
      <section className="content-card form-card">
        <div className="section-heading">
          <div>
            <h3>Create Customer Order</h3>
            <p>Enter the customer details and their request.</p>
          </div>
          <span className="status pending">Owner approval required</span>
        </div>

        <form onSubmit={addOrder}>
          <label>Customer Name</label>
          <input
            type="text"
            placeholder="Example: Rahul Sharma"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
          />

          <label>Customer Order Request</label>
          <textarea
            placeholder="Example: I need 10 notebooks and 5 blue pens."
            value={request}
            onChange={(e) => {
              setRequest(e.target.value);
              setAnalysis(null);
              setMessage("");
            }}
          />

          <button
            type="button"
            className="primary-button"
            onClick={handleAnalyze}
            style={{ marginTop: "15px", marginBottom: "15px" }}
          >
            ✦ Analyze Customer Message
          </button>

          {analysis && analysis.foundProducts && (
            <div className="info-box">
              <strong>Order Analysis</strong>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th>Total</th>
                      <th>Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.items.map((item) => (
                      <tr key={item.productId}>
                        <td>{item.name}</td>
                        <td>{item.quantity}</td>
                        <td>₹{item.unitPrice}</td>
                        <td>₹{item.total}</td>
                        <td>{item.inStock ? "Available" : "Insufficient stock"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3>Total Quotation: ₹{analysis.total.toLocaleString("en-IN")}</h3>
              <strong>
                {analysis.allAvailable
                  ? "All requested products are available."
                  : "Please reduce the requested quantity or update stock."}
              </strong>
            </div>
          )}

          <div className="info-box">
            <strong>How this demo works</strong>
            <p>
              Enter quantities and product names, analyze the request, check
              available stock and calculate a quotation. The order is sent to
              the owner for approval before confirmation.
            </p>
          </div>

          {message && <p className="message">{message}</p>}

          <button
            className="primary-button"
            type="submit"
            disabled={!analysis || !analysis.foundProducts || !analysis.allAvailable}
          >
            Submit for Approval →
          </button>
        </form>
      </section>
    );
  }

  function Inventory() {
    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h3>Inventory Management</h3>
            <p>Monitor available products and stock quantities.</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Available Stock</th>
                <th>Stock Action</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td><strong>{product.name}</strong></td>
                  <td>{product.category}</td>
                  <td>₹{product.price}</td>
                  <td>
                    <span className={product.stock <= 10 ? "stock-low" : ""}>
                      {product.stock} units
                    </span>
                  </td>
                  <td>
                    <div className="stock-actions">
                      <button onClick={() => updateStock(product.id, -1)}>
                        −
                      </button>
                      <button onClick={() => updateStock(product.id, 1)}>
                        +
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="helper-text">
          Demo inventory: use + and − to adjust stock manually.
        </p>
      </section>
    );
  }

  function Quotations() {
    const approvedOrPending = orders.filter(
      (o) => o.status !== "Rejected"
    );

    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h3>Quotation Management</h3>
            <p>Review order values and quotation status.</p>
          </div>
        </div>
        <OrderTable data={approvedOrPending} />
        <div className="info-box">
          <strong>Quotation calculation</strong>
          <p>
            In the next stage, quotations will be calculated automatically
            using verified product prices and requested quantities.
          </p>
        </div>
      </section>
    );
  }

  function Approvals() {
    const pendingOrders = orders.filter(
      (order) => order.status === "Pending"
    );

    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h3>Owner Approval Centre</h3>
            <p>Review orders before confirming business actions.</p>
          </div>
          <span className="status pending">
            {pendingOrders.length} waiting
          </span>
        </div>

        {pendingOrders.length === 0 ? (
          <div className="empty-state">
            <div>✓</div>
            <h3>All caught up!</h3>
            <p>There are no orders waiting for approval.</p>
          </div>
        ) : (
          pendingOrders.map((order) => (
            <div className="approval-card" key={order.id}>
              <div className="approval-info">
                <span className="status pending">Pending review</span>
                <h4>{order.customer}</h4>
                <p>{order.item}</p>
                <small>
                  {order.amount > 0
                    ? `Quotation: ₹${order.amount}`
                    : "Quotation not yet generated"}
                </small>
              </div>

              <div className="approval-actions">
                <button
                  className="approve-button"
                  onClick={() => updateStatus(order.id, "Approved")}
                >
                  ✓ Approve
                </button>
                <button
                  className="reject-button"
                  onClick={() => updateStatus(order.id, "Rejected")}
                >
                  ✕ Reject
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    );
  }

  function OrderHistory() {
    return (
      <section className="content-card">
        <div className="section-heading">
          <div>
            <h3>Order History</h3>
            <p>View all recorded customer orders and their status.</p>
          </div>
        </div>
        <OrderTable data={[...orders].reverse()} />
      </section>
    );
  }

  const pages = {
    Dashboard: Dashboard(),
    "New Order": NewOrder(),
    Inventory: Inventory(),
    Quotations: Quotations(),
    Approvals: Approvals(),
    "Order History": OrderHistory(),
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">B</div>
          <div>
            <h2>BizPilot AI</h2>
            <span>Business Assistant</span>
          </div>
        </div>

        <div className="nav-label">MAIN MENU</div>

        <nav>
          {menuItems.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => {
                setActivePage(item.name);
                setMessage("");
              }}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.name}
              {item.name === "Approvals" && pendingCount > 0 && (
                <span className="nav-count">{pendingCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="ai-badge">
            <span>✦</span>
            <div>
              <strong>AI Assistant</strong>
              <small>Workflow preview</small>
            </div>
          </div>
          <div className="profile">
            <div className="avatar">BO</div>
            <div>
              <strong>Business Owner</strong>
              <small>Administrator</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>{activePage}</h1>
            <p>BizPilot AI / {activePage}</p>
          </div>
          <div className="topbar-right">
            <span className="demo-label">● Demo Mode</span>
            <div className="top-avatar">BO</div>
          </div>
        </header>

        <div className="page-content">
          {pages[activePage]}
        </div>

        <footer>
          BizPilot AI © 2026 · Intelligent Business Operations
        </footer>
      </main>
    </div>
  );
}

export default App;
