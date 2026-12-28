require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/config/db');
const { hashPasswordMD5 } = require('../src/utils/crypto');

async function seed() {
  const initSqlPath = path.join(__dirname, 'init.sql');
  const sql = fs.readFileSync(initSqlPath, 'utf8');

  console.log('Menjalankan inisialisasi skema dan data dummy produk...');
  await pool.query(sql);

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const userEmail = process.env.SEED_USER_EMAIL;
  const userPassword = process.env.SEED_USER_PASSWORD;

  if (adminEmail && adminPassword) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email) DO NOTHING`,
      ['Admin NuTech', adminEmail, hashPasswordMD5(adminPassword)]
    );
    console.log(`User admin dummy siap: ${adminEmail}`);
  } else {
    console.log('SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD tidak diset; melewati pembuatan user admin dummy.');
  }

  if (userEmail && userPassword) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'customer')
       ON CONFLICT (email) DO NOTHING`,
      ['Budi Santoso', userEmail, hashPasswordMD5(userPassword)]
    );
    console.log(`User customer dummy siap: ${userEmail}`);
  } else {
    console.log('SEED_USER_EMAIL / SEED_USER_PASSWORD tidak diset; melewati pembuatan user customer dummy.');
  }

  // Seed satu review dummy jika belum ada review
  const reviewCount = await pool.query('SELECT COUNT(*)::int AS total FROM reviews');
  if (reviewCount.rows[0].total === 0) {
    const firstProduct = await pool.query('SELECT id FROM products ORDER BY id ASC LIMIT 1');
    if (firstProduct.rows.length > 0) {
      await pool.query(
        `INSERT INTO reviews (product_id, reviewer_name, rating, comment)
         VALUES ($1, $2, $3, $4)`,
        [firstProduct.rows[0].id, 'Andi Pratama', 5, 'Performa sangat kencang dan baterai awet untuk coding seharian.']
      );
    }
  }

  console.log('Seeding selesai.');
}

seed()
  .catch((err) => {
    console.error('Gagal melakukan seeding:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
