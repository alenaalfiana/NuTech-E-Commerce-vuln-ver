const express = require('express');
const db = require('../config/db');
const crypto = require('crypto');
const { hashPassword, verifyPassword } = require('../utils/crypto');

const router = express.Router();

router.get('/register', (req, res) => {
  res.render('register', {
    title: 'Daftar Akun - NuTech Digital',
    error: null
  });
});

/**
 * Pengamanan:
 * - Password baru disimpan menggunakan bcrypt.
 * - CSRF protection dan rate limiting belum diterapkan.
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

    const passwordHash = await hashPassword(password);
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
 * - Password diverifikasi menggunakan bcrypt.
 * - Hash MD5 lama dimigrasikan ke bcrypt setelah login berhasil.
 * - Query menggunakan parameterized query untuk mencegah SQL Injection.
 * - CSRF protection dan rate limiting belum diterapkan.
 */

router.post('/login', async (req, res, next) => {
  try {
    const { email = '', password = '' } = req.body;

    const result = await db.query(
      `SELECT id, name, email, role, password_hash
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email.trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).render('login', {
        title: 'Masuk - NuTech Digital',
        error: 'Email atau password salah.'
      });
    }

    const user = result.rows[0];
    const storedHash = user.password_hash;

    let isValidPassword = false;

    // Verifikasi password bcrypt.
    if (/^\$2[aby]\$\d{2}\$/.test(storedHash)) {
      isValidPassword = await verifyPassword(password, storedHash);
    } else {
      // Verifikasi password MD5 lama.
      const legacyHash = crypto
        .createHash('md5')
        .update(String(password))
        .digest('hex');

      const storedBuffer = Buffer.from(storedHash, 'hex');
      const legacyBuffer = Buffer.from(legacyHash, 'hex');

      isValidPassword =
        storedBuffer.length === legacyBuffer.length &&
        crypto.timingSafeEqual(storedBuffer, legacyBuffer);

      // Migrasi otomatis MD5 ke bcrypt setelah login berhasil.
      if (isValidPassword) {
        const newHash = await hashPassword(password);

        await db.query(
          `UPDATE users
           SET password_hash = $1
           WHERE id = $2 AND password_hash = $3`,
          [newHash, user.id, storedHash]
        );
      }
    }

    if (!isValidPassword) {
      return res.status(401).render('login', {
        title: 'Masuk - NuTech Digital',
        error: 'Email atau password salah.'
      });
    }

    const { password_hash, ...safeUser } = user;
    req.session.user = safeUser;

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
