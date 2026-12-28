const express = require('express');
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { formatRupiah } = require('../utils/format');

const router = express.Router();

/**
 * Riwayat pesanan milik pengguna yang sedang login.
 */
router.get('/orders', requireAuth, async (req, res, next) => {
  try {
    const ordersRes = await db.query(
      `SELECT id, recipient_name, shipping_address, total_amount, status, created_at
       FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.session.user.id]
    );

    return res.render('orders', {
      title: 'Riwayat Pesanan - NuTech Digital',
      orders: ordersRes.rows,
      formatRupiah
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * Detail pesanan.
 * SENGAJA RENTAN (CWE-639 / OWASP A01:2021 Broken Access Control - IDOR):
 * Mengambil detail pesanan berdasarkan `:id` TANPA memeriksa apakah
 * `order.user_id === req.session.user.id`. Setiap user yang login dapat melihat
 * pesanan milik pengguna lain dengan mengganti ID di URL.
 */
router.get('/orders/:id', requireAuth, async (req, res, next) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      const err = new Error('ID pesanan tidak valid.');
      err.status = 400;
      return next(err);
    }

    const orderRes = await db.query(
      `SELECT o.id, o.user_id, o.recipient_name, o.shipping_address, o.total_amount, o.status, o.created_at,
              u.email AS customer_email
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       WHERE o.id = $1`,
      [orderId]
    );

    if (orderRes.rows.length === 0) {
      const err = new Error('Pesanan tidak ditemukan.');
      err.status = 404;
      return next(err);
    }

    const itemsRes = await db.query(
      'SELECT product_id, product_name, quantity, unit_price FROM order_items WHERE order_id = $1',
      [orderId]
    );

    return res.render('order-detail', {
      title: `Pesanan #${orderId} - NuTech Digital`,
      order: orderRes.rows[0],
      items: itemsRes.rows,
      formatRupiah
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
