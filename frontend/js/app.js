/* ═══════════════════════════════════════════════════════
   ShopIndia — Complete Frontend Application
═══════════════════════════════════════════════════════ */

const API = '/api';
let currentUser = null;
let cartData = [];
let currentPage = 1;
let currentCategory = 'All';
let currentSearch = '';
let searchTimeout = null;
let adminProductPage = 1;
let adminOrderPage = 1;
let adminUserPage = 1;

/* ─── Init ─────────────────────────────────────────────────── */
window.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('token');
  if (saved) restoreSession(saved);
  loadCategories();
  loadProducts();
  setDashboardDate();
  const theme = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', theme);
  updateThemeIcon(theme);
});

/* ─── Auth ─────────────────────────────────────────────────── */
async function restoreSession(token) {
  try {
    const res = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      const user = await res.json();
      setUser(user, token);
      loadCart();
    } else {
      localStorage.removeItem('token');
    }
  } catch {}
}

function setUser(user, token) {
  currentUser = user;
  localStorage.setItem('token', token);
  // Update button to show name
  document.getElementById('authBtnText').textContent = user.name.split(' ')[0];
  document.getElementById('authBtn').onclick = toggleUserDropdown;
  // Fill dropdown info
  document.getElementById('userDropdownName').textContent = user.name;
  document.getElementById('userDropdownEmail').textContent = user.email;
  document.getElementById('userAvatar').textContent = user.name.charAt(0).toUpperCase();
  // Show admin item if admin
  document.getElementById('adminDropdownItem').style.display = user.role === 'admin' ? 'flex' : 'none';
  document.getElementById('navOrders').style.display = 'flex';
  if (user.role === 'admin') document.getElementById('navAdmin').style.display = 'flex';
}

function toggleUserDropdown() {
  const dd = document.getElementById('userDropdown');
  dd.classList.toggle('open');
}

function closeUserDropdown() {
  document.getElementById('userDropdown').classList.remove('open');
}

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
  const wrap = document.getElementById('userMenuWrap');
  if (wrap && !wrap.contains(e.target)) closeUserDropdown();
});

function logout() {
  closeUserDropdown();
  currentUser = null;
  localStorage.removeItem('token');
  cartData = [];
  renderCart();
  document.getElementById('authBtnText').textContent = 'Login';
  document.getElementById('authBtn').onclick = showAuth;
  document.getElementById('navOrders').style.display = 'none';
  document.getElementById('navAdmin').style.display = 'none';
  showPage('home');
  toast('Logged out successfully');
}

function showUserMenu() { toggleUserDropdown(); }

async function doLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  document.getElementById('loginError').textContent = '';
  if (!email || !password) { document.getElementById('loginError').textContent = 'Please fill all fields'; return; }
  try {
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) { document.getElementById('loginError').textContent = data.message; return; }
    setUser(data.user, data.token);
    closeAuth();
    loadCart();
    toast(`Welcome back, ${data.user.name}! 👋`, 'success');
    if (data.user.role === 'admin') { showPage('admin'); loadAdminDashboard(); }
  } catch { document.getElementById('loginError').textContent = 'Connection error. Try again.'; }
}

