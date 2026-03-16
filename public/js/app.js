/* ═══════════════════════════════════════════
   SD ATTORNEYS — SPA Application
   ═══════════════════════════════════════════ */

// ── State ──
let currentUser = null;
let categoriesCache = null;

// ── Icon map for categories ──
const iconMap = {
  'shield': 'shield', 'briefcase': 'briefcase', 'landmark': 'landmark',
  'home': 'home', 'hard-hat': 'hard-hat', 'users': 'users',
  'handshake': 'handshake', 'file-shield': 'file-shield',
  'calculator': 'calculator', 'heart': 'heart', 'stethoscope': 'stethoscope',
  'scale': 'scale', 'gavel': 'gavel', 'globe': 'globe', 'id-card': 'id-card'
};

// ── Router ──
const router = {
  routes: [],
  add(path, handler) { this.routes.push({ path, handler }); },
  navigate(path) {
    history.pushState(null, '', path);
    this.resolve();
  },
  resolve() {
    const path = location.pathname + location.search;
    for (const route of this.routes) {
      const match = this.match(route.path, path);
      if (match) { route.handler(match); return; }
    }
    renderNotFound();
  },
  match(pattern, path) {
    const cleanPath = path.split('?')[0];
    const query = path.includes('?') ? Object.fromEntries(new URLSearchParams(path.split('?')[1])) : {};
    if (pattern === cleanPath) return { params: {}, query };
    const patternParts = pattern.split('/');
    const pathParts = cleanPath.split('/');
    if (patternParts.length !== pathParts.length) return null;
    const params = {};
    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i].startsWith(':')) {
        params[patternParts[i].slice(1)] = pathParts[i];
      } else if (patternParts[i] !== pathParts[i]) return null;
    }
    return { params, query };
  }
};

// ── API Helper ──
async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

// ── Init ──
document.addEventListener('DOMContentLoaded', async () => {
  // Check auth
  try {
    const { user } = await api('/auth/me');
    currentUser = user;
    updateAuthUI();
  } catch (e) {}

  // Load categories for nav
  await loadCategories();

  // Define routes
  router.add('/', renderHome);
  router.add('/category/:slug', renderCategory);
  router.add('/search', renderSearch);
  router.add('/attorney/:slug', renderListing);
  router.add('/dashboard', renderDashboard);
  router.add('/dashboard/new', renderListingForm);
  router.add('/dashboard/edit/:id', renderListingForm);
  router.add('/admin', renderAdmin);

  // Listen for popstate
  window.addEventListener('popstate', () => router.resolve());

  // Intercept link clicks
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="/"]');
    if (a && !a.hasAttribute('data-external')) {
      e.preventDefault();
      router.navigate(a.getAttribute('href'));
    }
  });

  // Initial render
  router.resolve();
  lucide.createIcons();
});

// ── Categories loader ──
async function loadCategories() {
  try {
    categoriesCache = await api('/api/categories');
    const nav = document.getElementById('nav-categories');
    nav.innerHTML = categoriesCache.map(c => `
      <a href="/category/${c.slug}">${c.name}</a>
    `).join('');
  } catch (e) {
    categoriesCache = [];
  }
}

// ── Auth UI ──
function updateAuthUI() {
  const el = document.getElementById('header-auth');
  if (currentUser) {
    el.innerHTML = `
      <div class="nav-dropdown">
        <button class="btn btn-ghost">
          <i data-lucide="user" style="width:16px;height:16px"></i> ${escapeHtml(currentUser.name)}
          <i data-lucide="chevron-down" style="width:14px;height:14px"></i>
        </button>
        <div class="nav-dropdown-menu" style="right:0;left:auto;transform:none">
          <a href="/dashboard"><i data-lucide="layout-dashboard" style="width:16px;height:16px"></i> Dashboard</a>
          <a href="/dashboard/new"><i data-lucide="plus" style="width:16px;height:16px"></i> Add Listing</a>
          ${currentUser.role === 'admin' ? '<a href="/admin"><i data-lucide="settings" style="width:16px;height:16px"></i> Admin Panel</a>' : ''}
          <a href="#" onclick="event.preventDefault(); handleLogout()"><i data-lucide="log-out" style="width:16px;height:16px"></i> Log Out</a>
        </div>
      </div>
      <a class="btn btn-primary" href="/dashboard/new">
        <i data-lucide="plus" style="width:16px;height:16px"></i> <span>Add Listing</span>
      </a>
    `;
  } else {
    el.innerHTML = `
      <button class="btn btn-ghost" onclick="showModal('login')">Log In</button>
      <a class="btn btn-primary" href="/dashboard/new" onclick="event.preventDefault(); requireAuth(() => router.navigate('/dashboard/new'))">
        <i data-lucide="plus" style="width:16px;height:16px"></i> <span>Add Listing</span>
      </a>
    `;
  }
  lucide.createIcons();
}

