const express = require('express');
const bcrypt = require('bcryptjs');
const { db, prepare, initDb } = require('../database-vercel');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

let dbReady = false;
app.use(async (req, res, next) => {
  if (!dbReady) {
    await initDb();
    dbReady = true;
  }
  next();
});

// --- AUTH ROUTES ---
app.post('/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password || !name) return res.status(400).json({ error: 'All fields are required' });
    const existing = await prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(400).json({ error: 'Email already registered' });
    const hash = bcrypt.hashSync(password, 10);
    const result = await prepare('INSERT INTO users (email, password, name) VALUES (?, ?, ?)').run(email, hash, name);
    res.json({ success: true, user: { id: result.lastInsertRowid, email, name, role: 'user' } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const user = await prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    res.json({ success: true, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/auth/me', (req, res) => {
  res.json({ user: null });
});

// --- API ROUTES ---
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await prepare('SELECT * FROM categories ORDER BY name').all();
    const result = [];
    for (const cat of categories) {
      const count = await prepare("SELECT COUNT(*) as count FROM listing_categories lc JOIN listings l ON l.id = lc.listing_id WHERE lc.category_id = ? AND l.status = 'approved'").get(cat.id);
      result.push({ ...cat, listing_count: Number(count.count) });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/categories/:slug', async (req, res) => {
  try {
    const category = await prepare('SELECT * FROM categories WHERE slug = ?').get(req.params.slug);
    if (!category) return res.status(404).json({ error: 'Category not found' });
    const listings = await prepare("SELECT l.* FROM listings l JOIN listing_categories lc ON lc.listing_id = l.id WHERE lc.category_id = ? AND l.status = 'approved' ORDER BY CASE l.tier WHEN 'featured' THEN 0 WHEN 'standard' THEN 1 ELSE 2 END, l.created_at DESC").all(category.id);
    res.json({ category, listings });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json([]);
    const term = `%${q}%`;
    const listings = await prepare("SELECT DISTINCT l.* FROM listings l LEFT JOIN listing_categories lc ON lc.listing_id = l.id LEFT JOIN categories c ON c.id = lc.category_id WHERE l.status = 'approved' AND (l.name LIKE ? OR l.firm_name LIKE ? OR l.bio LIKE ? OR c.name LIKE ?) ORDER BY CASE l.tier WHEN 'featured' THEN 0 WHEN 'standard' THEN 1 ELSE 2 END, l.name ASC").all(term, term, term, term);
    res.json(listings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/listing/:slug', async (req, res) => {
  try {
    const listing = await prepare("SELECT l.* FROM listings l WHERE l.slug = ? AND l.status = 'approved'").get(req.params.slug);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    const categories = await prepare("SELECT c.* FROM categories c JOIN listing_categories lc ON lc.category_id = c.id WHERE lc.listing_id = ?").all(listing.id);
    res.json({ ...listing, categories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/featured', async (req, res) => {
  try {
    const listings = await prepare("SELECT * FROM listings WHERE status = 'approved' AND tier = 'featured' ORDER BY RANDOM() LIMIT 3").all();
    res.json(listings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ads/:placement', async (req, res) => {
  try {
    const ads = await prepare('SELECT * FROM ads WHERE placement = ? AND active = 1').all(req.params.placement);
    res.json(ads);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- LISTINGS ROUTES ---
app.post('/listings', async (req, res) => {
  try {
    const { name, firm_name, email, phone, website, address, city, zip, bio, categories, tier, user_id } = req.body;
    if (!name) return res.status(400).json({ error: 'Attorney name is required' });
    let slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const existingSlug = await prepare('SELECT id FROM listings WHERE slug = ?').get(slug);
    if (existingSlug) slug = `${slug}-${Date.now()}`;
    const result = await prepare("INSERT INTO listings (user_id, name, firm_name, slug, email, phone, website, address, city, state, zip, bio, photo, tier, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CA', ?, ?, ?, ?, 'pending')").run(user_id || 1, name, firm_name || null, slug, email || null, phone || null, website || null, address || null, city || 'San Diego', zip || null, bio || null, null, tier || 'free');
    res.json({ success: true, id: result.lastInsertRowid, slug });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN ROUTES ---
app.get('/admin/listings', async (req, res) => {
  try {
    const { status } = req.query;
    let sql = "SELECT l.*, u.name as user_name, u.email as user_email FROM listings l JOIN users u ON u.id = l.user_id";
    const params = [];
    if (status) { sql += ' WHERE l.status = ?'; params.push(status); }
    sql += ' ORDER BY l.created_at DESC';
    const listings = await prepare(sql).all(...params);
    res.json(listings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/admin/listings/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
    await prepare('UPDATE listings SET status = ? WHERE id = ?').run(status, req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/admin/stats', async (req, res) => {
  try {
    const totalListings = await prepare('SELECT COUNT(*) as count FROM listings').get();
    const pendingListings = await prepare("SELECT COUNT(*) as count FROM listings WHERE status = 'pending'").get();
    const totalUsers = await prepare('SELECT COUNT(*) as count FROM users').get();
    const featuredListings = await prepare("SELECT COUNT(*) as count FROM listings WHERE tier = 'featured'").get();
    const standardListings = await prepare("SELECT COUNT(*) as count FROM listings WHERE tier = 'standard'").get();
    res.json({
      totalListings: Number(totalListings.count),
      pendingListings: Number(pendingListings.count),
      totalUsers: Number(totalUsers.count),
      featuredListings: Number(featuredListings.count),
      standardListings: Number(standardListings.count)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = app;