async function doRegister() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  document.getElementById('registerError').textContent = '';
  if (!name || !email || !password) { document.getElementById('registerError').textContent = 'Fill all fields'; return; }
  if (password.length < 6) { document.getElementById('registerError').textContent = 'Password min 6 chars'; return; }
  try {
    const res = await fetch(`${API}/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (!res.ok) { document.getElementById('registerError').textContent = data.errors?.[0]?.msg || data.message; return; }
    setUser(data.user, data.token);
    closeAuth();
    loadCart();
    toast(`Welcome to ShopIndia, ${data.user.name}! 🎉`, 'success');
  } catch { document.getElementById('registerError').textContent = 'Connection error.'; }
}

function showAuth() { document.getElementById('authOverlay').classList.add('open'); }
function closeAuth() { document.getElementById('authOverlay').classList.remove('open'); }
function switchAuthTab(tab) {
  document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('loginTab').className = `form-tab ${tab==='login'?'active':''}`;
  document.getElementById('registerTab').className = `form-tab ${tab==='register'?'active':''}`;
  document.getElementById('authModalTitle').textContent = tab === 'login' ? 'Welcome Back' : 'Create Account';
  document.getElementById('loginError').textContent = '';
  document.getElementById('registerError').textContent = '';
}

/* ─── Pages ─────────────────────────────────────────────────── */
function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  window.scrollTo(0, 0);
  if (page === 'orders') loadOrders();
  if (page === 'admin') { loadAdminDashboard(); showAdminPanel('dashboard'); }
  if (page === 'checkout') renderCheckout();
  if (page === 'home') { currentPage = 1; loadProducts(); }
}

/* ─── Theme ─────────────────────────────────────────────────── */
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  updateThemeIcon(next);
}
function updateThemeIcon(theme) {
  const icon = document.getElementById('themeIcon');
  icon.innerHTML = theme === 'dark'
    ? '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
    : '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>';
}

/* ─── Products ──────────────────────────────────────────────── */
async function loadCategories() {
  try {
    const res = await fetch(`${API}/products/categories`);
    const cats = await res.json();
    const container = document.getElementById('categoryPills');
    const all = [{ category: 'All', count: cats.reduce((s, c) => s + c.count, 0) }, ...cats];
    container.innerHTML = all.map(c => `
      <button class="cat-pill ${c.category === currentCategory ? 'active' : ''}"
        onclick="selectCategory('${c.category}')">
        ${getCatEmoji(c.category)} ${c.category} <span style="opacity:.6;font-size:11px">(${c.count})</span>
      </button>`).join('');
  } catch {}
}

function getCatEmoji(cat) {
  const map = { 'All':'🛍️', 'Electronics':'📱', 'Groceries':'🥦', 'Furniture':'🛋️',
    'Home & Kitchen':'🏠', 'Fashion & Lifestyle':'👗', 'Beauty & Health':'💄',
    'Sports & Outdoor':'⚽', 'Toys & Kids':'🧸', 'Books':'📚' };
  return map[cat] || '📦';
}

function selectCategory(cat) {
  currentCategory = cat;
  currentPage = 1;
  document.querySelectorAll('.cat-pill').forEach(p => {
    p.classList.toggle('active', p.textContent.trim().startsWith(getCatEmoji(cat) + ' ' + cat) || (cat === 'All' && p.textContent.includes('All')));
  });
  loadProducts();
}

function handleSearch(val) {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => { currentSearch = val; currentPage = 1; loadProducts(); }, 350);
}

function applyFilters() { currentPage = 1; loadProducts(); }

async function loadProducts() {
  const grid = document.getElementById('productsGrid');
  grid.innerHTML = Array(8).fill('<div class="skeleton skeleton-card"></div>').join('');

  const sort = document.getElementById('sortSelect')?.value || '';
  const rating = document.getElementById('ratingFilter')?.value || '';
  const priceRange = document.getElementById('priceFilter')?.value || '';
  const [minP, maxP] = priceRange ? priceRange.split(',') : ['', ''];

  const params = new URLSearchParams({
    page: currentPage, limit: 24,
    ...(currentSearch && { search: currentSearch }),
    ...(currentCategory !== 'All' && { category: currentCategory }),
    ...(sort && { sort }),
    ...(rating && { rating }),
    ...(minP && { min_price: minP }),
    ...(maxP && { max_price: maxP }),
  });

  try {
    const res = await fetch(`${API}/products?${params}`);
    const { products, total, pages } = await res.json();

    document.getElementById('filterCount').textContent = `${total} products`;

    if (!products.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <div class="empty-state-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your filters or search</p>
      </div>`;
      document.getElementById('pagination').innerHTML = '';
      return;
    }

    grid.innerHTML = products.map(p => productCard(p)).join('');
    renderPagination(pages);
  } catch (err) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="empty-state-icon">⚠️</div>
      <h3>Could not load products</h3>
      <p>Make sure the backend server is running</p>
    </div>`;
  }
}

function productCard(p) {
  const stars = renderStars(p.rating);
  const price = formatPrice(p.price);
  const badge = p.stock < 10 ? `<div class="product-badge">Low Stock</div>` :
                p.rating >= 4.7 ? `<div class="product-badge green">Top Rated</div>` : '';
  return `
    <div class="product-card" onclick="openProduct(${p.id})">
      <div class="product-img-wrap">
        <img class="product-img" src="${p.image_url}" alt="${escHtml(p.name)}" loading="lazy"
          onerror="this.src='https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&q=80'"/>
        ${badge}
      </div>
      <div class="product-body">
        <div class="product-category">${p.category}</div>
        <div class="product-name">${escHtml(p.name)}</div>
        <div class="product-seller">by ${escHtml(p.seller_name || '')}</div>
        <div class="product-rating">
          <span class="stars">${stars}</span>
          <span>${p.rating}</span>
        </div>
        <div class="product-footer">
          <div class="product-price">${price}</div>
          <button class="add-to-cart-btn" onclick="event.stopPropagation();quickAddToCart(${p.id},'${escHtml(p.name)}')" title="Add to cart">
            <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
        </div>
      </div>
    </div>`;
}

function renderPagination(totalPages) {
  const container = document.getElementById('pagination');
  if (totalPages <= 1) { container.innerHTML = ''; return; }
  let html = `<button class="page-btn" onclick="goPage(${currentPage-1})" ${currentPage===1?'disabled':''}>←</button>`;
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  if (start > 1) html += `<button class="page-btn" onclick="goPage(1)">1</button>${start > 2 ? '<span style="padding:0 4px">…</span>' : ''}`;
  for (let i = start; i <= end; i++)
    html += `<button class="page-btn ${i===currentPage?'active':''}" onclick="goPage(${i})">${i}</button>`;
  if (end < totalPages) html += `${end < totalPages-1 ? '<span style="padding:0 4px">…</span>' : ''}<button class="page-btn" onclick="goPage(${totalPages})">${totalPages}</button>`;
  html += `<button class="page-btn" onclick="goPage(${currentPage+1})" ${currentPage===totalPages?'disabled':''}>→</button>`;
  container.innerHTML = html;
}

function goPage(p) { currentPage = p; loadProducts(); window.scrollTo({ top: document.getElementById('shopSection').offsetTop - 80, behavior: 'smooth' }); }

/* ─── Product Detail ────────────────────────────────────────── */
async function openProduct(id) {
  showPage('product');
  document.getElementById('productDetailContent').innerHTML = `<div style="display:flex;justify-content:center;padding:60px"><div class="skeleton" style="width:100%;height:400px;border-radius:12px"></div></div>`;
  try {
    const res = await fetch(`${API}/products/${id}`);
    const p = await res.json();
    let variantsHtml = '';
    if (p.variants) {
      const v = typeof p.variants === 'string' ? JSON.parse(p.variants) : p.variants;
      for (const [key, options] of Object.entries(v)) {
        if (Array.isArray(options) && options.length) {
          variantsHtml += `<div class="variant-group">
            <div class="variant-label">${capitalize(key)}</div>
            <div class="variant-options">
              ${options.map((opt, i) => `<button class="variant-btn ${i===0?'selected':''}" onclick="selectVariant(this,'${key}')">${opt}</button>`).join('')}
            </div>
          </div>`;
        }
      }
    }
    const stockClass = p.stock === 0 ? 'out' : p.stock < 10 ? 'low' : 'in-stock';
    const stockText = p.stock === 0 ? '❌ Out of Stock' : p.stock < 10 ? `⚠️ Only ${p.stock} left` : `✅ In Stock (${p.stock} available)`;
    document.getElementById('productDetailContent').innerHTML = `
      <div class="product-detail-grid">
        <div>
          <img class="product-detail-img" src="${p.image_url}" alt="${escHtml(p.name)}"
            onerror="this.src='https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=600&q=80'"/>
        </div>
        <div class="product-detail-info">
          <div class="detail-category">${getCatEmoji(p.category)} ${p.category}</div>
          <h1 class="detail-title">${escHtml(p.name)}</h1>
          <div class="product-rating" style="font-size:16px">
            <span class="stars">${renderStars(p.rating)}</span>
            <span>${p.rating} Rating</span>
          </div>
          <div class="detail-price">${formatPrice(p.price)}</div>
          <div class="detail-seller">
            <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
            Sold by <strong>${escHtml(p.seller_name || 'ShopIndia')}</strong>
          </div>
          <div class="detail-stock ${stockClass}">${stockText}</div>
          <div class="detail-desc">${escHtml(p.description || '')}</div>
          ${variantsHtml}
          <div class="qty-control">
            <span style="font-size:14px;font-weight:600;color:var(--text-2)">Qty:</span>
            <button class="qty-btn" onclick="changeDetailQty(-1)">−</button>
            <span class="qty-num" id="detailQty">1</span>
            <button class="qty-btn" onclick="changeDetailQty(1)">+</button>
          </div>
          <div class="detail-actions">
            <button class="btn btn-primary" style="flex:1" onclick="addToCartFromDetail(${p.id})" ${p.stock===0?'disabled':''}>
              <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              ${p.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
            </button>
          </div>
        </div>
      </div>`;
  } catch { document.getElementById('productDetailContent').innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load product</h3></div>'; }
}

function selectVariant(btn, key) {
  btn.closest('.variant-options').querySelectorAll('.variant-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
}

let detailQty = 1;
function changeDetailQty(delta) {
  detailQty = Math.max(1, detailQty + delta);
  document.getElementById('detailQty').textContent = detailQty;
}

async function addToCartFromDetail(productId) {
  if (!currentUser) { showAuth(); return; }
  const selectedVariants = {};
  document.querySelectorAll('.variant-group').forEach(group => {
    const key = group.querySelector('.variant-label').textContent.toLowerCase();
    const selected = group.querySelector('.variant-btn.selected');
    if (selected) selectedVariants[key] = selected.textContent;
  });
  await addToCart(productId, detailQty, selectedVariants);
}

async function quickAddToCart(productId, name) {
  if (!currentUser) { showAuth(); return; }
  await addToCart(productId, 1, {});
}

/* ─── Cart ──────────────────────────────────────────────────── */
async function loadCart() {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API}/cart`, { headers: authHeaders() });
    if (res.ok) { cartData = await res.json(); renderCart(); }
  } catch {}
}

