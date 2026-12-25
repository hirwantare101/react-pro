import { useCallback, useEffect, useMemo, useState } from 'react'

const iconMap = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
  trend: <><path d="M3 17 9 11l4 4 8-9" /><path d="M15 6h6v6" /></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  close: <><path d="m18 6-12 12M6 6l12 12" /></>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  down: <><path d="m7 10 5 5 5-5" /></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
  moon: <><path d="M20.9 13A8.5 8.5 0 0 1 11 3.1 8.5 8.5 0 1 0 20.9 13Z" /></>,
}

function Icon({ name, size = 20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{iconMap[name]}</svg>
}

const currency = (value) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Number(value) || 0)
const productName = (item) => item.p_name || item.name || item.category || `Product #${item.p_id}`
const stockCount = (item) => Number(item.p_stock ?? item.quantity ?? 0)
const productPrice = (item) => Number(item.out_price ?? item.price ?? item.in_price ?? 0)

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  })
  const contentType = response.headers.get('content-type') || ''
  const result = contentType.includes('application/json') ? await response.json() : await response.text()
  if (!response.ok) throw new Error(typeof result === 'string' ? result : result.clearError || result.error || 'Request failed')
  if (result?.clearError || result?.error) throw new Error(result.clearError?.sqlMessage || result.error?.sqlMessage || result.clearError || result.error)
  return result
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('inventory-token') || '')
  const [userName, setUserName] = useState(() => localStorage.getItem('inventory-user') || '')
  const [theme, setTheme] = useState(() => localStorage.getItem('inventory-theme') || 'light')
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', password: '' })
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState('Overview')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ price: '', category: '', quantity: '' })
  const [toast, setToast] = useState('')
  const [busy, setBusy] = useState(false)

  const notify = (message) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3500)
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('inventory-theme', theme)
  }, [theme])

  function toggleTheme() {
    setTheme((currentTheme) => currentTheme === 'light' ? 'dark' : 'light')
  }

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const data = await request('/select-product')
      setProducts(Array.isArray(data) ? data : [])
    } catch (error) {
      notify(error.message || 'Could not load products. Check that the API server is running.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (token) loadProducts()
  }, [token, loadProducts])

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase()
    return products.filter((item) => productName(item).toLowerCase().includes(query) || String(item.p_id).includes(query))
  }, [products, search])

  const summary = useMemo(() => {
    const totalUnits = products.reduce((sum, item) => sum + stockCount(item), 0)
    const inventoryValue = products.reduce((sum, item) => sum + stockCount(item) * productPrice(item), 0)
    return { totalUnits, inventoryValue, lowStock: products.filter((item) => stockCount(item) > 0 && stockCount(item) <= 10).length }
  }, [products])

  async function handleAuth(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const route = authMode === 'login' ? '/login' : '/register'
      const result = await request(route, { method: 'POST', body: JSON.stringify(authForm) })
      if (authMode === 'register') {
        if ((typeof result === 'string' && /created/i.test(result)) || /created/i.test(result?.message || '')) {
          notify('Account created. Sign in to continue.')
          setAuthMode('login')
          return
        }
      }
      if (!result?.token) throw new Error(typeof result === 'string' ? result : result?.message || 'Unable to sign in')
      localStorage.setItem('inventory-token', result.token)
      localStorage.setItem('inventory-user', authForm.name)
      setToken(result.token)
      setUserName(authForm.name)
      notify('Welcome to your inventory.')
    } catch (error) {
      notify(error.message || 'Authentication failed')
    } finally {
      setBusy(false)
    }
  }

  function openProduct(item = null) {
    setForm(item ? {
      price: String(item.price ?? item.in_price ?? item.out_price ?? ''),
      category: String(item.category ?? item.p_name ?? item.name ?? ''),
      quantity: String(item.quantity ?? item.p_stock ?? ''),
    } : { price: '', category: '', quantity: '' })
    setModal({ type: item ? 'edit' : 'add', item })
  }

  async function saveProduct(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const item = modal.item
      await request(item ? `/update-product/${item.p_id}` : '/add-product', {
        method: item ? 'PUT' : 'POST',
        body: JSON.stringify({ price: Number(form.price), category: form.category.trim(), quantity: Number(form.quantity) }),
      })
      setModal(null)
      notify(item ? 'Product updated.' : 'Product added.')
      await loadProducts()
    } catch (error) {
      notify(error.message || 'Could not save product')
    } finally {
      setBusy(false)
    }
  }

  async function deleteProduct(item) {
    if (!window.confirm(`Delete ${productName(item)}? This cannot be undone.`)) return
    try {
      await request(`/delete-product/${item.p_id}`, { method: 'DELETE' })
      notify('Product deleted.')
      await loadProducts()
    } catch (error) {
      notify(error.message || 'Could not delete product')
    }
  }

  async function submitMovement(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const { item, type } = modal
      const headers = type === 'out' ? { Authorization: `Bearer ${token}` } : {}
      const result = await request(`/${type}/${item.p_id}`, {
        method: 'POST', headers, body: JSON.stringify({ quantity: Number(form.quantity) }),
      })
      if (typeof result === 'string' && /low stock|not exist|no token/i.test(result)) throw new Error(result)
      setModal(null)
      notify(type === 'in' ? 'Stock added successfully.' : 'Stock removed successfully.')
      await loadProducts()
    } catch (error) {
      notify(error.message || 'Stock movement failed')
    } finally {
      setBusy(false)
    }
  }

  function signOut() {
    localStorage.removeItem('inventory-token')
    localStorage.removeItem('inventory-user')
    setToken('')
    setProducts([])
  }

  if (!token) {
    return (
      <main className="auth-screen">
        <section className="auth-art">
          <div className="brand brand-light"><span className="brand-mark"><Icon name="box" size={22} /></span><span>stockroom</span></div>
          <div className="auth-message"><span className="eyebrow">INVENTORY, IN CONTROL</span><h1>Everything in<br />its right place.</h1><p>A clearer view of your products, stock levels, and day-to-day operations.</p></div>
          <div className="auth-graphic" aria-hidden="true"><div className="graphic-box box-one" /><div className="graphic-box box-two" /><div className="graphic-box box-three" /><span className="graphic-spark">✳</span></div>
          <span className="auth-footnote">A little more clarity, every day.</span>
        </section>
        <section className="auth-panel">
          <button className="theme-toggle auth-theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} aria-pressed={theme === 'dark'}><Icon name={theme === 'light' ? 'moon' : 'sun'} size={17} /><span>{theme === 'light' ? 'Dark mode' : 'Light mode'}</span></button>
          <form className="auth-form" onSubmit={handleAuth}>
            <span className="eyebrow">{authMode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}</span>
            <h2>{authMode === 'login' ? 'Sign in to Stockroom' : 'Create your account'}</h2>
            <p className="auth-subtitle">{authMode === 'login' ? 'Enter your details to access your workspace.' : 'Set up an account to manage your inventory.'}</p>
            <label htmlFor="auth-name">Username</label>
            <input id="auth-name" autoComplete="username" placeholder="e.g. alexmorgan" value={authForm.name} onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })} required />
            <label htmlFor="auth-password">Password</label>
            <input id="auth-password" type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} placeholder="Enter your password" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} required />
            <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'}<span>→</span></button>
            <p className="auth-toggle">{authMode === 'login' ? 'New to Stockroom?' : 'Already have an account?'} <button type="button" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>{authMode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
            <p className="auth-api-note">Connects to your Express API on port 5000.</p>
          </form>
        </section>
        {toast && <div className="toast" role="status">{toast}</div>}
      </main>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#overview" onClick={() => setPage('Overview')}><span className="brand-mark"><Icon name="box" size={22} /></span><span>stockroom</span></a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          <button className={`nav-item ${page === 'Overview' ? 'active' : ''}`} onClick={() => setPage('Overview')}><Icon name="grid" /><span>Overview</span></button>
          <button className={`nav-item ${page === 'Products' ? 'active' : ''}`} onClick={() => setPage('Products')}><Icon name="box" /><span>Products</span><span className="nav-count">{products.length}</span></button>
        </nav>
        <div className="sidebar-bottom"><div className="help-card"><span className="help-icon">✳</span><strong>Keep stock moving</strong><p>Record incoming and outgoing stock to keep quantities up to date.</p><button onClick={() => setPage('Products')}>View products <span>→</span></button></div><button className="profile-row" onClick={signOut}><span className="avatar">{(userName || 'U').slice(0, 1).toUpperCase()}</span><span className="profile-name"><strong>{userName || 'Account'}</strong><small>Workspace member</small></span><Icon name="logout" size={18} /></button></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{page}</strong></div><div className="topbar-actions"><span className="status-indicator"><i /> All systems operational</span><button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} aria-pressed={theme === 'dark'} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}><Icon name={theme === 'light' ? 'moon' : 'sun'} size={17} /></button><button className="icon-button" aria-label="Refresh products" onClick={loadProducts}><Icon name="refresh" /></button><div className="top-avatar">{(userName || 'U').slice(0, 1).toUpperCase()}</div></div></header>
        <div className="page-content">
          <div className="page-heading"><div><span className="eyebrow">YOUR INVENTORY</span><h1>{page === 'Overview' ? 'Good to see you' : 'Products'}</h1><p>{page === 'Overview' ? 'Here’s what’s happening with your inventory today.' : 'Manage products and keep stock levels up to date.'}</p></div><button className="button button-primary" onClick={() => openProduct()}><Icon name="plus" size={18} /> Add product</button></div>

          <section className="stats-grid" aria-label="Inventory summary">
            <article className="stat-card"><div className="stat-top"><span>Total products</span><span className="stat-icon lavender"><Icon name="box" /></span></div><strong className="stat-value">{products.length}</strong><span className="stat-caption">Active items in inventory</span></article>
            <article className="stat-card"><div className="stat-top"><span>Units in stock</span><span className="stat-icon mint"><Icon name="grid" /></span></div><strong className="stat-value">{currency(summary.totalUnits)}</strong><span className="stat-caption">Across all products</span></article>
            <article className="stat-card"><div className="stat-top"><span>Inventory value</span><span className="stat-icon peach"><Icon name="trend" /></span></div><strong className="stat-value"><span className="currency-prefix">₣</span>{currency(summary.inventoryValue)}</strong><span className="stat-caption">Estimated at listed unit prices</span></article>
            <article className="stat-card"><div className="stat-top"><span>Low stock</span><span className="stat-icon yellow"><Icon name="arrow" /></span></div><strong className="stat-value">{summary.lowStock}</strong><span className="stat-caption">Products with 10 units or fewer</span></article>
          </section>

          <section className="inventory-panel">
            <div className="panel-heading"><div><h2>{page === 'Overview' ? 'Recent products' : 'All products'}</h2><p>A live view of the products in your database.</p></div><button className="button button-secondary" onClick={() => setPage('Products')}>View all products <span>→</span></button></div>
            <div className="table-toolbar"><div className="table-result">Products <span>{filteredProducts.length}</span></div><label className="search-field"><Icon name="search" size={18} /><input aria-label="Search products" placeholder="Search products…" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
            <div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>UNIT PRICE</th><th>QUANTITY</th><th>STOCK STATUS</th><th className="actions-heading">ACTIONS</th></tr></thead><tbody>
              {loading ? <tr><td colSpan="5" className="empty-state"><span className="loader" /> Loading products…</td></tr> : filteredProducts.length === 0 ? <tr><td colSpan="5" className="empty-state"><span className="empty-icon"><Icon name="box" size={23} /></span><strong>{search ? 'No matching products' : 'Your inventory is empty'}</strong><span>{search ? 'Try a different search.' : 'Add your first product to get started.'}</span>{!search && <button className="text-button" onClick={() => openProduct()}>Add a product →</button>}</td></tr> : (page === 'Overview' ? filteredProducts.slice(0, 6) : filteredProducts).map((item) => {
                const quantity = stockCount(item)
                const status = quantity <= 0 ? 'Out of stock' : quantity <= 10 ? 'Low stock' : 'In stock'
                return <tr key={item.p_id}><td><div className="product-cell"><span className="product-avatar">{productName(item).slice(0, 1).toUpperCase()}</span><span><strong>{productName(item)}</strong><small>SKU-{String(item.p_id).padStart(4, '0')}</small></span></div></td><td>₣ {currency(productPrice(item))}</td><td className="quantity-cell">{currency(quantity)} <span>units</span></td><td><span className={`stock-badge ${status === 'In stock' ? 'in-stock' : status === 'Low stock' ? 'low-stock' : 'out-stock'}`}><i />{status}</span></td><td><div className="row-actions"><button title="Add stock" aria-label={`Add stock for ${productName(item)}`} onClick={() => { setForm({ quantity: '' }); setModal({ type: 'in', item }) }}>Stock in</button><button title="Remove stock" aria-label={`Remove stock for ${productName(item)}`} onClick={() => { setForm({ quantity: '' }); setModal({ type: 'out', item }) }}>Stock out</button><button className="more-button" aria-label={`Edit ${productName(item)}`} onClick={() => openProduct(item)}>•••</button><button className="delete-button" aria-label={`Delete ${productName(item)}`} onClick={() => deleteProduct(item)}>×</button></div></td></tr>
              })}
            </tbody></table></div>
            <div className="table-footer"><span>Showing <strong>{Math.min(filteredProducts.length, page === 'Overview' ? 6 : filteredProducts.length)}</strong> of <strong>{filteredProducts.length}</strong> products</span><span className="footer-updated"><i /> Synced with your database</span></div>
          </section>
          <footer className="page-footer"><span>Stockroom · Inventory management</span><span>Made for a smoother workday <b>✳</b></span></footer>
        </div>
      </main>

      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null) }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="eyebrow">{modal.type === 'add' ? 'NEW ITEM' : modal.type === 'edit' ? 'PRODUCT DETAILS' : 'INVENTORY MOVEMENT'}</span><h2 id="modal-title">{modal.type === 'add' ? 'Add a product' : modal.type === 'edit' ? 'Edit product' : modal.type === 'in' ? 'Add stock' : 'Remove stock'}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><Icon name="close" /></button></div>
        {modal.type === 'in' || modal.type === 'out' ? <form onSubmit={submitMovement}><p className="modal-description">{modal.type === 'in' ? 'Record stock arriving for' : 'Record stock leaving for'} <strong>{productName(modal.item)}</strong>.</p><label htmlFor="movement-quantity">Quantity</label><input id="movement-quantity" type="number" min="0.01" step="any" placeholder="Enter quantity" value={form.quantity} onChange={(event) => setForm({ quantity: event.target.value })} required /><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : modal.type === 'in' ? 'Add stock' : 'Remove stock'}</button></div></form> : <form onSubmit={saveProduct}><p className="modal-description">Product fields follow the API payload: category, price, and quantity.</p><label htmlFor="product-category">Product / category</label><input id="product-category" placeholder="e.g. Rice" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} required /><div className="form-row"><div><label htmlFor="product-price">Unit price</label><input id="product-price" type="number" min="0" step="any" placeholder="0" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required /></div><div><label htmlFor="product-quantity">Quantity</label><input id="product-quantity" type="number" min="0" step="any" placeholder="0" value={form.quantity} onChange={(event) => setForm({ ...form, quantity: event.target.value })} required /></div></div><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : modal.type === 'edit' ? 'Save changes' : 'Add product'}</button></div></form>}</section></div>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}

export default App
