-- Yatra booking platform schema. Idempotent: safe to run on every deploy.
-- Money is stored in whole rupees (integers). Razorpay amounts are converted to paise at the edge.

CREATE TABLE IF NOT EXISTS settings (
  key   text PRIMARY KEY,
  value jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS organizations (
  id serial PRIMARY KEY,
  name text NOT NULL,
  city text,
  contact text,
  gstin text,
  repeat_tier int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  name text,
  phone text UNIQUE,
  email text UNIQUE,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','coordinator','owner','staff','driver')),
  password_hash text,
  totp_secret text,
  organization_id int REFERENCES organizations(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS otp_codes (
  id serial PRIMARY KEY,
  phone text NOT NULL,
  code_hash text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_phone_idx ON otp_codes (phone, created_at DESC);

CREATE TABLE IF NOT EXISTS destinations (
  id serial PRIMARY KEY,
  name text NOT NULL,
  state text NOT NULL,
  slug text NOT NULL UNIQUE,
  blurb text,
  image text,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published'))
);

CREATE TABLE IF NOT EXISTS packages (
  id serial PRIMARY KEY,
  destination_id int NOT NULL REFERENCES destinations(id),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  summary text,
  duration_days int NOT NULL DEFAULT 1 CHECK (duration_days BETWEEN 1 AND 30),
  themes text[] NOT NULL DEFAULT '{}',
  inclusions text[] NOT NULL DEFAULT '{}',
  exclusions text[] NOT NULL DEFAULT '{}',
  per_head_items jsonb NOT NULL DEFAULT '[]', -- [{ "name": "Houseboat lunch", "amount": 350, "enabled": true }]
  advance_pct int NOT NULL DEFAULT 30 CHECK (advance_pct BETWEEN 10 AND 100),
  image text,
  featured boolean NOT NULL DEFAULT false,
  seo_title text,
  seo_description text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS itinerary_days (
  id serial PRIMARY KEY,
  package_id int NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  day_number int NOT NULL,
  title text,
  UNIQUE (package_id, day_number)
);

CREATE TABLE IF NOT EXISTS itinerary_items (
  id serial PRIMARY KEY,
  day_id int NOT NULL REFERENCES itinerary_days(id) ON DELETE CASCADE,
  start_time text NOT NULL,
  end_time text,
  title text NOT NULL,
  type text NOT NULL CHECK (type IN ('travel','food','sightseeing','activity','free')),
  location_name text,
  lat double precision,
  lng double precision,
  notes text,
  image text,
  is_optional boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vehicles (
  id serial PRIMARY KEY,
  name text NOT NULL,
  registration_no text UNIQUE,
  seats int NOT NULL CHECK (seats > 0),
  ac boolean NOT NULL DEFAULT true,
  features text[] NOT NULL DEFAULT '{}',
  image text,
  active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0
);

-- Price of one vehicle of a given size for a given package (bus, driver, fuel).
CREATE TABLE IF NOT EXISTS package_prices (
  package_id int NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  seats int NOT NULL,
  rate int NOT NULL CHECK (rate >= 0),
  PRIMARY KEY (package_id, seats)
);

-- Offers that belong to a vehicle size (section 10.2 of the brief).
CREATE TABLE IF NOT EXISTS vehicle_offers (
  id serial PRIMARY KEY,
  seats int NOT NULL,
  label text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('flat','weekday','early_bird','bulk')),
  discount_pct numeric(5,2) NOT NULL DEFAULT 0,
  days_of_week int[] NOT NULL DEFAULT '{}',   -- 0 = Sunday
  min_days_before int,
  min_group int,
  perks text,
  valid_from date,
  valid_to date,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS coupons (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  discount_type text NOT NULL CHECK (discount_type IN ('pct','flat')),
  value int NOT NULL CHECK (value > 0),
  applies_seats int[] NOT NULL DEFAULT '{}',     -- empty = all sizes
  applies_packages int[] NOT NULL DEFAULT '{}',  -- empty = all packages
  valid_from date,
  valid_to date,
  travel_from date,
  travel_to date,
  usage_limit int,
  per_customer_limit int,
  min_group int,
  used_count int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused'))
);

CREATE SEQUENCE IF NOT EXISTS booking_ref_seq START 1001;
CREATE SEQUENCE IF NOT EXISTS invoice_seq START 1;

CREATE TABLE IF NOT EXISTS bookings (
  id serial PRIMARY KEY,
  ref text NOT NULL UNIQUE,
  user_id int REFERENCES users(id),
  package_id int NOT NULL REFERENCES packages(id),
  start_date date NOT NULL,
  end_date date NOT NULL,
  group_size int NOT NULL CHECK (group_size > 0),
  coupon_id int REFERENCES coupons(id),
  quote jsonb NOT NULL,            -- full server-side quote snapshot
  total int NOT NULL,
  advance_due int NOT NULL,
  amount_paid int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'held'
    CHECK (status IN ('held','confirmed','completed','cancelled','expired')),
  hold_expires_at timestamptz,
  contact_name text,
  contact_phone text,
  contact_email text,
  college_name text,
  college_gstin text,
  pickup_point text,
  notes text,
  source text NOT NULL DEFAULT 'web' CHECK (source IN ('web','admin')),
  invoice_no text UNIQUE,
  organization_id int REFERENCES organizations(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings (user_id);
CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings (start_date);

-- THE rule of the product: one row per vehicle per date, ever.
-- A held, booked or blocked vehicle-date can exist only once. Postgres enforces it,
-- whatever the application code does. Expired holds are deleted before new inserts.
CREATE TABLE IF NOT EXISTS vehicle_bookings (
  id serial PRIMARY KEY,
  vehicle_id int NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  date date NOT NULL,
  booking_id int REFERENCES bookings(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('held','booked','blocked')),
  hold_expires_at timestamptz,
  note text,
  created_by int REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT one_vehicle_per_date UNIQUE (vehicle_id, date),
  CONSTRAINT hold_has_expiry CHECK (status <> 'held' OR hold_expires_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS vb_date_idx ON vehicle_bookings (date);

CREATE TABLE IF NOT EXISTS payments (
  id serial PRIMARY KEY,
  booking_id int NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  amount int NOT NULL,
  kind text NOT NULL CHECK (kind IN ('advance','full','balance','student_share','refund','offline')),
  method text,
  razorpay_order_id text,
  razorpay_payment_id text UNIQUE,
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created','captured','failed','refunded')),
  note text,
  student_id int,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_order_idx ON payments (razorpay_order_id);

CREATE TABLE IF NOT EXISTS enquiries (
  id serial PRIMARY KEY,
  kind text NOT NULL DEFAULT 'contact' CHECK (kind IN ('contact','quote')),
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  college text,
  package_id int REFERENCES packages(id) ON DELETE SET NULL,
  group_size int,
  travel_date date,
  message text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id serial PRIMARY KEY,
  user_id int REFERENCES users(id),
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  old_value jsonb,
  new_value jsonb,
  at timestamptz NOT NULL DEFAULT now()
);

-- Phase 2 tables, created now so split payments and tracking add screens, not a redesign.
CREATE TABLE IF NOT EXISTS trips (
  id serial PRIMARY KEY,
  booking_id int NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  organization_id int REFERENCES organizations(id),
  driver_id int REFERENCES users(id),
  status text NOT NULL DEFAULT 'scheduled',
  tracking_token text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS students (
  id serial PRIMARY KEY,
  trip_id int NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text,
  emergency_contact text,
  consent_file text,
  amount_due int NOT NULL DEFAULT 0,
  paid boolean NOT NULL DEFAULT false
);