// ── Auth handlers ──
function showModal(type) {
  closeModals();
  document.getElementById(`modal-${type}`).classList.add('active');
}

function closeModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
}

function requireAuth(callback) {
  if (currentUser) { callback(); }
  else {
    window._authCallback = callback;
    showModal('login');
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));
  try {
    const res = await api('/auth/login', { method: 'POST', body: JSON.stringify(data) });
    currentUser = res.user;
    updateAuthUI();
    closeModals();
    form.reset();
    showToast('Welcome back!', 'success');
    if (window._authCallback) { window._authCallback(); window._authCallback = null; }
  } catch (err) {
    document.getElementById('login-error').textContent = err.message;
    document.getElementById('login-error').classList.add('show');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));
  try {
    const res = await api('/auth/register', { method: 'POST', body: JSON.stringify(data) });
    currentUser = res.user;
    updateAuthUI();
    closeModals();
    form.reset();
    showToast('Account created!', 'success');
    if (window._authCallback) { window._authCallback(); window._authCallback = null; }
  } catch (err) {
    document.getElementById('register-error').textContent = err.message;
    document.getElementById('register-error').classList.add('show');
  }
}

async function handleLogout() {
  await api('/auth/logout', { method: 'POST' });
  currentUser = null;
  updateAuthUI();
  router.navigate('/');
  showToast('Logged out', 'success');
}

// ── Toast ──
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
}

