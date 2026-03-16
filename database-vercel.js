const { createClient } = require('@libsql/client');

const db = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:directory.db',
  authToken: process.env.TURSO_AUTH_TOKEN
});

// Helper to match better-sqlite3 API style
// Returns { all, get, run } methods that return promises
function prepare(sql) {
  return {
    async all(...params) {
      const result = await db.execute({ sql, args: params });
      return result.rows;
    },
    async get(...params) {
      const result = await db.execute({ sql, args: params });
      return result.rows[0] || null;
    },
    async run(...params) {
      const result = await db.execute({ sql, args: params });
      return { lastInsertRowid: Number(result.lastInsertRowid), changes: result.rowsAffected };
    }
  };
}

async function initDb() {
  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'user',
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
      tier TEXT DEFAULT 'free',
      status TEXT DEFAULT 'pending',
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
      placement TEXT DEFAULT 'sidebar',
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed categories if empty
  const catCount = await db.execute('SELECT COUNT(*) as count FROM categories');
  if (Number(catCount.rows[0].count) === 0) {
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
    for (const [name, slug, description, icon] of categories) {
      await db.execute({
        sql: 'INSERT INTO categories (name, slug, description, icon) VALUES (?, ?, ?, ?)',
        args: [name, slug, description, icon]
      });
    }
  }
}

module.exports = { db, prepare, initDb };