async function addToCart(productId, quantity = 1, variant = {}) {
  try {
    const res = await fetch(`${API}/cart`, {
      method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: productId, quantity, variant })
    });
    if (res.ok) { await loadCart(); toast('Added to cart! 🛒', 'success'); }
    else { const d = await res.json(); toast(d.message || 'Error', 'error'); }
  } catch { toast('Failed to add to cart', 'error'); }
}

async function updateCartQty(cartId, qty) {
  try {
    await fetch(`${API}/cart/${cartId}`, {
      method: 'PUT', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ quantity: qty })
    });
    await loadCart();
  } catch {}
}

async function removeFromCart(cartId) {
  try {
    await fetch(`${API}/cart/${cartId}`, { method: 'DELETE', headers: authHeaders() });
    await loadCart();
    toast('Removed from cart');
  } catch {}
}

function renderCart() {
  const itemsEl = document.getElementById('cartItems');
  const footerEl = document.getElementById('cartFooter');
  const countEl = document.getElementById('cartCount');

  if (!cartData.length) {
    countEl.style.display = 'none';
    footerEl.style.display = 'none';
    itemsEl.innerHTML = `<div class="cart-empty">
      <div class="cart-empty-icon">🛒</div>
      <p>Your cart is empty</p>
      <button class="btn btn-primary btn-sm" onclick="toggleCart();showPage('home')">Start Shopping</button>
    </div>`;
    return;
  }

  const total = cartData.reduce((s, i) => s + i.price * i.quantity, 0);
  countEl.style.display = 'flex';
  countEl.textContent = cartData.reduce((s, i) => s + i.quantity, 0);
  footerEl.style.display = 'block';
  document.getElementById('cartTotal').textContent = formatPrice(total);

  itemsEl.innerHTML = cartData.map(item => `
    <div class="cart-item">
      <img class="cart-item-img" src="${item.image_url}" alt="${escHtml(item.name)}"
        onerror="this.src='https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=300&q=80'"/>
      <div class="cart-item-info">
        <div class="cart-item-name">${escHtml(item.name)}</div>
        <div class="cart-item-price">${formatPrice(item.price)}</div>
        <div class="cart-item-qty">
          <button class="cart-qty-btn" onclick="updateCartQty(${item.id},${item.quantity-1})">−</button>
          <span style="font-weight:600;min-width:20px;text-align:center">${item.quantity}</span>
          <button class="cart-qty-btn" onclick="updateCartQty(${item.id},${item.quantity+1})">+</button>
          <span style="font-size:13px;color:var(--text-3);margin-left:4px">= ${formatPrice(item.price * item.quantity)}</span>
        </div>
      </div>
      <div class="cart-item-remove" onclick="removeFromCart(${item.id})" title="Remove">✕</div>
    </div>`).join('');
}

