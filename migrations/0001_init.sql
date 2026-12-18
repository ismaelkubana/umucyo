PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'seller', 'super_admin')),
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended')) DEFAULT 'active',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS service_offers (
  id TEXT PRIMARY KEY,
  seller_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  price_label TEXT NOT NULL DEFAULT 'Request a quote',
  location TEXT NOT NULL DEFAULT 'Kigali, Rwanda',
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended')) DEFAULT 'active',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS service_offers_seller_idx ON service_offers(seller_id);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  offer_id TEXT NOT NULL REFERENCES service_offers(id) ON DELETE RESTRICT,
  seller_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  location TEXT NOT NULL,
  preferred_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('requested', 'accepted', 'declined', 'in_progress', 'completed', 'cancelled')) DEFAULT 'requested',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS bookings_customer_idx ON bookings(customer_id, created_at);
CREATE INDEX IF NOT EXISTS bookings_seller_idx ON bookings(seller_id, created_at);

CREATE TABLE IF NOT EXISTS login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip_hash TEXT NOT NULL,
  attempted_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_attempts_ip_idx ON login_attempts(ip_hash, attempted_at);

INSERT OR IGNORE INTO service_offers
  (id, seller_id, title, category, description, price_label, location, status, created_at, updated_at)
VALUES
  ('car-wash', NULL, 'Car Wash & Detailing', 'Auto Care', 'Careful exterior washing, interior refreshes and detailing for everyday and company vehicles.', 'Request a quote', 'Kigali, Rwanda', 'active', 0, 0),
  ('laundry', NULL, 'Laundry & Dry Cleaning', 'Fabric Care', 'Washing, drying, folding and careful handling for everyday and delicate garments.', 'Request a quote', 'Kigali, Rwanda', 'active', 0, 0),
  ('house-cleaning', NULL, 'House Cleaning', 'Home Care', 'Regular upkeep, deep cleaning and move-in or move-out refreshes.', 'Request a quote', 'Kigali, Rwanda', 'active', 0, 0),
  ('restaurant-cleaning', NULL, 'Restaurant Cleaning', 'Business Hygiene', 'Hygiene-focused cleaning for restaurant dining rooms and service areas.', 'Request a quote', 'Kigali, Rwanda', 'active', 0, 0),
  ('tourism-transport', NULL, 'Tourism & Transport', 'Travel Support', 'Airport transfers, city rides and day trips across Rwanda.', 'Request a quote', 'Kigali, Rwanda', 'active', 0, 0),
  ('hair-salon', NULL, 'Hair Salon & Styling', 'Beauty Care', 'Hair washing, styling, braiding and event looks in a clean, comfortable setting.', 'Request a quote', 'Kigali, Rwanda', 'active', 0, 0);
