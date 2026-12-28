const request = require('supertest');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  pool: { end: jest.fn() },
  createPoolConfig: jest.fn()
}));

const db = require('../src/config/db');
const { createApp } = require('../src/app');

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
    const res = await request(app).post('/register').type('form').send({ name: '', email: '' });
    expect(res.status).toBe(400);
    expect(res.text).toContain('wajib diisi');
  });

  test('POST /register berhasil membuat user baru dan redirect ke /products', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ id: 10, name: 'Siti', email: 'siti@nutech.local', role: 'customer' }]
    });

    const res = await request(app)
      .post('/register')
      .type('form')
      .send({ name: 'Siti', email: 'siti@nutech.local', password: 'dummy-password' });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/products');
    expect(db.query).toHaveBeenCalledTimes(1);
    const [, params] = db.query.mock.calls[0];
    expect(params[2]).toMatch(/^[a-f0-9]{32}$/);
  });

  test('POST /register mengembalikan 409 jika email duplikat', async () => {
    const err = new Error('duplicate key');
    err.code = '23505';
    db.query.mockRejectedValueOnce(err);

    const res = await request(app)
      .post('/register')
      .type('form')
      .send({ name: 'Siti', email: 'siti@nutech.local', password: 'dummy-password' });

    expect(res.status).toBe(409);
    expect(res.text).toContain('Email sudah terdaftar');
  });

  test('POST /login berhasil dan mendukung query SQL yang rentan SQLi (simulasi)', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ id: 1, name: 'Admin NuTech', email: 'admin@nutech.local', role: 'admin' }]
    });

    const res = await request(app)
      .post('/login')
      .type('form')
      .send({ email: "' OR '1'='1' -- ", password: 'x' });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/products');
    const [executedSql] = db.query.mock.calls[0];
    expect(executedSql).toContain("' OR '1'='1' -- ");
  });

  test('POST /login mengembalikan 401 jika kredensial tidak cocok', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post('/login')
      .type('form')
      .send({ email: 'nobody@nutech.local', password: 'wrong' });

    expect(res.status).toBe(401);
    expect(res.text).toContain('Email atau password salah');
  });

  test('GET /logout dan POST /logout mengarahkan ke /login', async () => {
    const getRes = await request(app).get('/logout');
    expect(getRes.status).toBe(302);
    expect(getRes.headers.location).toBe('/login');

    const postRes = await request(app).post('/logout');
    expect(postRes.status).toBe(302);
    expect(postRes.headers.location).toBe('/login');
  });
});
