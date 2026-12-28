const express = require('express');
const db = require('../config/db');
const { requireAdmin } = require('../middleware/auth');
const { formatRupiah } = require('../utils/format');

const router = express.Router();

/**
 * Halaman admin.
 * SENGAJA RENTAN (Broken Access Control):
 * `requireAdmin` tidak memeriksa `role === 'admin'`, sehingga user customer biasa
 * bisa membuka dashboard admin, menambah/menghapus produk, dan mengubah status pesanan.
 * Selain itu tidak ada CSRF token pada seluruh form POST.
 */
router.get('/admin', requireAdmin, async (req, res, next) => {
  try {
    const productsRes = await db.query(
      'SELECT id, name, category, price, stock FROM products ORDER BY id ASC'
    );
    const ordersRes = await db.query(
      `SELECT o.id, o.recipient_name, o.total_amount, o.status, o.created_at, u.email AS customer_email
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    );

    return res.render('admin', {
      title: 'Panel Admin - NuTech Digital',
      products: productsRes.rows,
      orders: ordersRes.rows,
      formatRupiah
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/products', requireAdmin, async (req, res, next) => {
  try {
    const { name, category, price, stock, description, image_url } = req.body;
    if (!name || !category || !price) {
      const err = new Error('Nama, kategori, dan harga produk wajib diisi.');
      err.status = 400;
      return next(err);
    }

    await db.query(
      `INSERT INTO products (name, category, price, stock, description, image_url)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        name.trim(),
        category.trim(),
        Number(price),
        Number(stock) || 0,
        description || 'Produk teknologi NuTech Digital.',
        image_url || '/images/placeholder.svg'
      ]
    );

    return res.redirect('/admin');
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/products/:id/delete', requireAdmin, async (req, res, next) => {
  try {
    const productId = Number(req.params.id);
    await db.query('DELETE FROM products WHERE id = $1', [productId]);
    return res.redirect('/admin');
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/orders/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;
    const allowed = ['pending', 'paid', 'shipped', 'completed', 'cancelled'];
    if (!allowed.includes(status)) {
      const err = new Error('Status pesanan tidak valid.');
      err.status = 400;
      return next(err);
    }

    await db.query('UPDATE orders SET status = $1 WHERE id = $2', [status, orderId]);
    return res.redirect('/admin');
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
