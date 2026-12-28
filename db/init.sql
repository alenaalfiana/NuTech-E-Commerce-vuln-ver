-- Skema Database NuTech Digital (Dummy E-Commerce untuk Lab DevSecOps)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) UNIQUE NOT NULL,
  password_hash VARCHAR(64) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'customer',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  category VARCHAR(80) NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  description TEXT NOT NULL,
  image_url VARCHAR(255) DEFAULT '/images/placeholder.png',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewer_name VARCHAR(120) NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_name VARCHAR(150) NOT NULL,
  shipping_address TEXT NOT NULL,
  total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(180) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0)
);

-- Data dummy produk (hanya diisi jika tabel products masih kosong)
INSERT INTO products (name, category, price, stock, description, image_url)
SELECT * FROM (
  VALUES
    ('NuTech ProBook X1', 'Laptop', 12500000, 15, 'Laptop kerja ringan dengan prosesor 8-core, RAM 16GB, dan SSD NVMe 512GB.', '/images/laptop.svg'),
    ('NuTech MechKey K87', 'Aksesoris', 850000, 40, 'Keyboard mekanikal tenkeyless dengan switch tactile dan backlight putih.', '/images/keyboard.svg'),
    ('NuTech UltraWide 29"', 'Monitor', 3450000, 12, 'Monitor IPS 29 inci resolusi WFHD 75Hz untuk produktivitas dan coding.', '/images/monitor.svg'),
    ('NuTech SilentMouse M3', 'Aksesoris', 275000, 60, 'Mouse wireless ergonomis dengan sensor 4000 DPI dan klik senyap.', '/images/mouse.svg'),
    ('NuTech SSD NVMe 1TB', 'Storage', 1350000, 25, 'SSD PCIe Gen4 kecepatan baca hingga 5000 MB/s untuk upgrade laptop/PC.', '/images/ssd.svg'),
    ('NuTech USB-C Hub 8-in-1', 'Aksesoris', 490000, 35, 'Adapter multifungsi dengan HDMI 4K, Gigabit Ethernet, SD Reader, dan PD 100W.', '/images/hub.svg')
) AS v(name, category, price, stock, description, image_url)
WHERE NOT EXISTS (SELECT 1 FROM products);
