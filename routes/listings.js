const express = require('express');
const multer = require('multer');
const path = require('path');
const db = require('../database');
const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Login required' });
  next();
}

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// Create listing
router.post('/', requireAuth, upload.single('photo'), (req, res) => {
  try {
    const { name, firm_name, email, phone, website, address, city, zip, bio, categories, tier } = req.body;
    if (!name) return res.status(400).json({ error: 'Attorney name is required' });

    let slug = slugify(name);
    const existingSlug = db.prepare('SELECT id FROM listings WHERE slug = ?').get(slug);
    if (existingSlug) slug = `${slug}-${Date.now()}`;

    const photo = req.file ? `/uploads/${req.file.filename}` : null;
    const listingTier = tier || 'free';

    const result = db.prepare(`
      INSERT INTO listings (user_id, name, firm_name, slug, email, phone, website, address, city, state, zip, bio, photo, tier, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CA', ?, ?, ?, ?, 'pending')
    `).run(req.session.user.id, name, firm_name || null, slug, email || null, phone || null, website || null, address || null, city || 'San Diego', zip || null, bio || null, photo, listingTier);

    // Link categories
    if (categories) {
      const catIds = Array.isArray(categories) ? categories : [categories];
      const insertCat = db.prepare('INSERT OR IGNORE INTO listing_categories (listing_id, category_id) VALUES (?, ?)');
      for (const catId of catIds) {
        insertCat.run(result.lastInsertRowid, parseInt(catId));
      }
    }

    res.json({ success: true, id: result.lastInsertRowid, slug });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update listing
router.put('/:id', requireAuth, upload.single('photo'), (req, res) => {
  try {
    const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(req.params.id);
    if (!listing) return res.status(404).json({ error: 'Listing not found' });
    if (listing.user_id !== req.session.user.id && req.session.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const { name, firm_name, email, phone, website, address, city, zip, bio, categories, tier } = req.body;
    const photo = req.file ? `/uploads/${req.file.filename}` : listing.photo;

    db.prepare(`
      UPDATE listings SET name=?, firm_name=?, email=?, phone=?, website=?, address=?, city=?, zip=?, bio=?, photo=?, tier=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(name || listing.name, firm_name || null, email || null, phone || null, website || null, address || null, city || 'San Diego', zip || null, bio || null, photo, tier || listing.tier, req.params.id);

    // Update categories
    if (categories) {
      db.prepare('DELETE FROM listing_categories WHERE listing_id = ?').run(req.params.id);
      const catIds = Array.isArray(categories) ? categories : [categories];
      const insertCat = db.prepare('INSERT OR IGNORE INTO listing_categories (listing_id, category_id) VALUES (?, ?)');
      for (const catId of catIds) {
        insertCat.run(req.params.id, parseInt(catId));
      }
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete listing
router.delete('/:id', requireAuth, (req, res) => {
  const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(req.params.id);
  if (!listing) return res.status(404).json({ error: 'Listing not found' });
  if (listing.user_id !== req.session.user.id && req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Not authorized' });
  }
  db.prepare('DELETE FROM listings WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
