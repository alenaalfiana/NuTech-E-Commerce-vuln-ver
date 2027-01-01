const express = require('express');
const db = require('../config/db');
const { formatRupiah, mergePreferences } = require('../utils/format');

const router = express.Router();

/**
 * Daftar & pencarian produk.
 * Pengamanan:
 * - Output searchQuery menggunakan HTML escaping di template products.ejs
 *   untuk mencegah Reflected XSS.
 * - Query pencarian menggunakan parameterized query
 *   untuk mencegah SQL Injection.
 */
async function listProductsHandler(req, res, next) {
  try {
    const q = req.query.q ? String(req.query.q) : '';
    const prefs = mergePreferences({ sort: 'id_asc' }, { sort: req.query.sort });

    let result;
    if (q) {
      const sql = `
        SELECT id, name, category, price, stock, description, image_url
        FROM products
        WHERE name ILIKE $1
          OR category ILIKE $1
          OR description ILIKE $1
        ORDER BY id ASC
      `;

      result = await db.query(sql, [`%${q}%`]);
    } else {
      const orderClause = prefs.sort === 'price_asc' ? 'price ASC' : 'id ASC';
      result = await db.query(
        `SELECT id, name, category, price, stock, description, image_url FROM products ORDER BY ${orderClause}`
      );
    }

    return res.render('products', {
      title: 'Katalog Produk - NuTech Digital',
      products: result.rows,
      searchQuery: q,
      formatRupiah
    });
  } catch (err) {
    return next(err);
  }
}

router.get('/', listProductsHandler);
router.get('/products', listProductsHandler);

/**
 * Detail produk + daftar review.
 */
router.get('/products/:id', async (req, res, next) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      const err = new Error('ID produk tidak valid.');
      err.status = 400;
      return next(err);
    }

    const productRes = await db.query(
      'SELECT id, name, category, price, stock, description, image_url FROM products WHERE id = $1',
      [productId]
    );

    if (productRes.rows.length === 0) {
      const err = new Error('Produk tidak ditemukan.');
      err.status = 404;
      return next(err);
    }

    const reviewsRes = await db.query(
      'SELECT id, reviewer_name, rating, comment, created_at FROM reviews WHERE product_id = $1 ORDER BY created_at DESC',
      [productId]
    );

    return res.render('product-detail', {
      title: `${productRes.rows[0].name} - NuTech Digital`,
      product: productRes.rows[0],
      reviews: reviewsRes.rows,
      formatRupiah
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * Tambah review produk.
 * Pengamanan:
 * - Output reviewer_name dan comment menggunakan HTML escaping
 *   di template product-detail.ejs untuk mencegah Stored XSS.
 * - Input review disimpan melalui parameterized query.
 * - CSRF protection masih belum diterapkan.
 */
router.post('/products/:id/reviews', async (req, res, next) => {
  try {
    const productId = Number(req.params.id);
    const { reviewer_name, rating, comment } = req.body;
    const authorName =
      reviewer_name || (req.session && req.session.user ? req.session.user.name : 'Anonim');
    const numericRating = Math.min(5, Math.max(1, Number(rating) || 5));

    if (!comment || !String(comment).trim()) {
      const err = new Error('Komentar review tidak boleh kosong.');
      err.status = 400;
      return next(err);
    }

    const userId = req.session && req.session.user ? req.session.user.id : null;
    await db.query(
      `INSERT INTO reviews (product_id, user_id, reviewer_name, rating, comment)
       VALUES ($1, $2, $3, $4, $5)`,
      [productId, userId, authorName, numericRating, comment]
    );

    return res.redirect(`/products/${productId}`);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
