const path = require('path');
const crypto = require('crypto');
const express = require('express');
const ejs = require('ejs');
const session = require('express-session');
const cookieParser = require('cookie-parser');

const { metricsMiddleware } = require('./config/metrics');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');
const systemRoutes = require('./routes/system');

function createApp() {
  const app = express();

  // SENGAJA RENTAN: Security headers (Helmet, CSP, X-Frame-Options, X-Content-Type-Options)
  // tidak dipasang dan header X-Powered-By tetap aktif.

  app.engine('ejs', ejs.__express);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.set('trust proxy', 1);

  app.use(metricsMiddleware);
  app.use(express.urlencoded({ extended: true }));
  app.use(express.json());
  app.use(cookieParser());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Secret diambil dari environment variable; jika tidak diset di lingkungan lokal,
  // buat nilai acak sementara di memori agar tidak ada secret hardcoded di source code.
  const sessionSecret =
    process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

  app.use(
    session({
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: false, // SENGAJA RENTAN: memudahkan demonstrasi XSS mencuri cookie/session
        sameSite: 'lax',
        secure: false
      }
    })
  );

  // Variabel global untuk seluruh template EJS
  app.use((req, res, next) => {
    res.locals.currentUser = req.session ? req.session.user || null : null;
    res.locals.cartCount =
      req.session && Array.isArray(req.session.cart)
        ? req.session.cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
        : 0;
    next();
  });

  // SENGAJA RENTAN: Tanpa rate limiter dan tanpa CSRF protection middleware.
  app.use('/', systemRoutes);
  app.use('/', authRoutes);
  app.use('/', productRoutes);
  app.use('/', cartRoutes);
  app.use('/', orderRoutes);
  app.use('/', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp
};
