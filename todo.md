# San Diego Lawyer Directory - Build Plan

## Tasks
- [x] Set up Node.js/Express project with SQLite database
- [x] Build database schema (users, listings, categories, ads)
- [x] Build API routes (auth, listings CRUD, search, admin)
- [x] Build homepage (hero, search, practice area cards, featured attorneys)
- [x] Build listing detail page
- [x] Build category/search results page
- [x] Build user registration and login modals
- [x] Build listing submission form (add/edit with photo upload)
- [x] Build user dashboard for managing listings
- [x] Build premium listing tiers and ad placement zones
- [x] Build admin panel for managing listings and ads
- [x] Seed sample data and start local server

## Review

### What was built
A full-stack lawyer directory website similar to sandiegolawyer.directory with:

**Tech Stack:** Node.js + Express + SQLite + Vanilla HTML/CSS/JS (SPA)

**Frontend pages:**
- Homepage with hero search, 15 practice area cards, featured attorney spotlight
- Category pages with attorney listings + sidebar ads
- Search results page
- Attorney detail page with full bio, contact info, sidebar
- Login/Register modals
- User dashboard (manage listings, see status, upgrade tier)
- Add/Edit listing form with tier selection and photo upload
- Admin panel (stats, approve/reject listings, manage users)

**Backend:**
- User auth (register/login/logout with bcrypt + sessions)
- Full CRUD for listings with photo upload (multer)
- Category browsing + search
- Premium tier system (Free / Standard $29/mo / Featured $79/mo)
- Admin routes for approving listings, managing ads, viewing stats
- SQLite database with users, listings, categories, listing_categories, ads tables

**Monetization features:**
- 3-tier pricing (Free, Standard $29/mo, Featured $79/mo)
- Featured badge + homepage spotlight for premium listings
- Priority sorting (featured > standard > free)
- Ad placement zones (sidebar, banner, category pages)
- Admin ad management CRUD

**Sample data:** 8 attorneys across various practice areas, admin + demo user accounts

### Login credentials
- Admin: admin@sdattorneys.com / admin123
- Demo user: demo@example.com / user123

### Running locally
```
node server.js
# → http://localhost:3002
```
