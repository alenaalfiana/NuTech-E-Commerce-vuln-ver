const request = require('supertest');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  pool: { end: jest.fn() },
  createPoolConfig: jest.fn()
}));

const db = require('../src/config/db');
const { createApp } = require('../src/app');

describe('Rute Admin (Broken Access Control), Sistem & Error Handler', () => {
  let app;

  beforeEach(() => {
    jest.clearAllMocks();
    app = createApp();
  });

  test('GET /admin redirect ke /login jika belum login', async () => {
    const res = await request(app).get('/admin');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login');
  });

  test('Broken Access Control: user customer biasa dapat mengakses /admin dan mengelola produk/pesanan', async () => {
    const agent = request.agent(app);

    db.query.mockResolvedValueOnce({
      rows: [{ id: 2, name: 'Customer Biasa', email: 'cust@nutech.local', role: 'customer' }]
    });
    await agent.post('/login').type('form').send({ email: 'cust@nutech.local', password: 'x' });

    db.query
      .mockResolvedValueOnce({
        rows: [{ id: 1, name: 'Laptop', category: 'Laptop', price: 10000000, stock: 5 }]
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            recipient_name: 'Andi',
            customer_email: 'andi@nutech.local',
            total_amount: 10000000,
            status: 'pending'
          }
        ]
      });

    const adminPage = await agent.get('/admin');
    expect(adminPage.status).toBe(200);
    expect(adminPage.text).toContain('Panel Admin NuTech Digital');

    db.query.mockResolvedValueOnce({ rows: [] });
    const addProd = await agent
      .post('/admin/products')
      .type('form')
      .send({ name: 'Webcam HD', category: 'Aksesoris', price: '450000', stock: '10' });
    expect(addProd.status).toBe(302);

    db.query.mockResolvedValueOnce({ rows: [] });
    const delProd = await agent.post('/admin/products/1/delete');
    expect(delProd.status).toBe(302);

    db.query.mockResolvedValueOnce({ rows: [] });
    const updateOrder = await agent
      .post('/admin/orders/10/status')
      .type('form')
      .send({ status: 'shipped' });
    expect(updateOrder.status).toBe(302);

    const badStatus = await agent
      .post('/admin/orders/10/status')
      .type('form')
      .send({ status: 'hacked' });
    expect(badStatus.status).toBe(400);
  });

  test('GET /health mengembalikan 200 saat DB terhubung dan 503 saat DB error', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] });
    const okRes = await request(app).get('/health');
    expect(okRes.status).toBe(200);
    expect(okRes.body.status).toBe('ok');
    expect(okRes.body.database).toBe('connected');

    db.query.mockRejectedValueOnce(new Error('connection refused'));
    const failRes = await request(app).get('/health');
    expect(failRes.status).toBe(503);
    expect(failRes.body.status).toBe('degraded');
  });

  test('GET /metrics mengembalikan metrik Prometheus', async () => {
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('http_requests_total');
    expect(res.text).toContain('http_request_duration_seconds');
    expect(res.text).toContain('nutech_active_connections');
  });

  test('Error handler membocorkan stack trace (HTML & JSON) serta tidak memasang security headers', async () => {
    const htmlRes = await request(app).get('/rute-tidak-ada');
    expect(htmlRes.status).toBe(404);
    expect(htmlRes.text).toContain('Stack Trace (Debug Mode)');
    expect(htmlRes.headers['x-powered-by']).toBe('Express');
    expect(htmlRes.headers['content-security-policy']).toBeUndefined();
    expect(htmlRes.headers['x-frame-options']).toBeUndefined();

    const jsonRes = await request(app)
      .get('/rute-tidak-ada')
      .set('Accept', 'application/json');
    expect(jsonRes.status).toBe(404);
    expect(jsonRes.body.stack).toBeDefined();
  });
});
