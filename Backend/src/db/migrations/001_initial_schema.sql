CREATE TABLE IF NOT EXISTS "user" (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hashed TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','seller')),
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  salary NUMERIC NOT NULL DEFAULT 0 CHECK (salary >= 0),
  mobile_number TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS category (name TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS app_metadata (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customer (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone_number TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS product (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  category TEXT NOT NULL REFERENCES category(name),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  warranty TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS selling_price_history (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES product(id),
  selling_price_per_each NUMERIC NOT NULL CHECK (selling_price_per_each >= 0),
  datetime_of_price_update TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES "user"(id)
);
CREATE TABLE IF NOT EXISTS buying_price_history (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES product(id),
  buying_price_per_each NUMERIC NOT NULL CHECK (buying_price_per_each >= 0),
  datetime_of_price_update TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES "user"(id)
);
CREATE TABLE IF NOT EXISTS bill (
  id TEXT PRIMARY KEY,
  issue_datetime TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL CHECK (status IN ('paid','partial','unpaid')),
  seller_id TEXT NOT NULL REFERENCES "user"(id),
  buyer_id TEXT REFERENCES customer(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  discount_amount NUMERIC NOT NULL DEFAULT 0 CHECK (discount_amount >= 0)
);
CREATE TABLE IF NOT EXISTS sold_item (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES product(id),
  bill_id TEXT NOT NULL REFERENCES bill(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price_per_each NUMERIC NOT NULL CHECK (price_per_each >= 0)
);
CREATE TABLE IF NOT EXISTS payment_history (
  id TEXT PRIMARY KEY,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash','wallet','card','bank')),
  datetime TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  bill_id TEXT NOT NULL REFERENCES bill(id)
);
CREATE TABLE IF NOT EXISTS cash_movement (
  id TEXT PRIMARY KEY,
  date_time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL CHECK (type IN ('in','out')),
  reason TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES "user"(id),
  bill_id TEXT REFERENCES bill(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS cash_drawer (
  id TEXT PRIMARY KEY,
  balance NUMERIC NOT NULL DEFAULT 0 CHECK (balance >= 0),
  last_cash_movement TEXT REFERENCES cash_movement(id)
);
CREATE TABLE IF NOT EXISTS stock_movement (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('in','out')),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  product_id TEXT NOT NULL REFERENCES product(id),
  user_id TEXT NOT NULL REFERENCES "user"(id),
  bill_id TEXT REFERENCES bill(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS ix_bill_issue_datetime ON bill(issue_datetime DESC);
CREATE INDEX IF NOT EXISTS ix_sold_item_bill ON sold_item(bill_id);
CREATE INDEX IF NOT EXISTS ix_payment_bill ON payment_history(bill_id);
CREATE INDEX IF NOT EXISTS ix_cash_movement_date ON cash_movement(date_time DESC);
CREATE INDEX IF NOT EXISTS ix_price_history_product_date ON selling_price_history(product_id, datetime_of_price_update DESC);