function toggleCart() {
  document.getElementById('cartSidebar').classList.toggle('open');
  document.getElementById('cartOverlay').classList.toggle('open');
}

function goToCheckout() {
  if (!currentUser) { toggleCart(); showAuth(); return; }
  toggleCart();
  showPage('checkout');
}

/* ─── Checkout ──────────────────────────────────────────────── */
function renderCheckout() {
  const itemsEl = document.getElementById('checkoutItems');
  const subtotal = cartData.reduce((s, i) => s + i.price * i.quantity, 0);
  const tax = subtotal * 0.18;
  const total = subtotal + tax;

  itemsEl.innerHTML = cartData.map(item => `
    <div class="order-summary-item">
      <img class="order-summary-img" src="${item.image_url}" alt="${escHtml(item.name)}"
        onerror="this.src='https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=100&q=80'"/>
      <span class="order-summary-name">${escHtml(item.name)} <span style="color:var(--text-3)">×${item.quantity}</span></span>
      <span class="order-summary-price">${formatPrice(item.price * item.quantity)}</span>
    </div>`).join('');

  document.getElementById('checkoutSubtotal').textContent = formatPrice(subtotal);
  document.getElementById('checkoutTax').textContent = formatPrice(tax);
  document.getElementById('checkoutGrandTotal').textContent = formatPrice(total);

  if (currentUser) {
    document.getElementById('shippingName').value = currentUser.name || '';
  }
}

