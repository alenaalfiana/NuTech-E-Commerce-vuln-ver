/**
 * Middleware autentikasi dasar.
 * Memastikan pengguna sudah login melalui session.
 */
function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }
  return next();
}

/**
 * SENGAJA RENTAN (CWE-284 / CWE-862 / OWASP A01:2021 Broken Access Control):
 * Middleware admin hanya memeriksa apakah user sudah login,
 * TIDAK memverifikasi apakah `req.session.user.role === 'admin'`.
 * Akibatnya, akun customer biasa dapat mengakses halaman dan aksi admin.
 */
function requireAdmin(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.redirect('/login');
  }
  return next();
}

module.exports = {
  requireAuth,
  requireAdmin
};
