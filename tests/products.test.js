const request = require('supertest');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  pool: { end: jest.fn() },
  createPoolConfig: jest.fn()
}));

const db = require('../src/config/db');
const { createApp } = require('../src/app');

describe('Rute Produk & Review', () => {
  let app;

  beforeEach(() => {
    jest.clearAllMocks();
    app = createApp();
  });

  test('GET / dan GET /products menampilkan daftar produk', async () => {
    db.query.mockResolvedValue({
      rows: [
        {
          id: 1,
          name: 'NuTech ProBook X1',
          category: 'Laptop',
          price: 12500000,
          stock: 10,
          description: 'Laptop kerja',
          image_url: '/images/laptop.svg'
        }
      ]
    });

    const resRoot = await request(app).get('/');
    expect(resRoot.status).toBe(200);
    expect(resRoot.text).toContain('NuTech ProBook X1');

    const resProducts = await request(app).get('/products?sort=price_asc');
    expect(resProducts.status).toBe(200);
    expect(db.query.mock.calls[1][0]).toContain('ORDER BY price ASC');
  });

  test('GET /products?q= menggunakan parameterized query untuk mencegah SQL Injection', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const maliciousInput = "' OR '1'='1' --";

    const res = await request(app)
      .get(`/products?q=${encodeURIComponent(maliciousInput)}`);

    expect(res.status).toBe(200);

    const [executedSql, params] = db.query.mock.calls[0];

    expect(executedSql).toContain('WHERE name ILIKE $1');
    expect(executedSql).toContain('OR category ILIKE $1');
    expect(executedSql).toContain('OR description ILIKE $1');

    expect(executedSql).not.toContain(maliciousInput);
    expect(params[0]).toBe(`%${maliciousInput}%`);
  });

  test('GET /products?q= melakukan escaping untuk mencegah reflected XSS', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const payload = '<script>alert(1)</script>';

    const res = await request(app).get(`/products?q=${encodeURIComponent(payload)}`);

    expect(res.status).toBe(200);
    expect(res.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(res.text).not.toContain(payload);
  });

  test('GET /products/:id melakukan escaping pada nama dan komentar review untuk mencegah stored XSS', async () => {
    db.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            name: 'NuTech ProBook X1',
            category: 'Laptop',
            price: 12500000,
            stock: 5,
            description: 'Laptop developer',
            image_url: '/images/laptop.svg'
          }
        ]
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            reviewer_name: 'Tester',
            rating: 5,
            comment: '<img src=x onerror=alert(1)>',
            created_at: new Date().toISOString()
          }
        ]
      });

    const res = await request(app).get('/products/1');
    expect(res.status).toBe(200);
    expect(res.text).toContain('NuTech ProBook X1');
    expect(res.text).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(res.text).not.toContain('<img src=x onerror=alert(1)>');
  });

  test('GET /products/:id mengembalikan 400 untuk ID invalid dan 404 jika tidak ditemukan', async () => {
    const badRes = await request(app).get('/products/abc');
    expect(badRes.status).toBe(400);

    db.query.mockResolvedValueOnce({ rows: [] });
    const notFoundRes = await request(app).get('/products/999');
    expect(notFoundRes.status).toBe(404);
  });

  test('POST /products/:id/reviews menyimpan ulasan baru dan redirect', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post('/products/1/reviews')
      .type('form')
      .send({ reviewer_name: 'Budi', rating: '5', comment: 'Bagus sekali!' });

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/products/1');
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO reviews'),
      [1, null, 'Budi', 5, 'Bagus sekali!']
    );
  });

  test('POST /products/:id/reviews menolak komentar kosong dengan 400', async () => {
    const res = await request(app)
      .post('/products/1/reviews')
      .type('form')
      .send({ reviewer_name: 'Budi', rating: '4', comment: '   ' });

    expect(res.status).toBe(400);
  });
});
