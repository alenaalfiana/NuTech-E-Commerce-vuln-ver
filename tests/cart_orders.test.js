const request = require('supertest');

jest.mock('../src/config/db', () => ({
  query: jest.fn(),
  pool: { end: jest.fn() },
  createPoolConfig: jest.fn()
}));

const db = require('../src/config/db');
const { createApp } = require('../src/app');

describe('Rute Keranjang, Checkout & Pesanan (termasuk IDOR)', () => {
  let app;

  beforeEach(() => {
    jest.clearAllMocks();
    app = createApp();
  });

  test('Alur keranjang: tambah, update, dan hapus item', async () => {
    const agent = request.agent(app);

    db.query.mockResolvedValueOnce({
      rows: [{ id: 1, name: 'NuTech Mouse', price: 275000, stock: 20 }]
    });

    const addRes = await agent
      .post('/cart/add')
      .type('form')
      .send({ productId: 1, quantity: 2 });
    expect(addRes.status).toBe(302);

    const cartRes = await agent.get('/cart');
    expect(cartRes.status).toBe(200);
    expect(cartRes.text).toContain('NuTech Mouse');

    await agent.post('/cart/update').type('form').send({ productId: 1, quantity: 3 });
    const updatedRes = await agent.get('/cart');
    expect(updatedRes.text).toContain('Total Item: <strong>3</strong>');

    await agent.post('/cart/remove').type('form').send({ productId: 1 });
    const emptyRes = await agent.get('/cart');
    expect(emptyRes.text).toContain('Keranjang belanja Anda masih kosong');
  });

  test('POST /cart/add mengembalikan 404 jika produk tidak ada', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).post('/cart/add').type('form').send({ productId: 999 });
    expect(res.status).toBe(404);
  });

  test('POST /checkout memerlukan login dan memproses pesanan saat sudah login', async () => {
    const unauthRes = await request(app).post('/checkout').type('form').send({});
    expect(unauthRes.status).toBe(302);
    expect(unauthRes.headers.location).toBe('/login');

    const agent = request.agent(app);

    // Login sebagai customer
    db.query.mockResolvedValueOnce({
      rows: [{ id: 2, name: 'Budi', email: 'budi@nutech.local', role: 'customer' }]
    });
    await agent.post('/login').type('form').send({ email: 'budi@nutech.local', password: 'x' });

    // Checkout keranjang kosong -> 400
    const emptyCheckout = await agent
      .post('/checkout')
      .type('form')
      .send({ recipient_name: 'Budi', shipping_address: 'Jl. Merdeka' });
    expect(emptyCheckout.status).toBe(400);

    // Tambah item ke keranjang
    db.query.mockResolvedValueOnce({
      rows: [{ id: 1, name: 'NuTech SSD', price: 1350000, stock: 10 }]
    });
    await agent.post('/cart/add').type('form').send({ productId: 1, quantity: 1 });

    // Checkout tanpa alamat -> 400
    const missingAddr = await agent
      .post('/checkout')
      .type('form')
      .send({ recipient_name: 'Budi', shipping_address: '' });
    expect(missingAddr.status).toBe(400);

    // Checkout valid
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 55 }] }) // INSERT orders
      .mockResolvedValueOnce({ rows: [] }) // INSERT order_items
      .mockResolvedValueOnce({ rows: [] }); // UPDATE products stock

    const checkoutRes = await agent
      .post('/checkout')
      .type('form')
      .send({ recipient_name: 'Budi', shipping_address: 'Jl. Sudirman No. 1' });

    expect(checkoutRes.status).toBe(302);
    expect(checkoutRes.headers.location).toBe('/orders/55');
  });

  test('GET /orders dan GET /orders/:id (mendemonstrasikan IDOR tanpa cek kepemilikan)', async () => {
    const agent = request.agent(app);

    db.query.mockResolvedValueOnce({
      rows: [{ id: 2, name: 'Budi', email: 'budi@nutech.local', role: 'customer' }]
    });
    await agent.post('/login').type('form').send({ email: 'budi@nutech.local', password: 'x' });

    db.query.mockResolvedValueOnce({
      rows: [
        {
          id: 10,
          recipient_name: 'Budi',
          shipping_address: 'Jakarta',
          total_amount: 500000,
          status: 'pending',
          created_at: new Date().toISOString()
        }
      ]
    });

    const listRes = await agent.get('/orders');
    expect(listRes.status).toBe(200);
    expect(listRes.text).toContain('#10');

    // User id=2 mengakses pesanan milik user_id=99 (IDOR berhasil)
    db.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            user_id: 99,
            recipient_name: 'Korban IDOR',
            shipping_address: 'Jl. Rahasia No. 7',
            total_amount: 12500000,
            status: 'paid',
            customer_email: 'korban@nutech.local'
          }
        ]
      })
      .mockResolvedValueOnce({
        rows: [{ product_id: 1, product_name: 'Laptop', quantity: 1, unit_price: 12500000 }]
      });

    const idorRes = await agent.get('/orders/1');
    expect(idorRes.status).toBe(200);
    expect(idorRes.text).toContain('Korban IDOR');
    expect(idorRes.text).toContain('Jl. Rahasia No. 7');

    // ID tidak valid & 404
    const badId = await agent.get('/orders/invalid');
    expect(badId.status).toBe(400);

    db.query.mockResolvedValueOnce({ rows: [] });
    const notFound = await agent.get('/orders/999');
    expect(notFound.status).toBe(404);
  });
});