async function placeOrder() {
  const name = document.getElementById('shippingName').value.trim();
  const phone = document.getElementById('shippingPhone').value.trim();
  const street = document.getElementById('shippingStreet').value.trim();
  const city = document.getElementById('shippingCity').value.trim();
  const pin = document.getElementById('shippingPin').value.trim();
  const state = document.getElementById('shippingState').value;

  if (!name || !phone || !street || !city || !pin) { toast('Please fill all address fields', 'error'); return; }
  if (!/^\d{6}$/.test(pin)) { toast('Invalid PIN code', 'error'); return; }

  const address = `${name}, ${phone}\n${street}, ${city} - ${pin}, ${state}`;
  try {
    const res = await fetch(`${API}/orders`, {
      method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ shipping_address: address })
    });
    const data = await res.json();
    if (!res.ok) { toast(data.message || 'Order failed', 'error'); return; }
    cartData = [];
    renderCart();
    showPage('orders');
    toast(`Order #${data.orderId} placed successfully! 🎉`, 'success');
  } catch { toast('Failed to place order', 'error'); }
}

/* ─── Orders ────────────────────────────────────────────────── */
async function loadOrders() {
  if (!currentUser) { showAuth(); return; }
  document.getElementById('ordersList').innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-3)">Loading orders…</div>';
  try {
    const res = await fetch(`${API}/orders/my`, { headers: authHeaders() });
    const orders = await res.json();
    if (!orders.length) {
      document.getElementById('ordersList').innerHTML = `<div class="empty-state">
        <div class="empty-state-icon">📦</div>
        <h3>No orders yet</h3>
        <p>Start shopping to see your orders here</p>
        <button class="btn btn-primary" onclick="showPage('home')" style="margin-top:12px">Shop Now</button>
      </div>`;
      return;
    }
    document.getElementById('ordersList').innerHTML = orders.map(order => `
      <div class="order-card">
        <div class="order-card-header">
          <div>
            <div class="order-id">Order #${order.id}</div>
            <div class="order-date">${formatDate(order.created_at)}</div>
          </div>
          <span class="order-status status-${order.status}">${capitalize(order.status)}</span>
        </div>
        <div class="order-card-body">
          <div class="order-items-list">
            ${(order.items || []).map(item => `
              <div class="order-item">
                <img class="order-item-img" src="${item.image_url || ''}" alt="${escHtml(item.name || '')}"
                  onerror="this.src='https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=100&q=80'"/>
                <div class="order-item-name">${escHtml(item.name || 'Product')}</div>
                <div class="order-item-meta">×${item.quantity} · ${formatPrice(item.price)}</div>
              </div>`).join('')}
          </div>
          <div class="order-total-row">
            <span class="order-total-label">Order Total</span>
            <span class="order-total-value">${formatPrice(order.total_price)}</span>
          </div>
          ${order.shipping_address ? `<div style="margin-top:8px;font-size:13px;color:var(--text-3)">📍 ${escHtml(order.shipping_address)}</div>` : ''}
        </div>
      </div>`).join('');
  } catch { document.getElementById('ordersList').innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Failed to load orders</h3></div>'; }
}

/* ─── Admin ─────────────────────────────────────────────────── */
function showAdminPanel(panel, navEl) {
  document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.admin-nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`panel-${panel}`)?.classList.add('active');
  if (navEl) navEl.classList.add('active');
  if (panel === 'dashboard') loadAdminDashboard();
  if (panel === 'products') loadAdminProducts();
  if (panel === 'orders-admin') loadAdminOrders();
  if (panel === 'users') loadAdminUsers();
}

