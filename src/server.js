require('dotenv').config();
const { createApp } = require('./app');

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);

const app = createApp();

app.listen(port, host, () => {
  console.log(`NuTech Digital berjalan di http://${host}:${port}`);
});
