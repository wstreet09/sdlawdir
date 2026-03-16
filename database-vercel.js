const { neon } = require('@neondatabase/serverless');

const sql = neon(process.env.DATABASE_URL);

// Helper that mimics the prepare().all/get/run pattern
function prepare(query) {
  return {
    async all(...params) {
      const result = await sql(query, params);
      return result;
    },
    async get(...params) {
      const result = await sql(query, params);
      return result[0] || null;
    },
    async run(...params) {
      const result = await sql(query, params);
      return { lastInsertRowid: result[0]?.id || null, changes: result.length };
    }
  };
}

async function initDb() {
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      icon TEXT
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS listings (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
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
      featured_until TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS listing_categories (
      listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      PRIMARY KEY (listing_id, category_id)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS ads (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      image_url TEXT,
      link_url TEXT,
      placement TEXT DEFAULT 'sidebar',
      active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;

  // Seed categories if empty
  const catCount = await sql`SELECT COUNT(*) as count FROM categories`;
  if (Number(catCount[0].count) === 0) {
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
      await sql`INSERT INTO categories (name, slug, description, icon) VALUES (${name}, ${slug}, ${description}, ${icon})`;
    }
  }
}

module.exports = { sql, prepare, initDb };