async function loadAdminDashboard() {
  try {
    const res = await fetch(`${API}/admin/analytics`, { headers: authHeaders() });
    const data = await res.json();
    const { stats, ordersByStatus, revenueByDay, topProducts, recentOrders } = data;

    // Stat Cards
    document.getElementById('statCards').innerHTML = `
      <div class="stat-card">
        <div class="stat-icon orange">📦</div>
        <div><div class="stat-value">${stats.totalOrders}</div><div class="stat-label">Total Orders</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon green">💰</div>
        <div><div class="stat-value revenue-value">${formatPrice(stats.totalRevenue)}</div><div class="stat-label">Total Revenue</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon blue">👥</div>
        <div><div class="stat-value">${stats.totalUsers}</div><div class="stat-label">Registered Users</div></div>
      </div>
      <div class="stat-card">
        <div class="stat-icon purple">🛍️</div>
        <div><div class="stat-value">${stats.totalProducts}</div><div class="stat-label">Total Products</div></div>
      </div>`;

    // Revenue Bar Chart
    renderBarChart('revenueChart', revenueByDay, 'date', 'revenue');

    // Status Donut Chart
    renderStatusChart(ordersByStatus);

    // Top Products
    document.getElementById('topProductsList').innerHTML = topProducts.length
      ? `<div style="display:flex;flex-direction:column;gap:10px">
          ${topProducts.map((p, i) => `
            <div style="display:flex;align-items:center;gap:12px;padding:10px;background:var(--bg-2);border-radius:8px">
              <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:18px;color:var(--accent);min-width:28px">${i+1}</span>
              <img src="${p.image_url}" style="width:40px;height:40px;border-radius:6px;object-fit:cover"
                onerror="this.src='https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=100&q=80'"/>
              <div style="flex:1;min-width:0">
                <div style="font-weight:500;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(p.name)}</div>
                <div style="font-size:12px;color:var(--text-3)">${p.category} · ${p.total_sold} sold</div>
              </div>
              <div style="font-family:'Syne',sans-serif;font-weight:700;color:var(--accent)">${formatPrice(p.revenue)}</div>
            </div>`).join('')}
        </div>`
      : '<div style="color:var(--text-3);padding:20px;text-align:center">No sales data yet</div>';

    // Recent Orders
    document.getElementById('recentOrdersList').innerHTML = recentOrders.length
      ? `<div style="overflow-x:auto"><table class="data-table">
          <thead><tr><th>ID</th><th>Customer</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
          <tbody>${recentOrders.map(o => `
            <tr>
              <td><strong>#${o.id}</strong></td>
              <td>${escHtml(o.user_name)}<br><span style="color:var(--text-3);font-size:12px">${o.email}</span></td>
              <td><strong>${formatPrice(o.total_price)}</strong></td>
              <td><span class="order-status status-${o.status}">${capitalize(o.status)}</span></td>
              <td style="font-size:13px;color:var(--text-3)">${formatDate(o.created_at)}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>`
      : '<div style="color:var(--text-3);padding:20px;text-align:center">No orders yet</div>';
  } catch (err) {
    toast('Failed to load dashboard', 'error');
  }
}

function renderBarChart(containerId, data, labelKey, valueKey) {
  const container = document.getElementById(containerId);
  if (!data || !data.length) { container.innerHTML = '<div style="color:var(--text-3);text-align:center;padding:40px">No data yet</div>'; return; }
  const max = Math.max(...data.map(d => d[valueKey] || 0)) || 1;
  container.innerHTML = data.map(d => {
    const pct = Math.max(4, ((d[valueKey] || 0) / max) * 100);
    const label = d[labelKey]?.split('-').slice(1).join('/') || d[labelKey] || '';
    return `<div class="bar-wrap">
      <div class="bar" style="height:${pct}%" title="${formatPrice(d[valueKey] || 0)}"></div>
      <div class="bar-label">${label}</div>
    </div>`;
  }).join('');
}

function renderStatusChart(statusData) {
  const canvas = document.getElementById('statusChart');
  const legend = document.getElementById('statusLegend');
  if (!canvas) return;
  const colors = { placed:'#2563eb', processing:'#b7860b', shipped:'#1565c0', delivered:'#2d7d4a', cancelled:'#c0392b' };
  const ctx = canvas.getContext('2d');
  const total = statusData.reduce((s, d) => s + (d.count || 0), 0) || 1;
  let startAngle = -Math.PI / 2;
  ctx.clearRect(0, 0, 160, 160);
  statusData.forEach(d => {
    const slice = (d.count / total) * 2 * Math.PI;
    ctx.beginPath(); ctx.moveTo(80, 80);
    ctx.arc(80, 80, 70, startAngle, startAngle + slice);
    ctx.closePath();
    ctx.fillStyle = colors[d.status] || '#999';
    ctx.fill();
    startAngle += slice;
  });
  // Donut hole
  ctx.beginPath(); ctx.arc(80, 80, 40, 0, 2*Math.PI);
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--surface') || '#fff';
  ctx.fill();
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--text') || '#000';
  ctx.textAlign = 'center'; ctx.font = 'bold 18px Syne,sans-serif';
  ctx.fillText(total, 80, 85);

  legend.innerHTML = statusData.map(d => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${colors[d.status]||'#999'}"></div>
      <span>${capitalize(d.status)}: <strong>${d.count}</strong></span>
    </div>`).join('');
}

