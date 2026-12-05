import { useEffect, useRef, useState } from "react";
import { api } from "../services/api";

// Edit these two values to match your shop
const SHOP = { name: "BizPilot Store", area: "Main Market" };

const money = (n) => "\u20B9" + Number(n).toFixed(2).replace(/\.00$/, "");

function parseOrder(text, products) {
  const t = text.toLowerCase();
  const found = [];
  for (const p of products) {
    const name = p.product_name.toLowerCase();
    const variants = [name, name + "s", name + "es"];
    if (name.endsWith("y")) variants.push(name.slice(0, -1) + "ies");
    let idx = -1, len = 0;
    for (const v of variants) {
      const i = t.indexOf(v);
      if (i !== -1 && v.length > len) { idx = i; len = v.length; }
    }
    if (idx !== -1) found.push({ p, idx, len });
  }
  found.sort((a, b) => a.idx - b.idx);

  return found.map((f, k) => {
    const prevEnd = k === 0 ? 0 : found[k - 1].idx + found[k - 1].len;
    const nextStart = k === found.length - 1 ? t.length : found[k + 1].idx;
    const before = t.slice(prevEnd, f.idx).trimEnd();
    const after = t.slice(f.idx + f.len, nextStart);
    let qty = null;
    const b = before.match(/(\d+(?:\.\d+)?)\s*[a-z]*\s*(?:of\s+)?$/);
    if (b) qty = Number(b[1]);
    else {
      const a = after.match(/^\s*(\d+(?:\.\d+)?)/);
      if (a) qty = Number(a[1]);
    }
    return { product: f.p, quantity: qty };
  });
}

export default function CustomerChat({ products, user, onOrdered }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { from: "bot", text: "Hi " + user.name + "! I can check the nearest shop for any item and place your order. Try \"do you have rice?\"" },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const say = (from, text) => setMessages((m) => [...m, { from, text }]);

  const listProducts = () =>
    products.map((p) => p.product_name + ": " + money(p.price) + " per " + p.unit + " (" + p.stock + " in stock)").join("\n");

  const placeOrder = async (items) => {
    setBusy(true);
    try {
      const res = await api.createQuotation({
        status: "ready",
        customer_name: user.name,
        items: items.map((i) => ({
          product_name: i.product.product_name,
          quantity: i.quantity,
          unit: i.product.unit,
        })),
      });
      if (res.order_id) {
        say("bot", "Done! Order #" + res.order_id + " has been sent to " + SHOP.name + " for approval.\nTotal: " + money(res.total_amount) + "\nYou can track it under My Orders.");
        if (onOrdered) onOrdered();
      } else {
        const problems = (res.quotation || [])
          .filter((q) => q.status !== "Available")
          .map((q) => q.status === "Insufficient stock"
            ? q.product + ": only " + q.available_stock + " in stock"
            : q.product + ": " + q.status)
          .join("\n");
        say("bot", res.clarification_question || problems || res.message || "Could not place the order.");
      }
    } catch (err) {
      say("bot", "Sorry, something went wrong: " + err.message);
    } finally {
      setBusy(false);
    }
  };

  const propose = (items) => {
    const short = items.find((i) => i.quantity > i.product.stock);
    if (short) {
      setPending(null);
      say("bot", "Sorry, " + SHOP.name + " has only " + short.product.stock + " " + short.product.unit + " of " + short.product.product_name + ". Would you like a smaller amount?");
      return;
    }
    const lines = items.map((i) => i.quantity + " " + i.product.unit + " " + i.product.product_name + " = " + money(i.quantity * i.product.price));
    const total = items.reduce((s, i) => s + i.quantity * i.product.price, 0);
    setPending({ type: "confirm", items });
    say("bot", "Here is your order:\n" + lines.join("\n") + "\nTotal: " + money(total) + "\nShall I place this order? (yes / no)");
  };

  const handle = async (text) => {
    const lower = text.toLowerCase().trim();

    if (pending && pending.type === "confirm") {
      if (/^(y|yes|yeah|yep|ok|okay|sure|confirm|place it|please do)\b/.test(lower)) {
        const items = pending.items;
        setPending(null);
        await placeOrder(items);
        return;
      }
      if (/^(n|no|nope|cancel)\b/.test(lower)) {
        setPending(null);
        say("bot", "No problem, I have cancelled it. Anything else you need?");
        return;
      }
    }

    if (pending && pending.type === "quantity") {
      const m = lower.match(/(\d+(?:\.\d+)?)/);
      if (m) {
        propose([{ product: pending.product, quantity: Number(m[1]) }]);
        return;
      }
    }

    if (/^(hi|hello|hey|good (morning|afternoon|evening))\b/.test(lower)) {
      say("bot", "Hello! Which item are you looking for?");
      return;
    }

    if (products.length === 0) {
      say("bot", SHOP.name + " has not listed any products yet. Please check again later.");
      return;
    }

    const items = parseOrder(text, products);

    if (items.length === 0) {
      if (/(what|which|list|show|available|have|price|stock|menu|items|products)/.test(lower)) {
        say("bot", "These are available at " + SHOP.name + ", " + SHOP.area + " (nearest shop):\n" + listProducts());
      } else {
        say("bot", "I could not find that item at " + SHOP.name + ". Here is what is available:\n" + listProducts());
      }
      return;
    }

    const out = items.filter((i) => i.product.stock <= 0);
    out.forEach((i) => say("bot", i.product.product_name + " is currently out of stock at " + SHOP.name + "."));
    const inStock = items.filter((i) => i.product.stock > 0);
    if (inStock.length === 0) return;

    const missing = inStock.find((i) => !i.quantity);
    if (missing) {
      const p = missing.product;
      setPending({ type: "quantity", product: p });
      say("bot", "Good news! " + p.product_name + " is available at " + SHOP.name + ", " + SHOP.area + " (nearest shop).\n" + p.stock + " " + p.unit + " in stock at " + money(p.price) + " per " + p.unit + ".\nShould I help you order it? Tell me how many " + p.unit + " you want.");
      return;
    }

    propose(inStock);
  };

  const submitText = async (raw) => {
    const text = raw.trim();
    if (!text || busy) return;
    setInput("");
    say("user", text);
    await handle(text);
  };

  return (
    <>
      {open && (
        <div className="chat-panel">
          <div className="chat-head">
            <div>
              <strong>BizPilot Assistant</strong>
              <span>Nearest shop: {SHOP.name}, {SHOP.area}</span>
            </div>
            <button type="button" className="chat-close" onClick={() => setOpen(false)}>x</button>
          </div>
          <div className="chat-body">
            {messages.map((m, i) => (
              <div key={i} className={"chat-msg " + m.from}>{m.text}</div>
            ))}
            <div ref={endRef} />
          </div>
          <div className="chat-chips">
            {products.slice(0, 4).map((p) => (
              <button type="button" key={p.id} onClick={() => submitText("do you have " + p.product_name + "?")}>
                {p.product_name}
              </button>
            ))}
          </div>
          <form className="chat-form" onSubmit={(e) => { e.preventDefault(); submitText(input); }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask for an item..." />
            <button type="submit" disabled={busy}>Send</button>
          </form>
        </div>
      )}
      <button type="button" className="chat-fab" onClick={() => setOpen(!open)}>
        {open ? "Close chat" : "Chat with us"}
      </button>
    </>
  );
}