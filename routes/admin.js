const express = require('express');
const db = require('../database');
const router = express.Router();

// Get all listings (admin)
router.get('/listings', (req, res) => {
  const { status } = req.query;
  let query = `
    SELECT l.*, u.name as user_name, u.email as user_email,
    GROUP_CONCAT(c.name) as category_names
    FROM listings l
    JOIN users u ON u.id = l.user_id
    LEFT JOIN listing_categories lc ON lc.listing_id = l.id
    LEFT JOIN categories c ON c.id = lc.category_id
  `;
  const params = [];
  if (status) {
    query += ' WHERE l.status = ?';
    params.push(status);
  }
  query += ' GROUP BY l.id ORDER BY l.created_at DESC';
  const listings = db.prepare(query).all(...params);
  res.json(listings);
});

// Approve/reject listing
router.put('/listings/:id/status', (req, res) => {
  const { status } = req.body;
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  db.prepare('UPDATE listings SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json({ success: true });
});

// Get all users
router.get('/users', (req, res) => {
  const users = db.prepare('SELECT id, email, name, role, created_at FROM users ORDER BY created_at DESC').all();
  res.json(users);
});

// Manage ads
router.get('/ads', (req, res) => {
  const ads = db.prepare('SELECT * FROM ads ORDER BY created_at DESC').all();
  res.json(ads);
});

router.post('/ads', (req, res) => {
  const { title, image_url, link_url, placement } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });
  const result = db.prepare('INSERT INTO ads (title, image_url, link_url, placement) VALUES (?, ?, ?, ?)').run(title, image_url || null, link_url || null, placement || 'sidebar');
  res.json({ success: true, id: result.lastInsertRowid });
});

router.put('/ads/:id', (req, res) => {
  const { title, image_url, link_url, placement, active } = req.body;
  db.prepare('UPDATE ads SET title=?, image_url=?, link_url=?, placement=?, active=? WHERE id=?').run(title, image_url, link_url, placement, active ? 1 : 0, req.params.id);
  res.json({ success: true });
});

router.delete('/ads/:id', (req, res) => {
  db.prepare('DELETE FROM ads WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Dashboard stats
router.get('/stats', (req, res) => {
  const totalListings = db.prepare('SELECT COUNT(*) as count FROM listings').get().count;
  const pendingListings = db.prepare("SELECT COUNT(*) as count FROM listings WHERE status = 'pending'").get().count;
  const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  const featuredListings = db.prepare("SELECT COUNT(*) as count FROM listings WHERE tier = 'featured'").get().count;
  const standardListings = db.prepare("SELECT COUNT(*) as count FROM listings WHERE tier = 'standard'").get().count;
  res.json({ totalListings, pendingListings, totalUsers, featuredListings, standardListings });
});

module.exports = router;
