const crypto = require('crypto');

/**
 * SENGAJA RENTAN (CWE-328 / OWASP A02:2021 Cryptographic Failures):
 * Menggunakan MD5 tanpa salt untuk hashing password.
 */
function hashPasswordMD5(password) {
  return crypto.createHash('md5').update(String(password)).digest('hex');
}

module.exports = {
  hashPasswordMD5
};
