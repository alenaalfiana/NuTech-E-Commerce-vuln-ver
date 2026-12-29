const express = require('express');
const db = require('../config/db');
const { hashPasswordMD5 } = require('../utils/crypto');

const router = express.Router();

router.get('/register', (req, res) => {
  res.render('register', {
    title: 'Daftar Akun - NuTech Digital',
    error: null
  });
});

/**
 * SENGAJA RENTAN:
 * - Hashing password lemah dengan MD5 (tanpa salt)
 * - Tanpa CSRF token
 * - Tanpa rate limit
 */
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).render('register', {
        title: 'Daftar Akun - NuTech Digital',
        error: 'Nama, email, dan password wajib diisi.'
      });
    }

    const passwordHash = hashPasswordMD5(password);
    const result = await db.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'customer')
       RETURNING id, name, email, role`,
      [name.trim(), email.trim(), passwordHash]
    );

    req.session.user = result.rows[0];
    return res.redirect('/products');
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).render('register', {
        title: 'Daftar Akun - NuTech Digital',
        error: 'Email sudah terdaftar.'
      });
    }
    return next(err);
  }
});

router.get('/login', (req, res) => {
  res.render('login', {
    title: 'Masuk - NuTech Digital',
    error: null
  });
});

/**
 * Pengamanan:
 * - Query login menggunakan parameterized query untuk mencegah SQL Injection.
 * - Hashing password masih menggunakan MD5 (akan diremediasi terpisah).
 * - CSRF protection dan rate limiting belum diterapkan.
 */
router.post('/login', async (req, res, next) => {
  try {
    const { email = '', password = '' } = req.body;
    const passwordHash = hashPasswordMD5(password);

    // Query menggunakan parameterized query untuk mencegah SQL Injection
    const result = await db.query(
      `SELECT id, name, email, role
      FROM users
      WHERE email = $1 AND password_hash = $2
      LIMIT 1`,
      [email.trim(), passwordHash]
    );

    if (result.rows.length === 0) {
      return res.status(401).render('login', {
        title: 'Masuk - NuTech Digital',
        error: 'Email atau password salah.'
      });
    }

    req.session.user = result.rows[0];
    return res.redirect('/products');
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res, next) => {
  if (!req.session) {
    return res.redirect('/login');
  }
  return req.session.destroy((err) => {
    if (err) return next(err);
    return res.redirect('/login');
  });
});

router.get('/logout', (req, res, next) => {
  if (!req.session) {
    return res.redirect('/login');
  }
  return req.session.destroy((err) => {
    if (err) return next(err);
    return res.redirect('/login');
  });
});

module.exports = router;
