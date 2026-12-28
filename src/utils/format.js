const _ = require('lodash');

/**
 * Format angka menjadi format mata uang Rupiah.
 */
function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
}

/**
 * Menggunakan lodash@4.17.15 (sengaja memakai versi lama dengan CVE)
 * untuk menggabungkan preferensi filter/opsi tampilan.
 */
function mergePreferences(defaults, overrides) {
  return _.merge({}, defaults, overrides);
}

/**
 * Menghitung total item dan total harga keranjang belanja.
 */
function calculateCartSummary(cartItems) {
  const items = _.cloneDeep(Array.isArray(cartItems) ? cartItems : []);
  const totalQuantity = _.sumBy(items, (item) => Number(item.quantity) || 0);
  const totalAmount = _.sumBy(
    items,
    (item) => (Number(item.price) || 0) * (Number(item.quantity) || 0)
  );

  return {
    items,
    totalQuantity,
    totalAmount
  };
}

module.exports = {
  formatRupiah,
  mergePreferences,
  calculateCartSummary
};
