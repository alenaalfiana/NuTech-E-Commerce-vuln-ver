const request = require('supertest');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  pool: { end: jest.fn() },
  createPoolConfig: jest.fn()
}));

const db = require('../src/config/db');
const { createApp } = require('../src/app');
const { hashPassword } = require('../src/utils/crypto');

describe('Rute Keranjang, Checkout & Pesanan (termasuk IDOR)', () => {
  let app;

  beforeEach(() => {
    jest.clearAllMocks();
    app = createApp();
  });

  test('Alur keranjang: tambah, update, dan hapus item', async () => {
    const agent = request.agent(app);

    db.query.mockResolvedValueOnce({
      rows: [{
        id: 1,
        name: 'NuTech Mouse',
        price: 275000,
        stock: 20
      }]
    });

    const addRes = await agent
      .post('/cart/add')
      .type('form')
      .send({ productId: 1, quantity: 2 });

    expect(addRes.status).toBe(302);

    const cartRes = await agent.get('/cart');
    expect(cartRes.status).toBe(200);
    expect(cartRes.text).toContain('NuTech Mouse');

    await agent
      .post('/cart/update')
      .type('form')
      .send({ productId: 1, quantity: 3 });

    const updatedRes = await agent.get('/cart');
    expect(updatedRes.text).toContain('Total Item: <strong>3</strong>');

    await agent
      .post('/cart/remove')
      .type('form')
      .send({ productId: 1 });

    const emptyRes = await agent.get('/cart');
    expect(emptyRes.text).toContain('Keranjang belanja Anda masih kosong');
  });

  test('POST /cart/add mengembalikan 404 jika produk tidak ada', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post('/cart/add')
      .type('form')
      .send({ productId: 999 });

    expect(res.status).toBe(404);
  });

  test('POST /checkout memerlukan login dan memproses pesanan saat sudah login', async () => {
    const unauthRes = await request(app)
      .post('/checkout')
      .type('form')
      .send({});

    expect(unauthRes.status).toBe(302);
    expect(unauthRes.headers.location).toBe('/login');

    const agent = request.agent(app);
    const passwordHash = await hashPassword('x');

    // Login sebagai customer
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

    // Checkout keranjang kosong -> 400
    const emptyCheckout = await agent
      .post('/checkout')
      .type('form')
      .send({
        recipient_name: 'Budi',
        shipping_address: 'Jl. Merdeka'
      });

    expect(emptyCheckout.status).toBe(400);

    // Tambah item ke keranjang
    db.query.mockResolvedValueOnce({
      rows: [{
        id: 1,
        name: 'NuTech SSD',
        price: 1350000,
        stock: 10
      }]
    });

    await agent
      .post('/cart/add')
      .type('form')
      .send({ productId: 1, quantity: 1 });

    // Checkout tanpa alamat -> 400
    const missingAddr = await agent
      .post('/checkout')
      .type('form')
      .send({
        recipient_name: 'Budi',
        shipping_address: ''
      });

    expect(missingAddr.status).toBe(400);

    // Checkout valid
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 55 }] }) // INSERT orders
      .mockResolvedValueOnce({ rows: [] }) // INSERT order_items
      .mockResolvedValueOnce({ rows: [] }); // UPDATE products stock

    const checkoutRes = await agent
      .post('/checkout')
      .type('form')
      .send({
        recipient_name: 'Budi',
        shipping_address: 'Jl. Sudirman No. 1'
      });

    expect(checkoutRes.status).toBe(302);
    expect(checkoutRes.headers.location).toBe('/orders/55');
  });

  test('GET /orders dan GET /orders/:id membatasi akses berdasarkan kepemilikan pesanan', async () => {
    const agent = request.agent(app);
    const passwordHash = await hashPassword('x');

    // Login sebagai user dengan ID 2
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

    // User dapat melihat daftar pesanan miliknya
    db.query.mockResolvedValueOnce({
      rows: [{
        id: 10,
        recipient_name: 'Budi',
        shipping_address: 'Jakarta',
        total_amount: 500000,
        status: 'pending',
        created_at: new Date().toISOString()
      }]
    });

    const listRes = await agent.get('/orders');
    expect(listRes.status).toBe(200);
    expect(listRes.text).toContain('#10');

    // User ID 2 mencoba mengakses pesanan milik user ID 99
    db.query.mockResolvedValueOnce({ rows: [] });

    const idorRes = await agent.get('/orders/1');

    expect(idorRes.status).toBe(404);
    expect(idorRes.text).not.toContain('Korban IDOR');
    expect(idorRes.text).not.toContain('Jl. Rahasia No. 7');

    // Pastikan query memeriksa ID pesanan dan ID pemilik
    const [executedSql, params] = db.query.mock.calls[2];

    expect(executedSql).toContain(
      'WHERE o.id = $1 AND o.user_id = $2'
    );
    expect(params).toEqual([1, 2]);

    // ID tidak valid
    const badId = await agent.get('/orders/invalid');
    expect(badId.status).toBe(400);

    // Pesanan yang tidak ditemukan juga menghasilkan 404
    db.query.mockResolvedValueOnce({ rows: [] });

    const notFound = await agent.get('/orders/999');
    expect(notFound.status).toBe(404);
  });

  test('GET /orders dan GET /orders/:id redirect ke /login jika belum autentikasi', async () => {
    const listRes = await request(app).get('/orders');

    expect(listRes.status).toBe(302);
    expect(listRes.headers.location).toBe('/login');

    const detailRes = await request(app).get('/orders/1');

    expect(detailRes.status).toBe(302);
    expect(detailRes.headers.location).toBe('/login');
  });

  test('GET /orders menampilkan pesan kosong bila belum ada pesanan', async () => {
    const agent = request.agent(app);
    const passwordHash = await hashPassword('x');

    db.query.mockResolvedValueOnce({
      rows: [{
        id: 3,
        name: 'Sari',
        email: 'sari@nutech.local',
        role: 'customer',
        password_hash: passwordHash
      }]
    });

    await agent
      .post('/login')
      .type('form')
      .send({
        email: 'sari@nutech.local',
        password: 'x'
      });

    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await agent.get('/orders');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Anda belum memiliki pesanan');
  });

  test('GET /orders/:id menolak ID non-positif (400) dan meneruskan error DB pada /orders & /orders/:id (500)', async () => {
    const agent = request.agent(app);
    const passwordHash = await hashPassword('x');

    db.query.mockResolvedValueOnce({
      rows: [{
        id: 3,
        name: 'Sari',
        email: 'sari@nutech.local',
        role: 'customer',
        password_hash: passwordHash
      }]
    });

    await agent
      .post('/login')
      .type('form')
      .send({
        email: 'sari@nutech.local',
        password: 'x'
      });

    // ID tidak valid
    const zeroIdRes = await agent.get('/orders/0');
    expect(zeroIdRes.status).toBe(400);

    // Error pada daftar pesanan
    db.query.mockRejectedValueOnce(
      new Error('orders query failed')
    );

    const listErrRes = await agent.get('/orders');

    expect(listErrRes.status).toBe(500);
    expect(listErrRes.text).toContain('orders query failed');

    // Error pada detail pesanan
    db.query.mockRejectedValueOnce(
      new Error('order detail query failed')
    );

    const detailErrRes = await agent.get('/orders/1');

    expect(detailErrRes.status).toBe(500);
    expect(detailErrRes.text).toContain('order detail query failed');
  });
});