async function loadAdminProducts() {
  const search = document.getElementById('adminProductSearch')?.value || '';
  const params = new URLSearchParams({ page: adminProductPage, limit: 15, ...(search && { search }) });
  try {
    const res = await fetch(`${API}/products?${params}`, { headers: authHeaders() });
    const { products, total, pages } = await res.json();
    document.getElementById('adminProductsTable').innerHTML = products.map(p => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <img src="${p.image_url}" style="width:40px;height:40px;border-radius:6px;object-fit:cover"
              onerror="this.src='https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=100&q=80'"/>
            <span style="font-weight:500;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${escHtml(p.name)}">${escHtml(p.name)}</span>
          </div>
        </td>
        <td><span class="tag">${p.category}</span></td>
        <td><strong>${formatPrice(p.price)}</strong></td>
        <td><span style="color:${p.stock<10?'var(--red)':p.stock<50?'var(--yellow)':'var(--green)'}">${p.stock}</span></td>
        <td><span class="stars">${renderStars(p.rating)}</span> ${p.rating}</td>
        <td>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm btn-secondary" onclick="openProductModal(${JSON.stringify(p).replace(/"/g,'&quot;')})">Edit</button>
            <button class="btn btn-sm btn-danger" onclick="deleteProduct(${p.id},'${escHtml(p.name)}')">Del</button>
          </div>
        </td>
      </tr>`).join('');
    // Pagination
    renderAdminPagination('adminProductsPagination', pages, adminProductPage, p => { adminProductPage = p; loadAdminProducts(); });
  } catch { toast('Failed to load products', 'error'); }
}

function adminSearchProducts() { adminProductPage = 1; clearTimeout(searchTimeout); searchTimeout = setTimeout(loadAdminProducts, 300); }

async function loadAdminOrders() {
  const status = document.getElementById('adminOrderStatus')?.value || '';
  const params = new URLSearchParams({ page: adminOrderPage, limit: 15, ...(status && { status }) });
  try {
    const res = await fetch(`${API}/orders?${params}`, { headers: authHeaders() });
    const { orders, total } = await res.json();
    document.getElementById('adminOrdersTable').innerHTML = orders.map(o => `
      <tr>
        <td><strong>#${o.id}</strong></td>
        <td>${escHtml(o.user_name)}<br><span style="color:var(--text-3);font-size:12px">${o.email}</span></td>
        <td style="font-size:13px">${(o.items||[]).length} item(s)</td>
        <td><strong>${formatPrice(o.total_price)}</strong></td>
        <td><span class="order-status status-${o.status}">${capitalize(o.status)}</span></td>
        <td style="font-size:13px;color:var(--text-3)">${formatDate(o.created_at)}</td>
        <td>
          <select class="filter-select" style="padding:6px 28px 6px 8px;font-size:13px" onchange="updateOrderStatus(${o.id},this.value)">
            ${['placed','processing','shipped','delivered','cancelled'].map(s => `<option value="${s}" ${s===o.status?'selected':''}>${capitalize(s)}</option>`).join('')}
          </select>
        </td>
      </tr>`).join('');
    renderAdminPagination('adminOrdersPagination', Math.ceil(total/15), adminOrderPage, p => { adminOrderPage = p; loadAdminOrders(); });
  } catch { toast('Failed to load orders', 'error'); }
}

async function updateOrderStatus(orderId, status) {
  try {
    const res = await fetch(`${API}/orders/${orderId}/status`, {
      method: 'PATCH', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    if (res.ok) toast(`Order #${orderId} updated to ${status}`, 'success');
    else toast('Update failed', 'error');
  } catch { toast('Error', 'error'); }
}

async function loadAdminUsers() {
  const search = document.getElementById('adminUserSearch')?.value || '';
  const params = new URLSearchParams({ page: adminUserPage, limit: 15, ...(search && { search }) });
  try {
    const res = await fetch(`${API}/admin/users?${params}`, { headers: authHeaders() });
    const { users, total } = await res.json();
    document.getElementById('adminUsersTable').innerHTML = users.map(u => `
      <tr>
        <td><strong>${escHtml(u.name)}</strong></td>
        <td style="color:var(--text-2)">${u.email}</td>
        <td>${u.total_orders}</td>
        <td><strong>${formatPrice(u.total_spent)}</strong></td>
        <td style="font-size:13px;color:var(--text-3)">${formatDate(u.created_at)}</td>
        <td>
          <button class="btn btn-sm btn-danger" onclick="deleteUser(${u.id},'${escHtml(u.name)}')">Delete</button>
        </td>
      </tr>`).join('');
    renderAdminPagination('adminUsersPagination', Math.ceil(total/15), adminUserPage, p => { adminUserPage = p; loadAdminUsers(); });
  } catch { toast('Failed to load users', 'error'); }
}

async function deleteUser(id, name) {
  if (!confirm(`Delete user "${name}"? This cannot be undone.`)) return;
  try {
    const res = await fetch(`${API}/admin/users/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (res.ok) { toast('User deleted'); loadAdminUsers(); }
    else toast('Failed', 'error');
  } catch { toast('Error', 'error'); }
}

function renderAdminPagination(containerId, totalPages, currentPg, onPage) {
  const el = document.getElementById(containerId);
  if (!el || totalPages <= 1) { if(el) el.innerHTML = ''; return; }
  let html = '';
  for (let i = 1; i <= totalPages; i++)
    html += `<button class="page-btn ${i===currentPg?'active':''}" onclick="(${onPage.toString()})(${i})">${i}</button>`;
  el.innerHTML = html;
}

/* ─── Product Modal (Admin) ─────────────────────────────────── */
function openProductModal(product) {
  document.getElementById('productModalOverlay').classList.add('open');
  if (product && product.id) {
    document.getElementById('productModalTitle').textContent = 'Edit Product';
    document.getElementById('editProductId').value = product.id;
    document.getElementById('pName').value = product.name || '';
    document.getElementById('pPrice').value = product.price || '';
    document.getElementById('pCategory').value = product.category || 'Electronics';
    document.getElementById('pStock').value = product.stock || '';
    document.getElementById('pRating').value = product.rating || '';
    document.getElementById('pImage').value = product.image_url || '';
    document.getElementById('pSeller').value = product.seller_name || '';
    document.getElementById('pDesc').value = product.description || '';
  } else {
    document.getElementById('productModalTitle').textContent = 'Add Product';
    document.getElementById('editProductId').value = '';
    ['pName','pPrice','pStock','pRating','pImage','pSeller','pDesc'].forEach(id => document.getElementById(id).value = '');
  }
  document.getElementById('productModalError').textContent = '';
}

function closeProductModal() { document.getElementById('productModalOverlay').classList.remove('open'); }

async function saveProduct() {
  const id = document.getElementById('editProductId').value;
  const body = {
    name: document.getElementById('pName').value.trim(),
    price: parseFloat(document.getElementById('pPrice').value),
    category: document.getElementById('pCategory').value,
    stock: parseInt(document.getElementById('pStock').value) || 100,
    rating: parseFloat(document.getElementById('pRating').value) || 4.0,
    image_url: document.getElementById('pImage').value.trim(),
    seller_name: document.getElementById('pSeller').value.trim(),
    description: document.getElementById('pDesc').value.trim(),
  };
  if (!body.name || !body.price || !body.category) {
    document.getElementById('productModalError').textContent = 'Name, price and category are required';
    return;
  }
  try {
    const url = id ? `${API}/products/${id}` : `${API}/products`;
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method, headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.ok) {
      closeProductModal();
      toast(id ? 'Product updated!' : 'Product added!', 'success');
      loadAdminProducts();
      loadCategories();
    } else {
      const d = await res.json();
      document.getElementById('productModalError').textContent = d.message || 'Save failed';
    }
  } catch { document.getElementById('productModalError').textContent = 'Connection error'; }
}

async function deleteProduct(id, name) {
  if (!confirm(`Delete "${name}"?`)) return;
  try {
    const res = await fetch(`${API}/products/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (res.ok) { toast('Product deleted'); loadAdminProducts(); loadCategories(); }
    else toast('Delete failed', 'error');
  } catch { toast('Error', 'error'); }
}

/* ─── Helpers ───────────────────────────────────────────────── */
function authHeaders() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatPrice(n) {
  const num = Math.round(parseFloat(n || 0));
  const s = num.toString();
  // Indian number format: last 3 digits, then groups of 2
  if (s.length <= 3) return '₹' + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const formatted = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
  return '₹' + formatted;
}
function formatDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function renderStars(rating) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;
  return '★'.repeat(full) + (half ? '⯨' : '') + '☆'.repeat(empty);
}

function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

function escHtml(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function toast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${type==='success'?'✅':type==='error'?'❌':'ℹ️'} ${message}`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3100);
}

function setDashboardDate() {
  const el = document.getElementById('dashboardDate');
  if (el) el.textContent = new Date().toLocaleDateString('en-IN', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
}

// Close modals on overlay click
document.getElementById('authOverlay')?.addEventListener('click', e => { if(e.target.id==='authOverlay') closeAuth(); });
document.getElementById('productModalOverlay')?.addEventListener('click', e => { if(e.target.id==='productModalOverlay') closeProductModal(); });
