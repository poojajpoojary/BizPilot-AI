
import { useEffect, useState, useCallback } from 'react'
import './App.css'

const initialDashboard = {
  total_products: 0,
  pending_orders: 0,
  low_stock_items: 0,
  today_revenue: 0,
}

const menuItems = [
  { name: 'Dashboard', icon: '▦' },
  { name: 'AI Assistant', icon: '✦' },
  { name: 'Inventory', icon: '▤' },
  { name: 'Orders', icon: '🛍' },
  { name: 'Quotations', icon: '▧' },
  { name: 'Customers', icon: '♙' },
]

function App() {
  const [activeTab, setActiveTab] = useState('Dashboard')
  const [dashboard, setDashboard] = useState(initialDashboard)
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busyOrder, setBusyOrder] = useState(null)
  const [loading, setLoading] = useState(true)

  const [chatInput, setChatInput] = useState('')
  const [chatMessages, setChatMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am BizPilot AI. Ask me about your inventory, products or quotations.',
    },
  ])
  const [chatLoading, setChatLoading] = useState(false)


  const [isListening, setIsListening] = useState(false)
const [voiceLanguage, setVoiceLanguage] = useState('en-IN')
const [voiceError, setVoiceError] = useState('')

const startVoiceRecognition = () => {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition

  if (!SpeechRecognition) {
    setVoiceError(
      'Voice recognition is not supported in this browser. Please try Google Chrome.'
    )
    return
  }

  setVoiceError('')

  const recognition = new SpeechRecognition()

  recognition.lang = voiceLanguage
  recognition.continuous = false
  recognition.interimResults = false

  recognition.onstart = () => {
    setIsListening(true)
  }

  recognition.onresult = (event) => {
  const transcript = event.results[0][0].transcript

  setChatInput(transcript)
  sendChatMessageWithText(transcript)
}


const speakReply = (text) => {
  if (!('speechSynthesis' in window)) {
    setVoiceError('Speech playback is not supported in this browser.')
    return
  }

  window.speechSynthesis.cancel()

  const speech = new SpeechSynthesisUtterance(text)
  speech.lang = 'en-US'
  speech.rate = 0.95
  speech.pitch = 1
  speech.volume = 
  
  speech.onstart = () => {
  setVoiceError('Voice playback started!')
}

speech.onerror = (event) => {
  setVoiceError(`Speech error: ${event.error}`)
}

  window.speechSynthesis.speak(speech)
}

  recognition.onerror = (event) => {
    setVoiceError(`Voice recognition error: ${event.error}`)
    setIsListening(false)
  }

  recognition.onend = () => {
    setIsListening(false)
  }

  recognition.start()
}

  const loadData = useCallback(async () => {
    try {
      const [dashboardRes, productsRes, ordersRes] = await Promise.all([
        fetch('/api/dashboard'),
        fetch('/api/products'),
        fetch('/api/orders'),
      ])

      if (!dashboardRes.ok || !productsRes.ok || !ordersRes.ok) {
        throw new Error('Unable to load business data from backend.')
      }

      const [dashboardData, productsData, ordersData] = await Promise.all([
        dashboardRes.json(),
        productsRes.json(),
        ordersRes.json(),
      ])

      if (!Array.isArray(productsData) || !Array.isArray(ordersData)) {
        throw new Error('Backend returned an unexpected data format.')
      }

      setDashboard({ ...initialDashboard, ...dashboardData })
      setProducts(productsData)
      setOrders(ordersData)
      setError('')
    } catch (err) {
      setError(err.message || 'Cannot connect to backend.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function sendChatMessage(event) {
    event.preventDefault()
    const userMessage = chatInput.trim()

    if (!userMessage || chatLoading) return

    setChatMessages((previous) => [
      ...previous,
      { role: 'user', text: userMessage },
    ])
    setChatInput('')
    setChatLoading(true)
    setError('')

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.detail || 'AI assistant request failed.')
      }

      setChatMessages((previous) => [
        ...previous,
        { role: 'assistant', text: result.reply },
      ])

      speakReply(result.reply)
    } catch (err) {
      setChatMessages((previous) => [
        ...previous,
        {
          role: 'assistant',
          text: `Sorry, I couldn't process your request: ${err.message}`,
        },
      ])
    } finally {
      setChatLoading(false)
    }
  }

  async function sendChatMessageWithText(userMessage) {
  const messageText = userMessage.trim()

  if (!messageText || chatLoading) return

  setChatMessages((previous) => [
    ...previous,
    { role: 'user', text: messageText },
  ])

  setChatInput('')
  setChatLoading(true)
  setError('')

  try {
    const response = await fetch('/api/assistant/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: messageText }),
    })

    const result = await response.json()

    if (!response.ok) {
      throw new Error(result.detail || 'AI assistant request failed.')
    }

    setChatMessages((previous) => [
      ...previous,
      { role: 'assistant', text: result.reply },
    ])
    speakReply(result.reply)

  } catch (err) {
    setChatMessages((previous) => [
      ...previous,
      {
        role: 'assistant',
        text: `Sorry, I couldn't process your request: ${err.message}`,
      },
    ])
  } finally {
    setChatLoading(false)
  }
}
  async function approveOrder(orderId) {
    const confirmed = window.confirm(
      `Are you sure you want to approve order #${orderId}?`,
    )
    if (!confirmed) return

    setBusyOrder(orderId)
    setMessage('')
    setError('')

    try {
      const response = await fetch(`/api/orders/${orderId}/approve`, {
        method: 'POST',
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.detail || 'Unable to approve this order.')
      }

      setMessage(`Order #${orderId} approved successfully. Inventory updated.`)
      await loadData()
    } catch (err) {
      setError(err.message || 'Order approval failed.')
    } finally {
      setBusyOrder(null)
    }
  }

  const formatCurrency = (amount) =>
    `₹${Number(amount || 0).toLocaleString('en-IN')}`

  const totalUnits = products.reduce(
    (sum, product) => sum + Number(product.stock || 0),
    0,
  )

  const approvedOrders = orders.filter(
    (order) => order.status === 'approved',
  ).length

  const pendingOrders = orders.filter(
    (order) => order.status === 'pending_approval',
  ).length

  const lowStockProducts = products.filter(
    (product) => Number(product.stock) <= 10,
  )

  const changeTab = (tab) => {
    setActiveTab(tab)
    setMessage('')
    setError('')
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">B</div>
          <div>
            <h2>BizPilot <span>AI</span></h2>
            <p>BUSINESS COPILOT</p>
          </div>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="navigation">
          {menuItems.map((item) => (
            <button
              key={item.name}
              type="button"
              className={`nav-item ${activeTab === item.name ? 'active' : ''}`}
              onClick={() => changeTab(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.name}</span>
              {item.name === 'Orders' && pendingOrders > 0 && (
                <span className="nav-count">{pendingOrders}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-help">
          <div className="help-icon">✦</div>
          <strong>Need a hand?</strong>
          <p>Your AI assistant is ready to help with daily operations.</p>
          <button onClick={() => changeTab('AI Assistant')} type="button">
            Ask BizPilot <span>→</span>
          </button>
        </div>

        <div className="sidebar-footer">
          <div className="owner-avatar">O</div>
          <div>
            <strong>Business Owner</strong>
            <small>Administrator</small>
          </div>
          <span className="footer-dots">•••</span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="crumb-divider">/</span>
            <strong>{activeTab}</strong>
          </div>
          <div className="topbar-right">
            <div className="system-status">
              <span className="online-dot" />
              System connected
            </div>
            <div className="topbar-avatar">O</div>
          </div>
        </header>

        <div className="page-content">
          {error && <div className="alert alert-error">⚠ {error}</div>}
          {message && <div className="alert alert-success">✓ {message}</div>}

          {loading ? (
            <section className="panel loading-panel">
              <div className="loading-spinner" />
              Loading your business data...
            </section>
          ) : (
            <>
              {activeTab === 'Dashboard' && (
                <>
                  <section className="page-heading">
                    <div>
                      <p className="eyebrow">YOUR BUSINESS AT A GLANCE</p>
                      <h1>Good day! <span>👋</span></h1>
                      <p className="page-subtitle">
                        Here's what's happening with your business today.
                      </p>
                    </div>
                    <button className="secondary-button" onClick={loadData}>
                      ↻ Refresh data
                    </button>
                  </section>

                  <section className="welcome-banner">
                    <div className="welcome-copy">
                      <span className="banner-kicker">✦ YOUR AI BUSINESS PARTNER</span>
                      <h2>Run your business.<br />We'll handle the busywork.</h2>
                      <p>
                        Manage orders, keep track of stock and get instant
                        business insights with BizPilot AI.
                      </p>
                      <button
                        className="banner-button"
                        onClick={() => changeTab('AI Assistant')}
                      >
                        Chat with BizPilot <span>→</span>
                      </button>
                    </div>
                    <div className="banner-art" aria-hidden="true">
                      <div className="art-orbit orbit-one" />
                      <div className="art-orbit orbit-two" />
                      <div className="art-core">✦</div>
                      <div className="art-chip chip-one">AI</div>
                      <div className="art-chip chip-two">₹</div>
                      <div className="art-chip chip-three">✓</div>
                    </div>
                  </section>

                  <section className="section-heading">
                    <div>
                      <h2>Business overview</h2>
                      <p>Your key business numbers in one place.</p>
                    </div>
                  </section>

                  <section className="stats-grid">
                    <div className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon purple">▤</span>
                        <span className="metric-caption">INVENTORY</span>
                      </div>
                      <h3>{dashboard.total_products}</h3>
                      <p>Total products</p>
                      <div className="metric-foot">{totalUnits} total units in stock</div>
                    </div>

                    <div className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon orange">◷</span>
                        <span className="metric-caption">ACTION NEEDED</span>
                      </div>
                      <h3>{dashboard.pending_orders}</h3>
                      <p>Pending orders</p>
                      <div className="metric-foot">{pendingOrders} awaiting owner review</div>
                    </div>

                    <div className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon red">!</span>
                        <span className="metric-caption">STOCK ALERTS</span>
                      </div>
                      <h3>{dashboard.low_stock_items}</h3>
                      <p>Low stock items</p>
                      <div className="metric-foot">{lowStockProducts.length} products at 10 units or less</div>
                    </div>

                    <div className="metric-card">
                      <div className="metric-top">
                        <span className="metric-icon green">₹</span>
                        <span className="metric-caption">REVENUE</span>
                      </div>
                      <h3>{formatCurrency(dashboard.today_revenue)}</h3>
                      <p>Today's revenue</p>
                      <div className="metric-foot">From approved orders</div>
                    </div>
                  </section>

                  <section className="dashboard-grid">
                    <div className="panel">
                      <div className="panel-title-row">
                        <div>
                          <h2>Recent orders</h2>
                          <p>Keep an eye on your latest orders.</p>
                        </div>
                        <button className="text-button" onClick={() => changeTab('Orders')}>
                          View all →
                        </button>
                      </div>

                      {orders.length === 0 ? (
                        <div className="empty-state">
                          <span>🛍</span>
                          <strong>No orders yet</strong>
                          <p>Customer orders will appear here.</p>
                        </div>
                      ) : (
                        <div className="recent-orders">
                          {orders.slice(0, 5).map((order) => (
                            <div className="recent-order-row" key={order.id}>
                              <div className="order-avatar">
                                {String(order.customer || 'C').charAt(0).toUpperCase()}
                              </div>
                              <div className="recent-order-info">
                                <strong>{order.customer}</strong>
                                <small>Order #{order.id}</small>
                              </div>
                              <div className="recent-order-end">
                                <strong>{formatCurrency(order.total)}</strong>
                                <span className={`order-status ${order.status === 'approved' ? 'approved' : 'pending'}`}>
                                  {String(order.status || '').replaceAll('_', ' ')}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="panel">
                      <div className="panel-title-row">
                        <div>
                          <h2>Inventory snapshot</h2>
                          <p>Products that need attention.</p>
                        </div>
                        <button className="text-button" onClick={() => changeTab('Inventory')}>
                          View all →
                        </button>
                      </div>

                      {products.length === 0 ? (
                        <div className="empty-state">
                          <span>📦</span>
                          <strong>No products found</strong>
                        </div>
                      ) : (
                        <div className="snapshot-list">
                          {products
                            .slice()
                            .sort((a, b) => Number(a.stock) - Number(b.stock))
                            .slice(0, 5)
                            .map((product) => (
                              <div className="snapshot-row" key={product.id}>
                                <div className="product-symbol">▤</div>
                                <div className="snapshot-info">
                                  <strong>{product.name}</strong>
                                  <small>{formatCurrency(product.price)} per unit</small>
                                </div>
                                <div className="snapshot-stock">
                                  <strong>{product.stock}</strong>
                                  <small>units</small>
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="bottom-insight">
                    <div className="insight-icon">✦</div>
                    <div>
                      <strong>Your operations, simplified</strong>
                      <p>
                        {approvedOrders} approved orders so far. BizPilot AI
                        helps you stay on top of inventory and customer requests.
                      </p>
                    </div>
                    <button onClick={() => changeTab('AI Assistant')}>
                      Ask AI <span>→</span>
                    </button>
                  </section>
                </>
              )}

              {activeTab === 'AI Assistant' && (
                <section className="panel ai-chat-panel">
                  <div className="panel-title-row assistant-title">
                    <div>
                      <p className="eyebrow">YOUR BUSINESS COPILOT</p>
                      <h2>BizPilot AI Assistant</h2>
                      <p>Ask about inventory, products and quotations.</p>
                    </div>
                    <span className="ai-online"><span className="online-dot" /> Gemini connected</span>
                  </div>

                  <div className="chat-history" aria-live="polite">
                    {chatMessages.map((chat, index) => (
                      <div
                        key={index}
                        className={`chat-message ${chat.role === 'user' ? 'user-chat' : ''}`}
                      >
                        <strong>{chat.role === 'user' ? 'You' : '✦ BizPilot AI'}</strong>
                        <p>{chat.text}</p>
                      </div>
                    ))}
                    {chatLoading && (
                      <div className="chat-message">
                        <strong>✦ BizPilot AI</strong>
                        <p>Thinking...</p>
                      </div>
                    )}
                  </div>

                  
<div className="chat-form">
  <select
    value={voiceLanguage}
    onChange={(event) => setVoiceLanguage(event.target.value)}
    disabled={chatLoading || isListening}
    aria-label="Choose voice language"
  >
    <option value="en-IN">English</option>
    <option value="hi-IN">हिन्दी (Hindi)</option>
    <option value="kn-IN">ಕನ್ನಡ (Kannada)</option>
  </select>

  <button
    type="button"
    className="secondary-button"
    onClick={startVoiceRecognition}
    disabled={chatLoading || isListening}
  >
    {isListening ? '🎙 Listening...' : '🎤 Speak'}
  </button>
  
</div>

{voiceError && (
  <p className="assistant-note" role="alert">
    {voiceError}
  </p>
)}

<form className="chat-form" onSubmit={sendChatMessage}>
  <input
    type="text"
    value={chatInput}
    onChange={(event) => setChatInput(event.target.value)}
    placeholder="Type or speak your business request..."
    disabled={chatLoading}
    aria-label="Message BizPilot AI"
  />

  <button
    type="submit"
    className="primary-button"
    disabled={chatLoading || !chatInput.trim()}
  >
    {chatLoading ? 'Sending...' : 'Send →'}
  </button>
</form>

                  <p className="assistant-note">
                    AI suggestions do not approve orders or change inventory.
                    Owner approval is required for those actions.
                  </p>
                </section>
              )}

              {activeTab === 'Inventory' && (
                <>
                  <section className="page-heading">
                    <div>
                      <p className="eyebrow">PRODUCT MANAGEMENT</p>
                      <h1>Inventory</h1>
                      <p className="page-subtitle">Monitor your products, prices and available stock.</p>
                    </div>
                    <div className="inventory-total">
                      <strong>{totalUnits}</strong>
                      <span>Total units in stock</span>
                    </div>
                  </section>
                  <section className="panel">
                    <div className="panel-title-row">
                      <div>
                        <h2>All products</h2>
                        <p>{products.length} products in your inventory</p>
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr><th>PRODUCT</th><th>UNIT PRICE</th><th>AVAILABLE STOCK</th><th>STOCK STATUS</th></tr>
                        </thead>
                        <tbody>
                          {products.map((product) => (
                            <tr key={product.id}>
                              <td><strong>{product.name}</strong></td>
                              <td>{formatCurrency(product.price)}</td>
                              <td>{product.stock} units</td>
                              <td>
                                <span className={`order-status ${Number(product.stock) <= 10 ? 'pending' : 'approved'}`}>
                                  {Number(product.stock) <= 10 ? 'Low stock' : 'In stock'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {products.length === 0 && <div className="empty-state">No products available.</div>}
                    </div>
                  </section>
                </>
              )}

              {activeTab === 'Orders' && (
                <>
                  <section className="page-heading">
                    <div>
                      <p className="eyebrow">SALES MANAGEMENT</p>
                      <h1>Orders</h1>
                      <p className="page-subtitle">Review customer orders and manage owner approvals.</p>
                    </div>
                    <div className="inventory-total">
                      <strong>{orders.length}</strong>
                      <span>Total orders</span>
                    </div>
                  </section>
                  <section className="orders-list">
                    {orders.length === 0 ? (
                      <div className="panel empty-state">
                        <span>🛍</span><strong>No customer orders yet</strong>
                        <p>New orders will appear here.</p>
                      </div>
                    ) : (
                      orders.map((order) => (
                        <div className="panel order-card" key={order.id}>
                          <div className="panel-title-row">
                            <div>
                              <h2>Order #{order.id}</h2>
                              <p>Customer: {order.customer}</p>
                            </div>
                            <span className={`order-status ${order.status === 'approved' ? 'approved' : 'pending'}`}>
                              {String(order.status || '').replaceAll('_', ' ')}
                            </span>
                          </div>
                          {(order.items || []).map((item, index) => (
                            <div className="product-row" key={item.id ?? `${order.id}-${index}`}>
                              <span>{item.name} × {item.quantity}</span>
                              <strong>{formatCurrency(Number(item.price) * Number(item.quantity))}</strong>
                            </div>
                          ))}
                          <div className="order-total">
                            <strong>Total quotation</strong>
                            <strong>{formatCurrency(order.total)}</strong>
                          </div>
                          {order.status === 'pending_approval' && (
                            <button
                              type="button"
                              className="primary-button approve-button"
                              disabled={busyOrder !== null}
                              onClick={() => approveOrder(order.id)}
                            >
                              {busyOrder === order.id ? 'Approving...' : '✓ Approve order'}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </section>
                </>
              )}

              {activeTab === 'Quotations' && (
                <section className="panel">
                  <p className="eyebrow">CUSTOMER PRICING</p>
                  <h2>Quotations</h2>
                  <p className="page-subtitle">
                    Your current quotation values are displayed with their
                    corresponding orders.
                  </p>
                  <button className="primary-button" onClick={() => changeTab('Orders')}>
                    View order quotations →
                  </button>
                </section>
              )}

              {activeTab === 'Customers' && (
                <section className="panel">
                  <p className="eyebrow">CUSTOMER RELATIONSHIPS</p>
                  <h2>Customers</h2>
                  <p className="page-subtitle">
                    Customer management is planned for a future update.
                    Customer names are currently visible in the Orders section.
                  </p>
                  <button className="secondary-button" onClick={() => changeTab('Orders')}>
                    View customer orders →
                  </button>
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default App


