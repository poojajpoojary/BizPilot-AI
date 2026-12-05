const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
const TOKEN_KEY = "bizpilot_token";

async function request(path, options = {}) {
  const { params, ...fetchOptions } = options;
  const url = new URL(`${API_BASE_URL}${path}`);
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) url.searchParams.set(key, value);
  });
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(url, {
    ...fetchOptions,
    headers: {
      ...(fetchOptions.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...fetchOptions.headers,
    },
  });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) {
    const detail = payload && typeof payload === "object" ? payload.detail || payload.message : payload;
    const message = Array.isArray(detail) ? detail.map((item) => item?.msg || String(item)).join("; ") : detail;
    throw new Error(message || `Request failed (${response.status})`);
  }
  return payload;
}

export const api = {
  register: async (user) => {
    const result = await request("/auth/register", { method: "POST", body: JSON.stringify(user) });
    localStorage.setItem(TOKEN_KEY, result.access_token);
    return result;
  },
  login: async (credentials) => {
    const result = await request("/auth/login", { method: "POST", body: JSON.stringify(credentials) });
    localStorage.setItem(TOKEN_KEY, result.access_token);
    return result;
  },
  me: () => request("/auth/me"),
  logout: async () => {
    try { await request("/auth/logout", { method: "POST" }); }
    finally { localStorage.removeItem(TOKEN_KEY); }
  },
  getProducts: () => request("/products/"),
  createProduct: (product) => request("/products/", { method: "POST", body: JSON.stringify(product) }),
  updateProduct: (id, values) => request(`/products/${id}`, { method: "PATCH", params: values }),
  getOrders: () => request("/orders/"),
  createQuotation: (order) => request("/orders/quotation", { method: "POST", body: JSON.stringify(order) }),
  approveOrder: (id) => request(`/orders/${id}/approve`, { method: "POST" }),
  rejectOrder: (id) => request(`/orders/${id}/reject`, { method: "POST" }),
  getPaymentHistory: (id) => request(`/orders/${id}/payments`),
  recordPayment: (id, amount, method) => request(`/orders/${id}/payments`, { method: "POST", params: { amount_paid: amount, payment_method: method } }),
};
