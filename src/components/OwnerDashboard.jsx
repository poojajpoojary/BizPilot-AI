import { useEffect, useState } from "react";
import { api } from "../services/api";

const RS = "\u20B9";
const badge = (s) => "badge " + String(s).toLowerCase().split(" ")[0];
const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good Morning" : h < 17 ? "Good Afternoon" : "Good Evening"; };
const clock = (d) => { const x = new Date(d); return isNaN(x) ? "" : x.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); };
const dot = (s) => (s === "Confirmed" ? "green" : s === "Rejected" ? "red" : "orange");

export default function OwnerDashboard({ user, onLogout }) {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ product_name: "", price: "", stock: "", unit: "kg" });
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState("dashboard");

  const load = async () => {
    try {
      setProducts(await api.getProducts());
      setOrders(await api.getOrders());
    } catch (e) {
      setMsg(e.message);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  const addProduct = async (e) => {
    e.preventDefault();
    try {
      await api.createProduct({
        product_name: form.product_name,
        price: Number(form.price),
        stock: Number(form.stock),
        unit: form.unit,
      });
      setForm({ product_name: "", price: "", stock: "", unit: "kg" });
      setMsg("Product added");
      load();
    } catch (err) {
      setMsg(err.message);
    }
  };

  const act = async (fn, ...args) => {
    try {
      const res = await fn(...args);
      setMsg((res && res.message) || "Done");
      load();
    } catch (e) {
      setMsg(e.message);
    }
  };

  const pay = (o) => {
    const amount = Number(window.prompt("Amount paid for order #" + o.order_id + " (total " + o.total_amount + ")"));
    if (amount > 0) act(api.recordPayment, o.order_id, amount, "Cash");
  };

  const pending = orders.filter((o) => o.order_status === "Pending Approval");
  const confirmed = orders.filter((o) => o.order_status === "Confirmed");
  const sales = confirmed.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const low = products.filter((p) => p.stock <= 5);
  const nav = [["dashboard", "Dashboard"], ["orders", "Orders"], ["inventory", "Inventory"]];

  return (
    <div className="vp-layout">
      <aside className="vp-side">
        <div className="vp-logo"><span>B</span><div><b>BizPilot</b><small>Owner</small></div></div>
        <nav>
          {nav.map(([k, label]) => (
            <button key={k} type="button" className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label}</button>
          ))}
        </nav>
        <div className="vp-side-card">
          <b>{pending.length} pending</b>
          <p>Customer orders from the chat assistant wait here for your approval.</p>
        </div>
      </aside>

      <div className="vp-content">
        <header className="vp-top">
          <div className="vp-shop">BizPilot Store &middot; Main Market</div>
          <div className="vp-who">
            <span className="vp-avatar">{user.name.slice(0, 2).toUpperCase()}</span>
            <span>{user.name}</span>
            <button type="button" className="vp-out" onClick={onLogout}>Logout</button>
          </div>
        </header>

        <main className="vp-main">
          <h1 className="vp-hello">{greet()}, {user.name}!</h1>
          <p className="vp-sub">Here is what is happening with your business today.</p>

          <section className="vp-stats">
            <div className="vp-stat blue"><span>Total Sales</span><strong>{RS}{sales.toFixed(2)}</strong></div>
            <div className="vp-stat green"><span>Confirmed Orders</span><strong>{confirmed.length}</strong></div>
            <div className="vp-stat orange"><span>Pending Orders</span><strong>{pending.length}</strong></div>
            <div className="vp-stat red"><span>Low Stock Items</span><strong>{low.length}</strong></div>
          </section>

          {msg && <p className="vp-notice">{msg}</p>}

          {tab === "dashboard" && (
            <>
              <section className="vp-panel">
                <h3>Business Overview</h3>
                <p>Total products: <b>{products.length}</b></p>
                <p>Total orders: <b>{orders.length}</b></p>
                <p>Confirmed sales: <b>{RS}{sales.toFixed(2)}</b></p>
              </section>
              <section className="vp-panel">
                <h3>Recent Orders</h3>
                <div className="vp-scroll">
                  <table className="vp-table">
                    <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      {orders.length === 0 && <tr><td colSpan="5">No orders yet.</td></tr>}
                      {orders.slice().reverse().slice(0, 8).map((o) => (
                        <tr key={o.order_id}>
                          <td>#{o.order_id}</td>
                          <td>{o.customer_name || "Customer"}</td>
                          <td>{RS}{o.total_amount}</td>
                          <td><span className={badge(o.order_status)}>{o.order_status}</span></td>
                          <td>
                            {o.order_status === "Pending Approval" && <>
                              <button type="button" onClick={() => act(api.approveOrder, o.order_id)}>Approve</button>{" "}
                              <button type="button" onClick={() => act(api.rejectOrder, o.order_id)}>Reject</button>
                            </>}
                            {o.order_status === "Confirmed" && <button type="button" onClick={() => pay(o)}>Record Payment</button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {tab === "orders" && (
            <section className="vp-panel">
              <h3>Customer Orders</h3>
              <div className="vp-scroll">
                <table className="vp-table">
                  <thead><tr><th>Order ID</th><th>Customer</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {orders.length === 0 && <tr><td colSpan="5">No orders available.</td></tr>}
                    {orders.map((o) => (
                      <tr key={o.order_id}>
                        <td>#{o.order_id}</td>
                        <td>{o.customer_name || "Customer"}</td>
                        <td>{RS}{o.total_amount}</td>
                        <td><span className={badge(o.order_status)}>{o.order_status}</span></td>
                        <td>
                          {o.order_status === "Pending Approval" && <>
                            <button type="button" onClick={() => act(api.approveOrder, o.order_id)}>Approve</button>{" "}
                            <button type="button" onClick={() => act(api.rejectOrder, o.order_id)}>Reject</button>
                          </>}
                          {o.order_status === "Confirmed" && <button type="button" onClick={() => pay(o)}>Record Payment</button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === "inventory" && (
            <>
              <section className="vp-panel">
                <h3>Add New Product</h3>
                <form onSubmit={addProduct} className="vp-form">
                  <input required placeholder="Product name" value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} />
                  <input required type="number" min="0.01" step="0.01" placeholder="Price" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                  <input required type="number" min="0" step="1" placeholder="Stock quantity" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
                  <input required placeholder="Unit (kg, piece, etc.)" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
                  <button type="submit">Add Product</button>
                </form>
              </section>
              <section className="vp-panel">
                <h3>Inventory</h3>
                <div className="vp-scroll">
                  <table className="vp-table">
                    <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Unit</th><th>Availability</th></tr></thead>
                    <tbody>
                      {products.map((p) => (
                        <tr key={p.product_id}>
                          <td>{p.product_name}</td>
                          <td>{RS}{p.price}</td>
                          <td>{p.stock}</td>
                          <td>{p.unit}</td>
                          <td>{p.stock <= 0 ? "Out of stock" : p.stock <= 5 ? "Low stock" : "Available"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
