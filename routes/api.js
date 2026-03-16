const express = require('express');
const db = require('../database');
const router = express.Router();

// Get all categories
router.get('/categories', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY name').all();
  // Add listing count per category
  const countStmt = db.prepare(`
    SELECT COUNT(*) as count FROM listing_categories lc
    JOIN listings l ON l.id = lc.listing_id
    WHERE lc.category_id = ? AND l.status = 'approved'
  `);
  const result = categories.map(cat => ({
    ...cat,
    listing_count: countStmt.get(cat.id).count
  }));
  res.json(result);
});

// Get listings by category
router.get('/categories/:slug', (req, res) => {
  const category = db.prepare('SELECT * FROM categories WHERE slug = ?').get(req.params.slug);
  if (!category) return res.status(404).json({ error: 'Category not found' });

  const listings = db.prepare(`
    SELECT l.* FROM listings l
    JOIN listing_categories lc ON lc.listing_id = l.id
    WHERE lc.category_id = ? AND l.status = 'approved'
    ORDER BY
      CASE l.tier WHEN 'featured' THEN 0 WHEN 'standard' THEN 1 ELSE 2 END,
      l.created_at DESC
  `).all(category.id);

  res.json({ category, listings });
});

// Search listings
router.get('/search', (req, res) => {
  const { q } = req.query;
  if (!q) return res.json([]);
  const term = `%${q}%`;
  const listings = db.prepare(`
    SELECT DISTINCT l.* FROM listings l
    LEFT JOIN listing_categories lc ON lc.listing_id = l.id
    LEFT JOIN categories c ON c.id = lc.category_id
    WHERE l.status = 'approved' AND (
      l.name LIKE ? OR l.firm_name LIKE ? OR l.bio LIKE ? OR c.name LIKE ?
    )
    ORDER BY
      CASE l.tier WHEN 'featured' THEN 0 WHEN 'standard' THEN 1 ELSE 2 END,
      l.name ASC
  `).all(term, term, term, term);
  res.json(listings);
});

// Get single listing by slug
router.get('/listing/:slug', (req, res) => {
  const listing = db.prepare("SELECT l.* FROM listings l WHERE l.slug = ? AND l.status = 'approved'").get(req.params.slug);
  if (!listing) return res.status(404).json({ error: 'Listing not found' });

  const categories = db.prepare(`
    SELECT c.* FROM categories c
    JOIN listing_categories lc ON lc.category_id = c.id
    WHERE lc.listing_id = ?
  `).all(listing.id);

  res.json({ ...listing, categories });
});

// Get featured listings (for homepage)
router.get('/featured', (req, res) => {
  const listings = db.prepare(`
    SELECT * FROM listings
    WHERE status = 'approved' AND tier = 'featured'
    ORDER BY RANDOM() LIMIT 3
  `).all();
  res.json(listings);
});

// Get user's own listings
router.get('/my-listings', (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Login required' });
  const listings = db.prepare(`
    SELECT l.*, GROUP_CONCAT(c.name) as category_names
    FROM listings l
    LEFT JOIN listing_categories lc ON lc.listing_id = l.id
    LEFT JOIN categories c ON c.id = lc.category_id
    WHERE l.user_id = ?
    GROUP BY l.id
    ORDER BY l.created_at DESC
  `).all(req.session.user.id);
  res.json(listings);
});

// Get ads by placement
router.get('/ads/:placement', (req, res) => {
  const ads = db.prepare('SELECT * FROM ads WHERE placement = ? AND active = 1').all(req.params.placement);
  res.json(ads);
});

module.exports = router;
