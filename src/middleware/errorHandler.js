/**
 * SENGAJA RENTAN (CWE-209 / OWASP A05:2021 Security Misconfiguration):
 * Error handler membocorkan stack trace lengkap, pesan error internal (termasuk
 * error query SQL), dan detail request langsung ke pengguna.
 */
function notFoundHandler(req, res, next) {
  const err = new Error(`Halaman tidak ditemukan: ${req.originalUrl}`);
  err.status = 404;
  next(err);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;

  if (req.accepts(['html', 'json']) === 'json' || req.path.startsWith('/api')) {
    return res.status(status).json({
      error: err.message,
      status,
      stack: err.stack,
      path: req.originalUrl,
      method: req.method
    });
  }

  return res.status(status).render('error', {
    title: `Error ${status}`,
    status,
    message: err.message,
    stack: err.stack,
    path: req.originalUrl,
    method: req.method
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
