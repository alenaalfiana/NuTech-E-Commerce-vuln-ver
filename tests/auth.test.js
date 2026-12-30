const request = require('supertest');
const crypto = require('crypto');
const express = require('express');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  pool: { end: jest.fn() },
  createPoolConfig: jest.fn()
}));

const db = require('../src/config/db');
const { createApp } = require('../src/app');
const { hashPassword } = require('../src/utils/crypto');

describe('Rute Autentikasi (Register, Login, Logout)', () => {
  let app;

  beforeEach(() => {
    jest.clearAllMocks();
    app = createApp();
  });

  test('GET /register dan GET /login merender halaman formulir', async () => {
    const regRes = await request(app).get('/register');

    expect(regRes.status).toBe(200);
    expect(regRes.text).toContain('Daftar Akun Baru');

    const loginRes = await request(app).get('/login');

    expect(loginRes.status).toBe(200);
    expect(loginRes.text).toContain('Masuk ke NuTech Digital');
  });

  test('POST /register gagal jika field kosong (400)', async () => {
    const res = await request(app)
      .post('/register')
      .type('form')
      .send({ name: '', email: '' });

    expect(res.status).toBe(400);
    expect(res.text).toContain('wajib diisi');

    const missingPassRes = await request(app)
      .post('/register')
      .type('form')
      .send({
        name: 'Budi',
        email: 'budi@nutech.local'
      });

    expect(missingPassRes.status).toBe(400);
    expect(missingPassRes.text).toContain('wajib diisi');
  });

  test('POST /register berhasil membuat user baru, trim input, dan redirect ke /products', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{
        id: 10,
        name: 'Siti',
        email: 'siti@nutech.local',
        role: 'customer'
      }]
    });

    const res = await request(app)
      .post('/register')
      .type('form')
      .send({
        name: '  Siti  ',
        email: '  siti@nutech.local  ',
        password: 'dummy-password'
      });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/products');
    expect(res.headers['set-cookie']).toBeDefined();
    expect(db.query).toHaveBeenCalledTimes(1);

    const [, params] = db.query.mock.calls[0];

    expect(params[0]).toBe('Siti');
    expect(params[1]).toBe('siti@nutech.local');
    expect(params[2]).toMatch(/^\$2[aby]\$\d{2}\$/);
  });

  test('POST /register mengembalikan 409 jika email duplikat', async () => {
    const err = new Error('duplicate key');
    err.code = '23505';

    db.query.mockRejectedValueOnce(err);

    const res = await request(app)
      .post('/register')
      .type('form')
      .send({
        name: 'Siti',
        email: 'siti@nutech.local',
        password: 'dummy-password'
      });

    expect(res.status).toBe(409);
    expect(res.text).toContain('Email sudah terdaftar');
  });

  test('POST /register meneruskan error database lain ke error handler (500)', async () => {
    db.query.mockRejectedValueOnce(
      new Error('db insert failure')
    );

    const res = await request(app)
      .post('/register')
      .type('form')
      .send({
        name: 'Siti',
        email: 'siti@nutech.local',
        password: 'dummy-password'
      });

    expect(res.status).toBe(500);
    expect(res.text).toContain('db insert failure');
  });

  test('POST /login berhasil dengan kredensial valid dan menyimpan session user', async () => {
    const agent = request.agent(app);
    const passwordHash = await hashPassword('dummy-password');

    db.query.mockResolvedValueOnce({
      rows: [{
        id: 2,
        name: 'Budi',
        email: 'budi@nutech.local',
        role: 'customer',
        password_hash: passwordHash
      }]
    });

    const res = await agent
      .post('/login')
      .type('form')
      .send({
        email: 'budi@nutech.local',
        password: 'dummy-password'
      });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/products');

    db.query.mockResolvedValueOnce({ rows: [] });

    const catalogRes = await agent.get('/products');

    expect(catalogRes.status).toBe(200);
    expect(catalogRes.text).toContain('Budi (customer)');
  });

  test('POST /login berhasil dengan password MD5 lama dan otomatis migrasi ke bcrypt', async () => {
    const agent = request.agent(app);
    const password = 'legacy-password';

    const legacyHash = crypto
      .createHash('md5')
      .update(password)
      .digest('hex');

    db.query
      .mockResolvedValueOnce({
        rows: [{
          id: 5,
          name: 'Legacy User',
          email: 'legacy@nutech.local',
          role: 'customer',
          password_hash: legacyHash
        }]
      })
      .mockResolvedValueOnce({ rows: [] });

    const res = await agent
      .post('/login')
      .type('form')
      .send({
        email: 'legacy@nutech.local',
        password
      });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/products');
    expect(db.query).toHaveBeenCalledTimes(2);

    const [updateSql, params] = db.query.mock.calls[1];

    expect(updateSql).toContain('UPDATE users');
    expect(params[0]).toMatch(/^\$2[aby]\$\d{2}\$/);
    expect(params[1]).toBe(5);
    expect(params[2]).toBe(legacyHash);
  });

  test('POST /login menolak password MD5 lama yang salah', async () => {
    const legacyHash = crypto
      .createHash('md5')
      .update('correct-password')
      .digest('hex');

    db.query.mockResolvedValueOnce({
      rows: [{
        id: 6,
        name: 'Legacy User',
        email: 'legacy@nutech.local',
        role: 'customer',
        password_hash: legacyHash
      }]
    });

    const res = await request(app)
      .post('/login')
      .type('form')
      .send({
        email: 'legacy@nutech.local',
        password: 'wrong-password'
      });

    expect(res.status).toBe(401);
    expect(res.text).toContain('Email atau password salah');
    expect(db.query).toHaveBeenCalledTimes(1);
  });

  test('POST /login menolak password bcrypt yang salah', async () => {
    const passwordHash = await hashPassword('correct-password');

    db.query.mockResolvedValueOnce({
      rows: [{
        id: 7,
        name: 'Budi',
        email: 'budi@nutech.local',
        role: 'customer',
        password_hash: passwordHash
      }]
    });

    const res = await request(app)
      .post('/login')
      .type('form')
      .send({
        email: 'budi@nutech.local',
        password: 'wrong-password'
      });

    expect(res.status).toBe(401);
    expect(res.text).toContain('Email atau password salah');
  });

  test('POST /login menolak hash password lama yang tidak valid', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{
        id: 8,
        name: 'Invalid User',
        email: 'invalid@nutech.local',
        role: 'customer',
        password_hash: 'invalid-hash'
      }]
    });

    const res = await request(app)
      .post('/login')
      .type('form')
      .send({
        email: 'invalid@nutech.local',
        password: 'password-dummy'
      });

    expect(res.status).toBe(401);
    expect(res.text).toContain('Email atau password salah');
  });

  test('POST /login mengembalikan 401 jika kredensial tidak cocok atau field kosong', async () => {
    db.query.mockResolvedValue({ rows: [] });

    const res = await request(app)
      .post('/login')
      .type('form')
      .send({
        email: 'nobody@nutech.local',
        password: 'wrong'
      });

    expect(res.status).toBe(401);
    expect(res.text).toContain('Email atau password salah');

    const emptyRes = await request(app)
      .post('/login')
      .type('form')
      .send({});

    expect(emptyRes.status).toBe(401);
  });

  test('POST /login meneruskan error database SQL ke error handler (500)', async () => {
    db.query.mockRejectedValueOnce(
      new Error('syntax error at or near')
    );

    const res = await request(app)
      .post('/login')
      .type('form')
      .send({
        email: "'",
        password: 'x'
      });

    expect(res.status).toBe(500);
    expect(res.text).toContain('syntax error at or near');
  });

  test('GET /logout dan POST /logout mengakhiri sesi aktif dan mengarahkan ke /login', async () => {
    const agent = request.agent(app);
    const passwordHash = await hashPassword('x');

    db.query.mockResolvedValueOnce({
      rows: [{
        id: 2,
        name: 'Budi',
        email: 'budi@nutech.local',
        role: 'customer',
        password_hash: passwordHash
      }]
    });

    await agent
      .post('/login')
      .type('form')
      .send({
        email: 'budi@nutech.local',
        password: 'x'
      });

    const getRes = await agent.get('/logout');

    expect(getRes.status).toBe(302);
    expect(getRes.headers.location).toBe('/login');

    db.query.mockResolvedValueOnce({ rows: [] });

    const afterLogout = await agent.get('/products');

    expect(afterLogout.text).not.toContain('Budi (customer)');

    const postRes = await request(app).post('/logout');

    expect(postRes.status).toBe(302);
    expect(postRes.headers.location).toBe('/login');
  });

  test('POST /logout meneruskan error jika session gagal dihancurkan', async () => {
    const testApp = express();

    testApp.use((req, res, next) => {
      req.session = {
        destroy: (callback) => callback(
          new Error('session destroy failure')
        )
      };
      next();
    });

    testApp.use(require('../src/routes/auth'));

    const res = await request(testApp).post('/logout');

    expect(res.status).toBe(500);
    expect(res.text).toContain('session destroy failure');
  });

  test('GET /logout meneruskan error jika session gagal dihancurkan', async () => {
    const testApp = express();

    testApp.use((req, res, next) => {
      req.session = {
        destroy: (callback) => callback(
          new Error('session destroy failure')
        )
      };
      next();
    });

    testApp.use(require('../src/routes/auth'));

    const res = await request(testApp).get('/logout');

    expect(res.status).toBe(500);
    expect(res.text).toContain('session destroy failure');
  });
});
