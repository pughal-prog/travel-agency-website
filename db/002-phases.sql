-- Phases 2, 3 and later. Idempotent, runs after schema.sql.

-- Files (consent forms, permission letters). Kept in Postgres so any host works; 3 MB limit enforced in code.
CREATE TABLE IF NOT EXISTS files (
  id serial PRIMARY KEY, owner_id int REFERENCES users(id), trip_id int REFERENCES trips(id) ON DELETE CASCADE,
  name text NOT NULL, mime text NOT NULL, size int NOT NULL, data bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE trips ADD COLUMN IF NOT EXISTS coordinator_id int REFERENCES users(id);
ALTER TABLE trips ADD COLUMN IF NOT EXISTS share_token text UNIQUE;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS permission_file_id int REFERENCES files(id) ON DELETE SET NULL;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS last_lat double precision;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS last_lng double precision;
ALTER TABLE trips ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

ALTER TABLE students ADD COLUMN IF NOT EXISTS is_free boolean NOT NULL DEFAULT false;
ALTER TABLE students ADD COLUMN IF NOT EXISTS user_id int REFERENCES users(id);
ALTER TABLE students ADD COLUMN IF NOT EXISTS consent_file_id int REFERENCES files(id) ON DELETE SET NULL;
ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_name text;
ALTER TABLE students ADD COLUMN IF NOT EXISTS reminded_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS students_trip_phone ON students (trip_id, phone) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS trip_events (
  id serial PRIMARY KEY, trip_id int NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  status text NOT NULL, note text, lat double precision, lng double precision, at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trip_expenses (
  id serial PRIMARY KEY, trip_id int NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('fuel','toll','driver_allowance','parking','permit','food','other')),
  amount int NOT NULL CHECK (amount >= 0), note text, created_by int REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS waitlist (
  id serial PRIMARY KEY, package_id int NOT NULL REFERENCES packages(id) ON DELETE CASCADE, date date NOT NULL,
  group_size int NOT NULL, name text NOT NULL, phone text NOT NULL, user_id int REFERENCES users(id),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','notified','closed')), created_at timestamptz NOT NULL DEFAULT now()
);

-- Dynamic pricing: % up or down on the bus rate, by season, weekday/weekend, early bird, last minute.
CREATE TABLE IF NOT EXISTS pricing_rules (
  id serial PRIMARY KEY, label text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('season','weekend','weekday','early_bird','last_minute')),
  adjust_pct numeric(5,2) NOT NULL, date_from date, date_to date, days_of_week int[] NOT NULL DEFAULT '{}',
  days_before int, active boolean NOT NULL DEFAULT true
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code text UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locale text;

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS referrer_id int REFERENCES users(id);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS insurance boolean NOT NULL DEFAULT false;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS pickup_city text;

CREATE TABLE IF NOT EXISTS referral_credits (
  id serial PRIMARY KEY, user_id int NOT NULL REFERENCES users(id), booking_id int NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  amount int NOT NULL, status text NOT NULL DEFAULT 'earned' CHECK (status IN ('earned','paid','void')), created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id serial PRIMARY KEY, booking_id int NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE, user_id int REFERENCES users(id),
  package_id int NOT NULL REFERENCES packages(id) ON DELETE CASCADE, rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text, author text, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','hidden')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Pickup from another city (e.g. Hyderabad groups joining a Kerala tour): surcharge per bus and extra travel days.
CREATE TABLE IF NOT EXISTS package_pickups (
  id serial PRIMARY KEY, package_id int NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  city text NOT NULL, surcharge int NOT NULL DEFAULT 0, extra_days int NOT NULL DEFAULT 0 CHECK (extra_days BETWEEN 0 AND 6)
);

ALTER TABLE packages ADD COLUMN IF NOT EXISTS translations jsonb NOT NULL DEFAULT '{}';

-- Hotel and houseboat partners with their own availability.
CREATE TABLE IF NOT EXISTS partners (
  id serial PRIMARY KEY, name text NOT NULL, kind text NOT NULL CHECK (kind IN ('hotel','houseboat','homestay')),
  destination_id int REFERENCES destinations(id), location text, capacity int NOT NULL DEFAULT 2, price int NOT NULL DEFAULT 0,
  price_unit text NOT NULL DEFAULT 'per night', description text, image text, contact_phone text, active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS partner_days (
  partner_id int NOT NULL REFERENCES partners(id) ON DELETE CASCADE, date date NOT NULL,
  status text NOT NULL CHECK (status IN ('booked','blocked')), note text, PRIMARY KEY (partner_id, date)
);
CREATE TABLE IF NOT EXISTS partner_requests (
  id serial PRIMARY KEY, partner_id int NOT NULL REFERENCES partners(id) ON DELETE CASCADE, date date NOT NULL, nights int NOT NULL DEFAULT 1,
  guests int NOT NULL, name text NOT NULL, phone text NOT NULL, note text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','confirmed','declined')), created_at timestamptz NOT NULL DEFAULT now()
);
