const express = require('express');
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { formatRupiah, calculateCartSummary } = require('../utils/format');

const router = express.Router();

function getCart(req) {
  if (!Array.isArray(req.session.cart)) {
    req.session.cart = [];
  }
  return req.session.cart;
}

router.get('/cart', (req, res) => {
  const summary = calculateCartSummary(getCart(req));
  res.render('cart', {
    title: 'Keranjang Belanja - NuTech Digital',
    cart: summary.items,
    totalQuantity: summary.totalQuantity,
    totalAmount: summary.totalAmount,
    formatRupiah,
    error: null
  });
});

/**
 * Tambah item ke keranjang (tanpa CSRF token).
 */
router.post('/cart/add', async (req, res, next) => {
  try {
    const productId = Number(req.body.productId);
    const quantity = Math.max(1, Number(req.body.quantity) || 1);

    const productRes = await db.query(
      'SELECT id, name, price, stock FROM products WHERE id = $1',
      [productId]
    );

    if (productRes.rows.length === 0) {
      const err = new Error('Produk tidak ditemukan.');
      err.status = 404;
      return next(err);
    }

    const product = productRes.rows[0];
    const cart = getCart(req);
    const existing = cart.find((item) => item.productId === product.id);

    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity
      });
    }

    return res.redirect('/cart');
  } catch (err) {
    return next(err);
  }
});

/**
 * Update kuantitas keranjang (tanpa CSRF token).
 */
router.post('/cart/update', (req, res) => {
  const productId = Number(req.body.productId);
  const quantity = Number(req.body.quantity);
  const cart = getCart(req);

  if (quantity <= 0 || Number.isNaN(quantity)) {
    req.session.cart = cart.filter((item) => item.productId !== productId);
  } else {
    const existing = cart.find((item) => item.productId === productId);
    if (existing) {
      existing.quantity = quantity;
    }
  }

  return res.redirect('/cart');
});

/**
 * Hapus item dari keranjang (tanpa CSRF token).
 */
router.post('/cart/remove', (req, res) => {
  const productId = Number(req.body.productId);
  const cart = getCart(req);
  req.session.cart = cart.filter((item) => item.productId !== productId);
  return res.redirect('/cart');
});

/**
 * Proses checkout keranjang menjadi pesanan.
 * SENGAJA RENTAN: tanpa CSRF token.
 */
router.post('/checkout', requireAuth, async (req, res, next) => {
  try {
    const cart = getCart(req);
    const summary = calculateCartSummary(cart);

    if (summary.items.length === 0) {
      return res.status(400).render('cart', {
        title: 'Keranjang Belanja - NuTech Digital',
        cart: [],
        totalQuantity: 0,
        totalAmount: 0,
        formatRupiah,
        error: 'Keranjang masih kosong.'
      });
    }

    const recipientName = (req.body.recipient_name || req.session.user.name || '').trim();
    const shippingAddress = (req.body.shipping_address || '').trim();

    if (!recipientName || !shippingAddress) {
      return res.status(400).render('cart', {
        title: 'Keranjang Belanja - NuTech Digital',
        cart: summary.items,
        totalQuantity: summary.totalQuantity,
        totalAmount: summary.totalAmount,
        formatRupiah,
        error: 'Nama penerima dan alamat pengiriman wajib diisi.'
      });
    }

    const orderRes = await db.query(
      `INSERT INTO orders (user_id, recipient_name, shipping_address, total_amount, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING id`,
      [req.session.user.id, recipientName, shippingAddress, summary.totalAmount]
    );

    const orderId = orderRes.rows[0].id;

    for (const item of summary.items) {
      await db.query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderId, item.productId, item.name, item.quantity, item.price]
      );
      await db.query(
        'UPDATE products SET stock = GREATEST(0, stock - $1) WHERE id = $2',
        [item.quantity, item.productId]
      );
    }

    req.session.cart = [];
    return res.redirect(`/orders/${orderId}`);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
