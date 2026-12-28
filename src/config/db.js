const { Pool } = require('pg');

function createPoolConfig() {
  if (process.env.DATABASE_URL) {
    return {
      connectionString: process.env.DATABASE_URL
    };
  }

  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'nutech_digital',
    user: process.env.DB_USER || 'nutech_user',
    password: process.env.DB_PASSWORD
  };
}

const pool = new Pool(createPoolConfig());

module.exports = {
  pool,
  createPoolConfig,
  query: (text, params) => pool.query(text, params)
};
