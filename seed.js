const bcrypt = require('bcryptjs');
const db = require('./database');

// Create admin user
const adminPass = bcrypt.hashSync('admin123', 10);
const admin = db.prepare('INSERT OR IGNORE INTO users (email, password, name, role) VALUES (?, ?, ?, ?)').run('admin@sdattorneys.com', adminPass, 'Admin', 'admin');

// Create a sample user
const userPass = bcrypt.hashSync('user123', 10);
const user = db.prepare('INSERT OR IGNORE INTO users (email, password, name, role) VALUES (?, ?, ?, ?)').run('demo@example.com', userPass, 'Demo User', 'user');

// Get user IDs
const adminUser = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@sdattorneys.com');
const demoUser = db.prepare('SELECT id FROM users WHERE email = ?').get('demo@example.com');

// Sample listings
const listings = [
  {
    name: 'Sarah Mitchell', firm: 'Mitchell & Associates', slug: 'sarah-mitchell',
    email: 'sarah@mitchelllaw.com', phone: '(619) 555-0102', website: 'https://mitchelllaw.com',
    address: '501 W Broadway, Suite 800', city: 'San Diego', zip: '92101',
    bio: 'With over 20 years of experience in personal injury law, Sarah Mitchell has recovered millions for her clients. She is known for her aggressive representation and compassionate client care. Her practice focuses on auto accidents, slip and fall cases, and product liability claims throughout San Diego County.',
    tier: 'featured', status: 'approved', categories: [1, 11]
  },
  {
    name: 'James Rodriguez', firm: 'Rodriguez Law Group', slug: 'james-rodriguez',
    email: 'james@rodriguezlawgroup.com', phone: '(619) 555-0203', website: 'https://rodriguezlawgroup.com',
    address: '600 B Street, Suite 1400', city: 'San Diego', zip: '92101',
    bio: 'James Rodriguez is a seasoned business attorney who helps entrepreneurs and established companies navigate complex legal challenges. From entity formation to mergers and acquisitions, James brings strategic thinking and practical solutions to every engagement.',
    tier: 'featured', status: 'approved', categories: [2]
  },
  {
    name: 'Maria Chen', firm: 'Chen Family Law', slug: 'maria-chen',
    email: 'maria@chenfamilylaw.com', phone: '(858) 555-0304',
    address: '4370 La Jolla Village Dr', city: 'San Diego', zip: '92122',
    bio: 'Maria Chen specializes in family law matters including divorce, child custody, spousal support, and adoption. She takes a collaborative approach to family law, always prioritizing the best interests of children and working toward amicable resolutions whenever possible.',
    tier: 'featured', status: 'approved', categories: [10]
  },
  {
    name: 'David Park', firm: 'Park Immigration Services', slug: 'david-park',
    email: 'david@parkimmigration.com', phone: '(619) 555-0405',
    address: '2550 Fifth Ave, Suite 600', city: 'San Diego', zip: '92103',
    bio: 'David Park has helped hundreds of families achieve their American dream through skilled immigration legal services. He handles visa applications, green card petitions, citizenship matters, and deportation defense with dedication and expertise.',
    tier: 'standard', status: 'approved', categories: [14]
  },
  {
    name: 'Lisa Thompson', firm: 'Thompson Defense', slug: 'lisa-thompson',
    email: 'lisa@thompsondefense.com', phone: '(619) 555-0506',
    address: '110 West A Street, Suite 1300', city: 'San Diego', zip: '92101',
    bio: 'Lisa Thompson is a former prosecutor turned criminal defense attorney who brings insider knowledge to every case. She handles DUI charges, drug offenses, white collar crime, and federal cases with a track record of favorable outcomes.',
    tier: 'standard', status: 'approved', categories: [13]
  },
  {
    name: 'Robert Williams', firm: 'Williams Real Estate Law', slug: 'robert-williams',
    email: 'robert@williamsrelaw.com', phone: '(858) 555-0607',
    address: '12544 High Bluff Dr', city: 'San Diego', zip: '92130',
    bio: 'Robert Williams provides comprehensive real estate legal services to buyers, sellers, developers, and investors throughout San Diego. His practice covers residential and commercial transactions, land use disputes, and construction litigation.',
    tier: 'free', status: 'approved', categories: [4]
  },
  {
    name: 'Angela Martinez', firm: 'Martinez Employment Law', slug: 'angela-martinez',
    email: 'angela@martinezemployment.com', phone: '(619) 555-0708',
    address: '402 W Broadway, Suite 400', city: 'San Diego', zip: '92101',
    bio: 'Angela Martinez fights for employees\' rights in cases of wrongful termination, discrimination, sexual harassment, and wage theft. She has recovered substantial verdicts and settlements for workers across Southern California.',
    tier: 'standard', status: 'approved', categories: [6]
  },
  {
    name: 'Thomas Baker', firm: 'Baker Bankruptcy Solutions', slug: 'thomas-baker',
    email: 'thomas@bakerbankruptcy.com', phone: '(619) 555-0809',
    address: '750 B Street, Suite 3300', city: 'San Diego', zip: '92101',
    bio: 'Thomas Baker has guided over 2,000 individuals and businesses through bankruptcy proceedings. He specializes in Chapter 7 and Chapter 13 filings, helping clients get a fresh financial start while protecting their assets.',
    tier: 'free', status: 'approved', categories: [3]
  },
];

const insertListing = db.prepare(`
  INSERT OR IGNORE INTO listings (user_id, name, firm_name, slug, email, phone, website, address, city, state, zip, bio, tier, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CA', ?, ?, ?, ?)
`);

const insertListingCat = db.prepare('INSERT OR IGNORE INTO listing_categories (listing_id, category_id) VALUES (?, ?)');

const seedAll = db.transaction(() => {
  for (const l of listings) {
    const userId = l.tier === 'featured' ? adminUser.id : demoUser.id;
    const result = insertListing.run(userId, l.name, l.firm, l.slug, l.email, l.phone, l.website || null, l.address, l.city, l.zip, l.bio, l.tier, l.status);
    if (result.changes > 0) {
      for (const catId of l.categories) {
        insertListingCat.run(result.lastInsertRowid, catId);
      }
    }
  }
});

seedAll();

console.log('Database seeded successfully!');
console.log('Admin login: admin@sdattorneys.com / admin123');
console.log('Demo login:  demo@example.com / user123');
