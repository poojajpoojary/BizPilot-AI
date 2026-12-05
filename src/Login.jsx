import { useState } from "react";
import { api } from "./services/api.js";
import "./Login.css";

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [role, setRole] = useState("customer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = mode === "login"
        ? await api.login({ email, password, role })
        : await api.register({ name, email, password, role });

      onLogin(result);
    } catch (e) {
      setError(e.message || "Could not sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual">
        <div className="auth-brand">
          <div className="brand-logo">B</div>
          <span>BizPilot AI</span>
        </div>

        <div className="auth-visual-content">
          <span className="auth-eyebrow">SMARTER BUSINESS. SIMPLER OPERATIONS.</span>
          <h1>Everything your business needs, in one place.</h1>
          <p>
            Manage your products, track orders and understand your
            business performance with one intelligent workspace.
          </p>

          <div className="auth-feature-list">
            <div><span>✓</span> Smart order management</div>
            <div><span>✓</span> Real-time business overview</div>
            <div><span>✓</span> Simple inventory tracking</div>
          </div>

          <div className="auth-visual-card">
            <div className="auth-card-top">
              <span>Business overview</span>
              <span className="auth-live">● Live workspace</span>
            </div>
            <div className="auth-mini-stats">
              <div><small>Orders</small><strong>Manage</strong></div>
              <div><small>Inventory</small><strong>Track</strong></div>
              <div><small>Growth</small><strong>Improve</strong></div>
            </div>
            <div className="auth-bars">
              <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
            </div>
          </div>
        </div>

        <p className="auth-visual-footer">
          Your business. Your control. Powered by BizPilot.
        </p>
      </section>

      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand">
            <div className="brand-logo">B</div>
            <strong>BizPilot AI</strong>
          </div>

          <span className="auth-welcome">WELCOME TO BIZPILOT</span>
          <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
          <p className="auth-subtitle">
            {mode === "login"
              ? "Sign in to continue to your workspace."
              : "Get started with your BizPilot workspace."}
          </p>

          <div className="auth-tabs">
            <button
              type="button"
              className={mode === "login" ? "selected" : ""}
              onClick={() => { setMode("login"); setError(""); }}
            >
              Login
            </button>
            <button
              type="button"
              className={mode === "register" ? "selected" : ""}
              onClick={() => { setMode("register"); setError(""); }}
            >
              Create account
            </button>
          </div>

          <form onSubmit={submit}>
            <label htmlFor="auth-role">I am using BizPilot as</label>
            <select
              id="auth-role"
              value={role}
              onChange={e => setRole(e.target.value)}
            >
              <option value="customer">Customer</option>
              <option value="owner">Business Owner</option>
            </select>

            {mode === "register" && (
              <>
                <label htmlFor="auth-name">Full name</label>
                <input
                  id="auth-name"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </>
            )}

            <label htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />

            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              minLength={8}
              required
            />

            {error && <p className="auth-error" role="alert">{error}</p>}

            <button className="primary-button auth-submit" disabled={loading}>
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in to BizPilot →"
                  : "Create account →"}
            </button>
          </form>

          <p className="auth-footer">
            <span>🔒</span> Secure access to your BizPilot workspace.
          </p>
        </div>
      </section>
    </main>
  );
}
