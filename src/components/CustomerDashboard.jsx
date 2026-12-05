import { useEffect, useState } from "react";
import { api } from "../services/api";
import CustomerChat from "./CustomerChat";
import "../App.css";

const RS = "\u20B9";
const money = (n) => RS + Number(n || 0).toFixed(2);
const badge = (s) => "badge " + String(s || "").toLowerCase().split(" ")[0];

const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function CustomerDashboard({ user, onLogout }) {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState("dashboard");

  const load = async () => {
    try {
      const [productData, orderData] = await Promise.all([
        api.getProducts(),
        api.getOrders()
      ]);
      setProducts(productData);
      setOrders(orderData);
      setMsg("");
    } catch (e) {
      setMsg(e.message || "Unable to load your information.");
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  const confirmed = orders.filter((o) => o.order_status === "Confirmed");
  const pending = orders.filter((o) => o.order_status === "Pending Approval");
  const spent = confirmed.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const nav = [
    { id: "dashboard", icon: "⌂", label: "Overview" },
    { id: "products", icon: "▦", label: "Browse Products" },
    { id: "orders", icon: "▤", label: "My Orders" }
  ];

  const productCards = products.map((p) => ({
    ...p,
    key: p.product_id ?? p.id ?? p.product_name
  }));

  return (
    <div className="customer-app">
      <aside className="customer-sidebar">
        <div className="customer-brand">
          <span className="customer-brand-icon">B</span>
          <span>BizPilot<small>SMART COMMERCE</small></span>
        </div>

        <div className="customer-nav-label">WORKSPACE</div>
        <nav className="customer-nav">
          {nav.map((item) => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? "active" : ""}
              onClick={() => setTab(item.id)}
            >
              <span className="customer-nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="customer-sidebar-bottom">
          <div className="customer-help-icon">✦</div>
          <b>Need assistance?</b>
          <p>Our shopping assistant can help you find products and place orders.</p>
          <button type="button" onClick={() => window.dispatchEvent(new Event("bizpilot-open-chat"))}>
            Open assistant →
          </button>
        </div>

        <button className="customer-logout" type="button" onClick={onLogout}>
          ↪ &nbsp; Sign out
        </button>
      </aside>

      <div className="customer-main">
        <header className="customer-topbar">
          <div>
            <span className="customer-breadcrumb">Workspace / </span>
            <b>{nav.find((n) => n.id === tab)?.label}</b>
          </div>
          <div className="customer-profile">
            <div className="customer-profile-avatar">
              {(user?.name || "C").slice(0, 1).toUpperCase()}
            </div>
            <div>
              <b>{user?.name || "Customer"}</b>
              <small>Customer account</small>
            </div>
          </div>
        </header>

        <main className="customer-content">
          {tab === "dashboard" && (
            <>
              <section className="customer-welcome">
                <div>
                  <span className="customer-eyebrow">YOUR SHOPPING SPACE</span>
                  <h1>{greet()}, {user?.name || "there"}!</h1>
                  <p>Discover products, place orders and keep track of everything in one place.</p>
                </div>
                <div className="customer-welcome-art">
                  <span>✦</span>
                  <div>Smart shopping<br /><b>made simple.</b></div>
                </div>
              </section>

              <section className="customer-stat-grid">
                <div className="customer-stat-card">
                  <span className="customer-stat-icon blue">▤</span>
                  <small>Total orders</small>
                  <strong>{orders.length}</strong>
                  <span className="customer-stat-note">Your order history</span>
                </div>
                <div className="customer-stat-card">
                  <span className="customer-stat-icon green">✓</span>
                  <small>Confirmed orders</small>
                  <strong>{confirmed.length}</strong>
                  <span className="customer-stat-note">Approved by the store</span>
                </div>
                <div className="customer-stat-card">
                  <span className="customer-stat-icon orange">◷</span>
                  <small>Awaiting approval</small>
                  <strong>{pending.length}</strong>
                  <span className="customer-stat-note">Waiting for store approval</span>
                </div>
                <div className="customer-stat-card">
                  <span className="customer-stat-icon purple">₹</span>
                  <small>Total confirmed spend</small>
                  <strong>{money(spent)}</strong>
                  <span className="customer-stat-note">Based on confirmed orders</span>
                </div>
              </section>

              <section className="customer-section">
                <div className="customer-section-heading">
                  <div>
                    <span className="customer-eyebrow">EXPLORE THE STORE</span>
                    <h2>Popular products</h2>
                    <p>Browse what is currently available.</p>
                  </div>
                  <button type="button" className="customer-text-button" onClick={() => setTab("products")}>
                    View all products →
                  </button>
                </div>

                {products.length === 0 ? (
                  <div className="customer-empty">No products are listed yet. Please check again later.</div>
                ) : (
                  <div className="customer-product-grid">
                    {productCards.slice(0, 4).map((p) => (
                      <article className="customer-product-card" key={p.key}>
                        <div className="customer-product-art">▦</div>
                        <div className="customer-product-info">
                          <span className="customer-product-category">STORE PRODUCT</span>
                          <h3>{p.product_name}</h3>
                          <strong>{money(p.price)} <small>/ {p.unit}</small></strong>
                          <span className={"customer-stock " + (p.stock <= 0 ? "out" : p.stock <= 5 ? "low" : "")}>
                            {p.stock <= 0 ? "Out of stock" : p.stock + " " + p.unit + " available"}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="customer-section">
                <div className="customer-section-heading">
                  <div>
                    <span className="customer-eyebrow">ORDER ACTIVITY</span>
                    <h2>Recent orders</h2>
                    <p>Check the latest updates from your orders.</p>
                  </div>
                  <button type="button" className="customer-text-button" onClick={() => setTab("orders")}>
                    View all orders →
                  </button>
                </div>
                <OrdersTable orders={orders.slice().reverse().slice(0, 5)} />
              </section>
            </>
          )}

          {tab === "products" && (
            <section className="customer-section">
              <div className="customer-section-heading">
                <div>
                  <span className="customer-eyebrow">STORE CATALOGUE</span>
                  <h1>Browse products</h1>
                  <p>Explore available items and ask the assistant to place an order.</p>
                </div>
                <span className="customer-count">{products.length} products</span>
              </div>
              {products.length === 0 ? (
                <div className="customer-empty">No products are available right now.</div>
              ) : (
                <div className="customer-product-grid">
                  {productCards.map((p) => (
                    <article className="customer-product-card" key={p.key}>
                      <div className="customer-product-art">▦</div>
                      <div className="customer-product-info">
                        <span className="customer-product-category">STORE PRODUCT</span>
                        <h3>{p.product_name}</h3>
                        <strong>{money(p.price)} <small>/ {p.unit}</small></strong>
                        <span className={"customer-stock " + (p.stock <= 0 ? "out" : p.stock <= 5 ? "low" : "")}>
                          {p.stock <= 0 ? "Out of stock" : p.stock + " " + p.unit + " available"}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === "orders" && (
            <section className="customer-section">
              <div className="customer-section-heading">
                <div>
                  <span className="customer-eyebrow">YOUR PURCHASES</span>
                  <h1>My orders</h1>
                  <p>Track the status of your orders placed through BizPilot.</p>
                </div>
                <span className="customer-count">{orders.length} orders</span>
              </div>
              <OrdersTable orders={orders.slice().reverse()} />
            </section>
          )}

          {msg && <p className="customer-message">{msg}</p>}
        </main>

        <footer className="customer-footer">
          <span>© BizPilot AI</span>
          <span>Smart business. Simple shopping.</span>
        </footer>
      </div>

      <CustomerChat products={products} user={user} onOrdered={load} />
    </div>
  );
}

function OrdersTable({ orders }) {
  if (!orders.length) {
    return <div className="customer-empty">You have no orders yet. Open the BizPilot assistant to get started.</div>;
  }

  return (
    <div className="customer-table-wrap">
      <table className="customer-orders-table">
        <thead>
          <tr><th>ORDER ID</th><th>ITEMS</th><th>ORDER TOTAL</th><th>STATUS</th></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.order_id}>
              <td><b>#{o.order_id}</b></td>
              <td>Order details</td>
              <td><b>{money(o.total_amount)}</b></td>
              <td><span className={badge(o.order_status)}>{o.order_status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