// ── Utility ──
function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function getInitials(name) {
  return (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function tierBadge(tier) {
  const labels = { featured: 'Featured', standard: 'Standard', free: 'Free' };
  return `<span class="badge badge-${tier}">${tier === 'featured' ? '★ ' : ''}${labels[tier] || tier}</span>`;
}

function statusBadge(status) {
  return `<span class="badge badge-${status}">${status}</span>`;
}

function photoHTML(photo, name, cls = '') {
  if (photo) return `<div class="${cls}"><img src="${photo}" alt="${escapeHtml(name)}"></div>`;
  return `<div class="${cls}">${getInitials(name)}</div>`;
}

// ═══════════════════════════════════════════
// PAGE RENDERERS
// ═══════════════════════════════════════════

// ── Homepage ──
async function renderHome() {
  const app = document.getElementById('app');
  document.getElementById('site-footer').style.display = '';

  app.innerHTML = `
    <section class="hero">
      <div class="container hero-content">
        <div class="hero-badge"><i data-lucide="map-pin" style="width:14px;height:14px"></i> San Diego, California</div>
        <h1>Find the Right San Diego Attorney</h1>
        <p>Browse our curated directory of qualified lawyers across 15+ practice areas. Find the right expert for your legal needs.</p>
        <form class="hero-search" onsubmit="event.preventDefault(); router.navigate('/search?q=' + encodeURIComponent(this.querySelector('input').value))">
          <input type="text" placeholder="Search by name, firm, or practice area..." aria-label="Search attorneys">
          <button type="submit"><i data-lucide="search" style="width:18px;height:18px"></i> Search</button>
        </form>
        <div class="hero-tags" id="hero-tags"></div>
      </div>
    </section>

    <section class="section" style="background:var(--white)">
      <div class="container">
        <div class="section-header">
          <div>
            <h2 class="section-title">Practice Areas</h2>
            <p class="section-subtitle">Browse attorneys by their area of legal expertise</p>
          </div>
        </div>
        <div class="categories-grid stagger-in" id="home-categories"><div class="spinner"></div></div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header">
          <div>
            <h2 class="section-title">Featured Attorneys</h2>
            <p class="section-subtitle">Spotlight on San Diego's distinguished legal professionals</p>
          </div>
          <a href="/dashboard/new" class="btn btn-gold" onclick="event.preventDefault(); requireAuth(() => router.navigate('/dashboard/new'))">
            <i data-lucide="star" style="width:16px;height:16px"></i> Get Featured
          </a>
        </div>
        <div class="featured-grid stagger-in" id="home-featured"><div class="spinner"></div></div>
      </div>
    </section>

    <section class="section" style="background:var(--white)">
      <div class="container">
        <div class="banner-ad">
          <div class="banner-ad-label">Advertisement</div>
          <h3>List Your Practice Today</h3>
          <p>Join San Diego's premier lawyer directory and connect with clients in your area.</p>
          <a href="/dashboard/new" class="btn btn-primary" onclick="event.preventDefault(); requireAuth(() => router.navigate('/dashboard/new'))">Add Your Listing</a>
        </div>
      </div>
    </section>
  `;

  lucide.createIcons();

  // Load categories
  const cats = categoriesCache || await api('/api/categories');
  document.getElementById('home-categories').innerHTML = cats.map(c => `
    <a href="/category/${c.slug}" class="category-card" style="text-decoration:none;color:inherit">
      <div class="category-card-icon"><i data-lucide="${iconMap[c.icon] || 'folder'}" style="width:22px;height:22px"></i></div>
      <h3>${escapeHtml(c.name)}</h3>
      <p>${escapeHtml(c.description)}</p>
      <div class="category-card-count">${c.listing_count} attorney${c.listing_count !== 1 ? 's' : ''}</div>
    </a>
  `).join('');

  // Hero tags
  document.getElementById('hero-tags').innerHTML = cats.slice(0, 6).map(c =>
    `<a href="/category/${c.slug}">${c.name}</a>`
  ).join('');

  // Load featured
  try {
    const featured = await api('/api/featured');
    if (featured.length > 0) {
      document.getElementById('home-featured').innerHTML = featured.map(l => `
        <a href="/attorney/${l.slug}" class="featured-card" style="text-decoration:none;color:inherit">
          <div class="featured-card-inner">
            <div class="featured-card-top">
              ${photoHTML(l.photo, l.name, 'featured-card-photo')}
              <div class="featured-card-details">
                <span class="badge badge-featured">★ Featured</span>
                <h3>${escapeHtml(l.name)}</h3>
                <div class="firm">${escapeHtml(l.firm_name) || 'Independent Practice'}</div>
              </div>
            </div>
            <p class="featured-card-bio">${escapeHtml(l.bio) || 'Experienced San Diego attorney ready to help with your legal needs.'}</p>
          </div>
        </a>
      `).join('');
    } else {
      document.getElementById('home-featured').innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <i data-lucide="star" style="width:40px;height:40px"></i>
          <h3>Featured Spots Available</h3>
          <p>Be the first featured attorney in our directory. Get prominent placement and attract more clients.</p>
          <a href="/dashboard/new" class="btn btn-gold" onclick="event.preventDefault(); requireAuth(() => router.navigate('/dashboard/new'))">Get Featured</a>
        </div>
      `;
    }
  } catch (e) {
    document.getElementById('home-featured').innerHTML = '<p>Unable to load featured attorneys.</p>';
  }

  lucide.createIcons();
}

// ── Category Page ──
async function renderCategory({ params }) {
  const app = document.getElementById('app');
  app.innerHTML = '<div class="spinner"></div>';

  try {
    const { category, listings } = await api(`/api/categories/${params.slug}`);

    app.innerHTML = `
      <div class="page-header">
        <div class="container">
          <a href="/" style="font-size:13px;color:var(--text-muted);display:inline-flex;align-items:center;gap:4px;margin-bottom:8px">
            <i data-lucide="arrow-left" style="width:14px;height:14px"></i> All Practice Areas
          </a>
          <h1>${escapeHtml(category.name)} Attorneys</h1>
          <p>${escapeHtml(category.description)}</p>
        </div>
      </div>
      <div class="container">
        <div class="category-layout">
          <div>
            ${listings.length > 0 ? `
              <div class="listings-grid stagger-in">
                ${listings.map(l => listingCardHTML(l)).join('')}
              </div>
            ` : `
              <div class="empty-state">
                <i data-lucide="search" style="width:40px;height:40px"></i>
                <h3>No Attorneys Yet</h3>
                <p>Be the first ${category.name.toLowerCase()} attorney listed in our directory.</p>
                <a href="/dashboard/new" class="btn btn-primary" onclick="event.preventDefault(); requireAuth(() => router.navigate('/dashboard/new'))">Add Your Listing</a>
              </div>
            `}
          </div>
          <div class="listing-detail-sidebar">
            <div class="ad-placeholder">
              <i data-lucide="megaphone" style="width:24px;height:24px;margin-bottom:8px"></i><br>
              Ad Space Available<br>
              <small>Contact us to advertise here</small>
            </div>
            <div class="sidebar-card">
              <h3>List Your Practice</h3>
              <p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px">
                Join our directory and connect with clients looking for ${escapeHtml(category.name.toLowerCase())} legal help.
              </p>
              <a href="/dashboard/new" class="btn btn-primary btn-sm" style="width:100%;justify-content:center" onclick="event.preventDefault(); requireAuth(() => router.navigate('/dashboard/new'))">Add Listing</a>
            </div>
          </div>
        </div>
      </div>
    `;
    lucide.createIcons();
  } catch (e) {
    app.innerHTML = `<div class="container" style="padding:60px 0;text-align:center"><h2>Category not found</h2><a href="/" class="btn btn-secondary" style="margin-top:16px">Go Home</a></div>`;
  }
}

function listingCardHTML(l) {
  return `
    <a href="/attorney/${l.slug}" class="listing-card ${l.tier === 'featured' ? 'is-featured' : ''}" style="text-decoration:none;color:inherit;display:block">
      <div class="listing-card-header">
        ${photoHTML(l.photo, l.name, 'listing-card-photo')}
        <div class="listing-card-info">
          <h3>${escapeHtml(l.name)} ${l.tier !== 'free' ? tierBadge(l.tier) : ''}</h3>
          <div class="firm">${escapeHtml(l.firm_name) || 'Independent Practice'}</div>
        </div>
      </div>
      <div class="listing-card-body">
        <p class="listing-card-bio">${escapeHtml(l.bio) || 'Experienced attorney serving the San Diego area.'}</p>
        <div class="listing-card-meta">
          ${l.phone ? `<span><i data-lucide="phone" style="width:12px;height:12px"></i> ${escapeHtml(l.phone)}</span>` : ''}
          ${l.city ? `<span><i data-lucide="map-pin" style="width:12px;height:12px"></i> ${escapeHtml(l.city)}, ${escapeHtml(l.state || 'CA')}</span>` : ''}
        </div>
      </div>
    </a>
  `;
}

// ── Search Page ──
async function renderSearch({ query }) {
  const app = document.getElementById('app');
  const q = query.q || '';
  app.innerHTML = `
    <div class="page-header">
      <div class="container">
        <h1>Search Results</h1>
        <form class="hero-search" style="max-width:500px;margin-top:16px;box-shadow:var(--shadow-sm);border:1px solid var(--border)" onsubmit="event.preventDefault(); router.navigate('/search?q=' + encodeURIComponent(this.querySelector('input').value))">
          <input type="text" placeholder="Search attorneys..." value="${escapeHtml(q)}" aria-label="Search">
          <button type="submit"><i data-lucide="search" style="width:18px;height:18px"></i> Search</button>
        </form>
      </div>
    </div>
    <div class="container" style="padding:36px 0 72px">
      <div id="search-results"><div class="spinner"></div></div>
    </div>
  `;
  lucide.createIcons();

  if (!q) {
    document.getElementById('search-results').innerHTML = '<p style="color:var(--text-muted)">Enter a search term to find attorneys.</p>';
    return;
  }

  try {
    const listings = await api(`/api/search?q=${encodeURIComponent(q)}`);
    if (listings.length > 0) {
      document.getElementById('search-results').innerHTML = `
        <p style="font-size:14px;color:var(--text-secondary);margin-bottom:20px">${listings.length} result${listings.length !== 1 ? 's' : ''} for "${escapeHtml(q)}"</p>
        <div class="listings-grid stagger-in">${listings.map(l => listingCardHTML(l)).join('')}</div>
      `;
    } else {
      document.getElementById('search-results').innerHTML = `
        <div class="empty-state">
          <i data-lucide="search-x" style="width:40px;height:40px"></i>
          <h3>No Results Found</h3>
          <p>Try a different search term or browse by practice area.</p>
          <a href="/" class="btn btn-secondary">Browse Practice Areas</a>
        </div>
      `;
    }
    lucide.createIcons();
  } catch (e) {
    document.getElementById('search-results').innerHTML = '<p>Error loading results.</p>';
  }
}

// ── Listing Detail ──
async function renderListing({ params }) {
  const app = document.getElementById('app');
  app.innerHTML = '<div class="spinner"></div>';

  try {
    const listing = await api(`/api/listing/${params.slug}`);

    app.innerHTML = `
      <div class="listing-detail">
        <div class="container">
          <a href="javascript:history.back()" style="font-size:13px;color:var(--text-muted);display:inline-flex;align-items:center;gap:4px;margin-bottom:24px">
            <i data-lucide="arrow-left" style="width:14px;height:14px"></i> Back
          </a>
          <div class="listing-detail-header">
            ${photoHTML(listing.photo, listing.name, 'listing-detail-photo')}
            <div class="listing-detail-info">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <h1>${escapeHtml(listing.name)}</h1>
                ${listing.tier !== 'free' ? tierBadge(listing.tier) : ''}
              </div>
              <div class="firm">${escapeHtml(listing.firm_name) || 'Independent Practice'}</div>
              ${listing.categories && listing.categories.length > 0 ? `
                <div class="listing-detail-categories">
                  ${listing.categories.map(c => `<a href="/category/${c.slug}">${escapeHtml(c.name)}</a>`).join('')}
                </div>
              ` : ''}
              <div class="listing-detail-contact">
                ${listing.phone ? `<span><i data-lucide="phone" style="width:15px;height:15px"></i> ${escapeHtml(listing.phone)}</span>` : ''}
                ${listing.email ? `<span><i data-lucide="mail" style="width:15px;height:15px"></i> <a href="mailto:${escapeHtml(listing.email)}">${escapeHtml(listing.email)}</a></span>` : ''}
                ${listing.city ? `<span><i data-lucide="map-pin" style="width:15px;height:15px"></i> ${escapeHtml(listing.city)}, ${escapeHtml(listing.state || 'CA')}</span>` : ''}
              </div>
            </div>
          </div>

          <div class="listing-detail-body">
            <div class="listing-detail-bio">
              <h2>About</h2>
              <p>${escapeHtml(listing.bio) || 'No biography provided.'}</p>
            </div>
            <div class="listing-detail-sidebar">
              <div class="sidebar-card">
                <h3>Contact Information</h3>
                <ul class="sidebar-contact-list">
                  ${listing.phone ? `<li><i data-lucide="phone" style="width:16px;height:16px"></i> ${escapeHtml(listing.phone)}</li>` : ''}
                  ${listing.email ? `<li><i data-lucide="mail" style="width:16px;height:16px"></i> <a href="mailto:${escapeHtml(listing.email)}">${escapeHtml(listing.email)}</a></li>` : ''}
                  ${listing.website ? `<li><i data-lucide="globe" style="width:16px;height:16px"></i> <a href="${escapeHtml(listing.website)}" target="_blank" data-external>${escapeHtml(listing.website)}</a></li>` : ''}
                  ${listing.address ? `<li><i data-lucide="map-pin" style="width:16px;height:16px"></i> ${escapeHtml(listing.address)}, ${escapeHtml(listing.city || 'San Diego')}, ${escapeHtml(listing.state || 'CA')} ${escapeHtml(listing.zip || '')}</li>` : ''}
                </ul>
              </div>
              <div class="ad-placeholder">
                <i data-lucide="megaphone" style="width:24px;height:24px;margin-bottom:8px"></i><br>
                Ad Space Available
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    lucide.createIcons();
  } catch (e) {
    app.innerHTML = `<div class="container" style="padding:60px 0;text-align:center"><h2>Attorney not found</h2><a href="/" class="btn btn-secondary" style="margin-top:16px">Go Home</a></div>`;
  }
}

// ── Dashboard ──
async function renderDashboard() {
  if (!currentUser) { showModal('login'); window._authCallback = () => router.navigate('/dashboard'); return; }

  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="container dashboard">
      <div class="dashboard-header">
        <div>
          <h1>My Listings</h1>
          <p style="font-size:14px;color:var(--text-secondary)">Manage your attorney directory listings</p>
        </div>
        <a href="/dashboard/new" class="btn btn-primary"><i data-lucide="plus" style="width:16px;height:16px"></i> Add New Listing</a>
      </div>
      <div id="dashboard-listings"><div class="spinner"></div></div>
    </div>
  `;
  lucide.createIcons();

  try {
    const listings = await api('/api/my-listings');
    const container = document.getElementById('dashboard-listings');

    if (listings.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i data-lucide="file-plus" style="width:40px;height:40px"></i>
          <h3>No Listings Yet</h3>
          <p>Create your first listing to appear in the directory and start connecting with potential clients.</p>
          <a href="/dashboard/new" class="btn btn-primary">Create Your First Listing</a>
        </div>
      `;
    } else {
      container.innerHTML = `<div class="dashboard-listings">${listings.map(l => `
        <div class="dashboard-listing">
          ${photoHTML(l.photo, l.name, 'dashboard-listing-photo')}
          <div class="dashboard-listing-info">
            <h3>${escapeHtml(l.name)}</h3>
            <p>${escapeHtml(l.firm_name || '')} ${l.category_names ? '· ' + escapeHtml(l.category_names) : ''}</p>
          </div>
          <div class="dashboard-listing-badges">
            ${statusBadge(l.status)}
            ${tierBadge(l.tier)}
          </div>
          <div class="dashboard-listing-actions">
            ${l.tier === 'free' ? `<button class="btn btn-gold btn-sm" onclick="event.stopPropagation(); router.navigate('/dashboard/edit/${l.id}')"><i data-lucide="arrow-up" style="width:14px;height:14px"></i> Upgrade</button>` : ''}
            <a href="/dashboard/edit/${l.id}" class="btn btn-secondary btn-sm"><i data-lucide="pencil" style="width:14px;height:14px"></i> Edit</a>
            <button class="btn btn-sm" style="color:var(--red)" onclick="event.stopPropagation(); deleteListing(${l.id})"><i data-lucide="trash-2" style="width:14px;height:14px"></i></button>
          </div>
        </div>
      `).join('')}</div>`;
    }
    lucide.createIcons();
  } catch (e) {
    document.getElementById('dashboard-listings').innerHTML = '<p>Error loading listings.</p>';
  }
}

async function deleteListing(id) {
  if (!confirm('Are you sure you want to delete this listing?')) return;
  try {
    await api(`/listings/${id}`, { method: 'DELETE' });
    showToast('Listing deleted', 'success');
    renderDashboard();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ── Listing Form (Add/Edit) ──
async function renderListingForm({ params }) {
  if (!currentUser) { showModal('login'); window._authCallback = () => router.navigate(location.pathname); return; }

  const isEdit = !!params?.id;
  const app = document.getElementById('app');
  let existing = null;
  let existingCats = [];

  if (isEdit) {
    try {
      // Fetch listing data for editing
      const listings = await api('/api/my-listings');
      existing = listings.find(l => l.id === parseInt(params.id));
      if (!existing) throw new Error('Not found');
      // Get category IDs
      if (existing.category_names) {
        const allCats = categoriesCache || await api('/api/categories');
        existingCats = allCats.filter(c => existing.category_names.includes(c.name)).map(c => c.id);
      }
    } catch (e) {
      app.innerHTML = `<div class="container" style="padding:60px 0;text-align:center"><h2>Listing not found</h2></div>`;
      return;
    }
  }

  const cats = categoriesCache || await api('/api/categories');

  app.innerHTML = `
    <div class="container dashboard">
      <div class="dashboard-header">
        <div>
          <a href="/dashboard" style="font-size:13px;color:var(--text-muted);display:inline-flex;align-items:center;gap:4px;margin-bottom:8px">
            <i data-lucide="arrow-left" style="width:14px;height:14px"></i> Back to Dashboard
          </a>
          <h1>${isEdit ? 'Edit Listing' : 'Add New Listing'}</h1>
        </div>
      </div>

      <form id="listing-form" style="max-width:720px">
        <!-- Tier Selection -->
        <div class="form-group">
          <label class="form-label">Select Your Plan</label>
          <div class="tier-cards">
            <div class="tier-card ${(!existing || existing.tier === 'free') ? 'selected' : ''}" onclick="selectTier(this, 'free')">
              <h4>Free</h4>
              <div class="tier-price">$0</div>
              <div class="tier-period">Forever free</div>
              <ul class="tier-features">
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Basic listing</li>
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Name & contact info</li>
                <li class="disabled"><i data-lucide="x" style="width:14px;height:14px"></i> No photo</li>
                <li class="disabled"><i data-lucide="x" style="width:14px;height:14px"></i> No priority placement</li>
              </ul>
            </div>
            <div class="tier-card ${existing?.tier === 'standard' ? 'selected' : ''}" onclick="selectTier(this, 'standard')">
              <h4>Standard</h4>
              <div class="tier-price">$29<span>/mo</span></div>
              <div class="tier-period">Best for growing practices</div>
              <ul class="tier-features">
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Full profile & photo</li>
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Website link</li>
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Priority in category</li>
                <li class="disabled"><i data-lucide="x" style="width:14px;height:14px"></i> No homepage feature</li>
              </ul>
            </div>
            <div class="tier-card tier-featured ${existing?.tier === 'featured' ? 'selected' : ''}" onclick="selectTier(this, 'featured')">
              <div class="tier-card-popular">Most Popular</div>
              <h4>Featured</h4>
              <div class="tier-price">$79<span>/mo</span></div>
              <div class="tier-period">Maximum visibility</div>
              <ul class="tier-features">
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Everything in Standard</li>
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Homepage spotlight</li>
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Featured badge</li>
                <li><i data-lucide="check" style="width:14px;height:14px"></i> Top of search results</li>
              </ul>
            </div>
          </div>
          <input type="hidden" name="tier" id="tier-input" value="${existing?.tier || 'free'}">
        </div>

        <!-- Basic Info -->
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Attorney Name *</label>
            <input type="text" class="form-input" name="name" required value="${escapeHtml(existing?.name || '')}">
          </div>
          <div class="form-group">
            <label class="form-label">Firm Name</label>
            <input type="text" class="form-input" name="firm_name" value="${escapeHtml(existing?.firm_name || '')}">
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Email</label>
            <input type="email" class="form-input" name="email" value="${escapeHtml(existing?.email || '')}">
          </div>
          <div class="form-group">
            <label class="form-label">Phone</label>
            <input type="tel" class="form-input" name="phone" value="${escapeHtml(existing?.phone || '')}">
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Website</label>
          <input type="url" class="form-input" name="website" placeholder="https://" value="${escapeHtml(existing?.website || '')}">
        </div>

        <div class="form-group">
          <label class="form-label">Address</label>
          <input type="text" class="form-input" name="address" value="${escapeHtml(existing?.address || '')}">
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label">City</label>
            <input type="text" class="form-input" name="city" value="${escapeHtml(existing?.city || 'San Diego')}">
          </div>
          <div class="form-group">
            <label class="form-label">ZIP Code</label>
            <input type="text" class="form-input" name="zip" value="${escapeHtml(existing?.zip || '')}">
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Biography</label>
          <textarea class="form-input" name="bio" rows="5" placeholder="Tell potential clients about your experience, specializations, and approach...">${escapeHtml(existing?.bio || '')}</textarea>
        </div>

        <!-- Photo Upload -->
        <div class="form-group">
          <label class="form-label">Professional Photo</label>
          <label class="file-upload" id="file-upload-area">
            <input type="file" name="photo" accept="image/*" style="display:none" onchange="handleFilePreview(this)">
            <div id="file-preview">
              ${existing?.photo ? `<img src="${existing.photo}" style="width:80px;height:80px;object-fit:cover;border-radius:8px;margin:0 auto 8px">` : '<i data-lucide="upload" style="width:32px;height:32px"></i>'}
            </div>
            <p>Click to upload a photo</p>
            <span>JPG, PNG, or WebP · Max 5MB</span>
          </label>
        </div>

        <!-- Practice Areas -->
        <div class="form-group">
          <label class="form-label">Practice Areas</label>
          <div class="checkbox-grid">
            ${cats.map(c => `
              <label class="checkbox-item">
                <input type="checkbox" name="categories" value="${c.id}" ${existingCats.includes(c.id) ? 'checked' : ''}>
                ${escapeHtml(c.name)}
              </label>
            `).join('')}
          </div>
        </div>

        <div class="form-error" id="form-error"></div>

        <div style="display:flex;gap:12px;margin-top:24px">
          <button type="submit" class="btn btn-primary btn-lg">
            <i data-lucide="check" style="width:18px;height:18px"></i>
            ${isEdit ? 'Save Changes' : 'Submit Listing'}
          </button>
          <a href="/dashboard" class="btn btn-secondary btn-lg">Cancel</a>
        </div>
      </form>
    </div>
  `;

  lucide.createIcons();

  // Form submit handler
  document.getElementById('listing-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);

    // Gather checked categories
    const checkedCats = form.querySelectorAll('input[name="categories"]:checked');
    // Remove existing and re-add
    formData.delete('categories');
    checkedCats.forEach(cb => formData.append('categories', cb.value));

    try {
      const url = isEdit ? `/listings/${params.id}` : '/listings';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, { method, body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      showToast(isEdit ? 'Listing updated!' : 'Listing submitted for review!', 'success');
      router.navigate('/dashboard');
    } catch (err) {
      document.getElementById('form-error').textContent = err.message;
      document.getElementById('form-error').classList.add('show');
    }
  });
}

function selectTier(el, tier) {
  document.querySelectorAll('.tier-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  document.getElementById('tier-input').value = tier;
}

function handleFilePreview(input) {
  if (input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = (e) => {
      document.getElementById('file-preview').innerHTML = `
        <img src="${e.target.result}" style="width:80px;height:80px;object-fit:cover;border-radius:8px;margin:0 auto 8px">
      `;
    };
    reader.readAsDataURL(input.files[0]);
  }
}

// ── Admin Panel ──
async function renderAdmin() {
  if (!currentUser || currentUser.role !== 'admin') {
    app.innerHTML = `<div class="container" style="padding:60px 0;text-align:center"><h2>Access Denied</h2><p>Admin privileges required.</p></div>`;
    return;
  }

  const app2 = document.getElementById('app');
  app2.innerHTML = '<div class="spinner"></div>';

  try {
    const [stats, listings, users] = await Promise.all([
      api('/admin/stats'),
      api('/admin/listings'),
      api('/admin/users')
    ]);

    const pending = listings.filter(l => l.status === 'pending');

    app2.innerHTML = `
      <div class="container dashboard">
        <div class="dashboard-header">
          <h1>Admin Panel</h1>
        </div>

        <div class="admin-stats">
          <div class="stat-card">
            <div class="stat-card-label">Total Listings</div>
            <div class="stat-card-value">${stats.totalListings}</div>
          </div>
          <div class="stat-card">
            <div class="stat-card-label">Pending Review</div>
            <div class="stat-card-value">${stats.pendingListings}</div>
          </div>
          <div class="stat-card">
            <div class="stat-card-label">Total Users</div>
            <div class="stat-card-value">${stats.totalUsers}</div>
          </div>
          <div class="stat-card">
            <div class="stat-card-label">Featured</div>
            <div class="stat-card-value">${stats.featuredListings}</div>
          </div>
          <div class="stat-card">
            <div class="stat-card-label">Standard</div>
            <div class="stat-card-value">${stats.standardListings}</div>
          </div>
        </div>

        ${pending.length > 0 ? `
        <div class="admin-section">
          <h2>Pending Listings (${pending.length})</h2>
          <div class="admin-table">
            <table>
              <thead><tr><th>Attorney</th><th>Firm</th><th>Submitted By</th><th>Tier</th><th>Actions</th></tr></thead>
              <tbody>
                ${pending.map(l => `
                  <tr>
                    <td><strong>${escapeHtml(l.name)}</strong></td>
                    <td>${escapeHtml(l.firm_name || '—')}</td>
                    <td>${escapeHtml(l.user_name)} <small style="color:var(--text-muted)">(${escapeHtml(l.user_email)})</small></td>
                    <td>${tierBadge(l.tier)}</td>
                    <td>
                      <div class="admin-actions">
                        <button class="btn btn-success btn-sm" onclick="adminUpdateStatus(${l.id}, 'approved')">Approve</button>
                        <button class="btn btn-danger btn-sm" onclick="adminUpdateStatus(${l.id}, 'rejected')">Reject</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
        ` : ''}

        <div class="admin-section">
          <h2>All Listings (${listings.length})</h2>
          <div class="admin-table">
            <table>
              <thead><tr><th>Attorney</th><th>Categories</th><th>Status</th><th>Tier</th><th>Actions</th></tr></thead>
              <tbody>
                ${listings.map(l => `
                  <tr>
                    <td><strong>${escapeHtml(l.name)}</strong><br><small style="color:var(--text-muted)">${escapeHtml(l.firm_name || '')}</small></td>
                    <td><small>${escapeHtml(l.category_names || '—')}</small></td>
                    <td>${statusBadge(l.status)}</td>
                    <td>${tierBadge(l.tier)}</td>
                    <td>
                      <div class="admin-actions">
                        ${l.status !== 'approved' ? `<button class="btn btn-success btn-sm" onclick="adminUpdateStatus(${l.id}, 'approved')">Approve</button>` : ''}
                        ${l.status !== 'rejected' ? `<button class="btn btn-danger btn-sm" onclick="adminUpdateStatus(${l.id}, 'rejected')">Reject</button>` : ''}
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="admin-section">
          <h2>Users (${users.length})</h2>
          <div class="admin-table">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
              <tbody>
                ${users.map(u => `
                  <tr>
                    <td>${escapeHtml(u.name)}</td>
                    <td>${escapeHtml(u.email)}</td>
                    <td><span class="badge ${u.role === 'admin' ? 'badge-featured' : 'badge-free'}">${u.role}</span></td>
                    <td><small>${new Date(u.created_at).toLocaleDateString()}</small></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    lucide.createIcons();
  } catch (e) {
    app2.innerHTML = `<div class="container" style="padding:60px 0;text-align:center"><p>Error loading admin panel.</p></div>`;
  }
}

async function adminUpdateStatus(id, status) {
  try {
    await api(`/admin/listings/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
    showToast(`Listing ${status}`, 'success');
    renderAdmin();
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ── 404 ──
function renderNotFound() {
  document.getElementById('app').innerHTML = `
    <div class="container" style="padding:100px 0;text-align:center">
      <h1 style="font-family:var(--font-display);font-size:48px;color:var(--navy);margin-bottom:8px">404</h1>
      <p style="color:var(--text-secondary);margin-bottom:24px">Page not found</p>
      <a href="/" class="btn btn-primary">Go Home</a>
    </div>
  `;
}
