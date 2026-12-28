const client = require('prom-client');

const register = new client.Registry();

client.collectDefaultMetrics({
  register,
  prefix: 'nutech_'
});

const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests received',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register]
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register]
});

const activeConnections = new client.Gauge({
  name: 'nutech_active_connections',
  help: 'Number of active HTTP requests currently being processed',
  registers: [register]
});

function metricsMiddleware(req, res, next) {
  activeConnections.inc();
  const endTimer = httpRequestDurationSeconds.startTimer();

  res.on('finish', () => {
    activeConnections.dec();
    const route = req.route ? req.baseUrl + req.route.path : req.path || 'unknown';
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode)
    };
    httpRequestsTotal.inc(labels);
    endTimer(labels);
  });

  next();
}

module.exports = {
  register,
  httpRequestsTotal,
  httpRequestDurationSeconds,
  activeConnections,
  metricsMiddleware
};
