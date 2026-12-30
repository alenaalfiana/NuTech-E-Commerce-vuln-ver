const {
  hashPassword,
  verifyPassword
} = require('../src/utils/crypto');
const { formatRupiah, mergePreferences, calculateCartSummary } = require('../src/utils/format');
const { createPoolConfig } = require('../src/config/db');

describe('Utilitas Kripto & Format', () => {
  test('hashPassword menghasilkan hash bcrypt yang valid', async () => {
      const password = 'password-dummy';
      const hash = await hashPassword(password);

      expect(hash).toMatch(/^\$2[aby]\$\d{2}\$/);
      expect(hash).not.toBe(password);
    });

    test('hashPassword menghasilkan hash berbeda untuk password yang sama karena salt', async () => {
      const password = 'password-dummy';

      const hash1 = await hashPassword(password);
      const hash2 = await hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });

    test('verifyPassword memverifikasi password yang benar', async () => {
      const password = 'password-dummy';
      const hash = await hashPassword(password);

      await expect(verifyPassword(password, hash)).resolves.toBe(true);
    });

    test('verifyPassword menolak password yang salah', async () => {
      const hash = await hashPassword('password-dummy');

      await expect(
        verifyPassword('password-salah', hash)
      ).resolves.toBe(false);
    });

  test('formatRupiah memformat angka menjadi string Rupiah', () => {
    expect(formatRupiah(1250000)).toMatch(/^Rp\s1\.250\.000$/);
    expect(formatRupiah(null)).toBe('Rp 0');
  });

  test('mergePreferences menggabungkan preferensi default dan override', () => {
    const merged = mergePreferences({ sort: 'id_asc', limit: 10 }, { sort: 'price_asc' });
    expect(merged).toEqual({ sort: 'price_asc', limit: 10 });
  });

  test('calculateCartSummary menghitung total kuantitas dan total harga dengan benar', () => {
    const summary = calculateCartSummary([
      { productId: 1, name: 'Laptop', price: 10000000, quantity: 1 },
      { productId: 2, name: 'Mouse', price: 250000, quantity: 2 }
    ]);
    expect(summary.totalQuantity).toBe(3);
    expect(summary.totalAmount).toBe(10500000);
    expect(summary.items).toHaveLength(2);
  });

  test('calculateCartSummary menangani input non-array dengan aman', () => {
    const summary = calculateCartSummary(null);
    expect(summary).toEqual({ items: [], totalQuantity: 0, totalAmount: 0 });
  });

  test('createPoolConfig mendukung DATABASE_URL dan variabel terpisah', () => {
    const prevUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgresql://user:pass@127.0.0.1:5432/testdb';
    expect(createPoolConfig()).toEqual({
      connectionString: 'postgresql://user:pass@127.0.0.1:5432/testdb'
    });

    delete process.env.DATABASE_URL;
    const cfg = createPoolConfig();
    expect(cfg.host).toBe(process.env.DB_HOST || '127.0.0.1');
    expect(cfg.port).toBe(5432);

    if (prevUrl) process.env.DATABASE_URL = prevUrl;
  });
});
