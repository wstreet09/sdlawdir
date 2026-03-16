const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'directory.db'));

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT DEFAULT 'user' CHECK(role IN ('user', 'admin')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    icon TEXT
  );

  CREATE TABLE IF NOT EXISTS listings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    firm_name TEXT,
    slug TEXT UNIQUE NOT NULL,
    email TEXT,
    phone TEXT,
    website TEXT,
    address TEXT,
    city TEXT DEFAULT 'San Diego',
    state TEXT DEFAULT 'CA',
    zip TEXT,
    bio TEXT,
    photo TEXT,
    tier TEXT DEFAULT 'free' CHECK(tier IN ('free', 'standard', 'featured')),
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
    featured_until DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS listing_categories (
    listing_id INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    PRIMARY KEY (listing_id, category_id),
    FOREIGN KEY (listing_id) REFERENCES listings(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS ads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    image_url TEXT,
    link_url TEXT,
    placement TEXT DEFAULT 'sidebar' CHECK(placement IN ('sidebar', 'banner', 'category')),
    active INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Seed categories if empty
const catCount = db.prepare('SELECT COUNT(*) as count FROM categories').get();
if (catCount.count === 0) {
  const insertCat = db.prepare('INSERT INTO categories (name, slug, description, icon) VALUES (?, ?, ?, ?)');
  const categories = [
    ['Personal Injury', 'personal-injury', 'Find experienced personal injury attorneys to help with accident claims, slip and fall cases, and more.', 'shield'],
    ['Business', 'business', 'Business attorneys for contracts, formation, disputes, and corporate legal matters.', 'briefcase'],
    ['Bankruptcy', 'bankruptcy', 'Get help with Chapter 7, Chapter 13, and other bankruptcy filings.', 'landmark'],
    ['Real Estate', 'real-estate', 'Real estate lawyers for transactions, disputes, and property law.', 'home'],
    ['Workers Compensation', 'workers-compensation', 'Attorneys specializing in workplace injury claims and benefits.', 'hard-hat'],
    ['Employment', 'employment', 'Employment lawyers for wrongful termination, discrimination, and wage disputes.', 'users'],
    ['Employment Mediation', 'employment-mediation', 'Mediators for resolving workplace disputes outside of court.', 'handshake'],
    ['Insurance', 'insurance', 'Insurance attorneys for denied claims, bad faith, and coverage disputes.', 'file-shield'],
    ['Taxation', 'taxation', 'Tax attorneys for IRS disputes, tax planning, and compliance.', 'calculator'],
    ['Family / Divorce', 'family-divorce', 'Family law attorneys for divorce, custody, support, and adoption.', 'heart'],
    ['Medical Malpractice', 'medical-malpractice', 'Attorneys for medical negligence, misdiagnosis, and surgical errors.', 'stethoscope'],
    ['Civil Rights', 'civil-rights', 'Civil rights lawyers fighting for equality and justice.', 'scale'],
    ['Criminal / DUI', 'criminal-dui', 'Criminal defense attorneys for DUI, felony, and misdemeanor charges.', 'gavel'],
    ['Immigration', 'immigration', 'Immigration attorneys for visas, green cards, and citizenship.', 'globe'],
    ['Social Security', 'social-security', 'Attorneys for Social Security disability claims and appeals.', 'id-card'],
  ];
  const insertMany = db.transaction((cats) => {
    for (const cat of cats) {
      insertCat.run(...cat);
    }
  });
  insertMany(categories);
}

module.exports = db;
