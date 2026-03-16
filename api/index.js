const express = require('express');
const bcrypt = require('bcryptjs');
const { sql, initDb } = require('../database-vercel');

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
    const existing = await sql`SELECT id FROM users WHERE email = ${email}`;
    if (existing.length > 0) return res.status(400).json({ error: 'Email already registered' });
    const hash = bcrypt.hashSync(password, 10);
    const result = await sql`INSERT INTO users (email, password, name) VALUES (${email}, ${hash}, ${name}) RETURNING id`;
    res.json({ success: true, user: { id: result[0].id, email, name, role: 'user' } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const users = await sql`SELECT * FROM users WHERE email = ${email}`;
    const user = users[0];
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
    const categories = await sql`SELECT * FROM categories ORDER BY name`;
    const result = [];
    for (const cat of categories) {
      const countResult = await sql`SELECT COUNT(*) as count FROM listing_categories lc JOIN listings l ON l.id = lc.listing_id WHERE lc.category_id = ${cat.id} AND l.status = 'approved'`;
      result.push({ ...cat, listing_count: Number(countResult[0].count) });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/categories/:slug', async (req, res) => {
  try {
    const cats = await sql`SELECT * FROM categories WHERE slug = ${req.params.slug}`;
    const category = cats[0];
    if (!category) return res.status(404).json({ error: 'Category not found' });
    const listings = await sql`SELECT l.* FROM listings l JOIN listing_categories lc ON lc.listing_id = l.id WHERE lc.category_id = ${category.id} AND l.status = 'approved' ORDER BY CASE l.tier WHEN 'featured' THEN 0 WHEN 'standard' THEN 1 ELSE 2 END, l.created_at DESC`;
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
    const listings = await sql`SELECT DISTINCT l.* FROM listings l LEFT JOIN listing_categories lc ON lc.listing_id = l.id LEFT JOIN categories c ON c.id = lc.category_id WHERE l.status = 'approved' AND (l.name ILIKE ${term} OR l.firm_name ILIKE ${term} OR l.bio ILIKE ${term} OR c.name ILIKE ${term}) ORDER BY CASE l.tier WHEN 'featured' THEN 0 WHEN 'standard' THEN 1 ELSE 2 END, l.name ASC`;
    res.json(listings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/listing/:slug', async (req, res) => {
  try {
    const rows = await sql`SELECT l.* FROM listings l WHERE l.slug = ${req.params.slug} AND l.status = 'approved'`;
    const listing = rows[0];
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    const categories = await sql`SELECT c.* FROM categories c JOIN listing_categories lc ON lc.category_id = c.id WHERE lc.listing_id = ${listing.id}`;
    res.json({ ...listing, categories });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/featured', async (req, res) => {
  try {
    const listings = await sql`SELECT * FROM listings WHERE status = 'approved' AND tier = 'featured' ORDER BY RANDOM() LIMIT 3`;
    res.json(listings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ads/:placement', async (req, res) => {
  try {
    const ads = await sql`SELECT * FROM ads WHERE placement = ${req.params.placement} AND active = true`;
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
    const existingSlug = await sql`SELECT id FROM listings WHERE slug = ${slug}`;
    if (existingSlug.length > 0) slug = `${slug}-${Date.now()}`;
    const result = await sql`INSERT INTO listings (user_id, name, firm_name, slug, email, phone, website, address, city, state, zip, bio, photo, tier, status) VALUES (${user_id || 1}, ${name}, ${firm_name || null}, ${slug}, ${email || null}, ${phone || null}, ${website || null}, ${address || null}, ${city || 'San Diego'}, 'CA', ${zip || null}, ${bio || null}, ${null}, ${tier || 'free'}, 'pending') RETURNING id`;
    res.json({ success: true, id: result[0].id, slug });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN ROUTES ---
app.get('/admin/listings', async (req, res) => {
  try {
    const { status } = req.query;
    let listings;
    if (status) {
      listings = await sql`SELECT l.*, u.name as user_name, u.email as user_email FROM listings l JOIN users u ON u.id = l.user_id WHERE l.status = ${status} ORDER BY l.created_at DESC`;
    } else {
      listings = await sql`SELECT l.*, u.name as user_name, u.email as user_email FROM listings l JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC`;
    }
    res.json(listings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/admin/listings/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
    const id = parseInt(req.params.id);
    await sql`UPDATE listings SET status = ${status} WHERE id = ${id}`;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/admin/stats', async (req, res) => {
  try {
    const totalListings = await sql`SELECT COUNT(*) as count FROM listings`;
    const pendingListings = await sql`SELECT COUNT(*) as count FROM listings WHERE status = 'pending'`;
    const totalUsers = await sql`SELECT COUNT(*) as count FROM users`;
    const featuredListings = await sql`SELECT COUNT(*) as count FROM listings WHERE tier = 'featured'`;
    const standardListings = await sql`SELECT COUNT(*) as count FROM listings WHERE tier = 'standard'`;
    res.json({
      totalListings: Number(totalListings[0].count),
      pendingListings: Number(pendingListings[0].count),
      totalUsers: Number(totalUsers[0].count),
      featuredListings: Number(featuredListings[0].count),
      standardListings: Number(standardListings[0].count)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = app;
