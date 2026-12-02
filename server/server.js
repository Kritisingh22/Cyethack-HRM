/* Boots the server: listen FIRST, then connect to MongoDB in the background.
 *
 * The HTTP server (and therefore GET /health and the static frontend shell,
 * index.html included) must become reachable immediately on a cold start and
 * must never wait for MongoDB. /health is a zero-DB endpoint used by uptime
 * pings to keep Render's free-tier instance from spinning down; if boot is
 * blocked on connectDB(), a cold-start ping can time out while the instance
 * is still starting, which breaks keep-alive and shows up in Lighthouse as
 * "NO_NAVSTART / page loaded too slowly".
 *
 * API routes that need the database simply return errors until MongoDB
 * connects, so the portal shell and /health stay up even when the database
 * is slow or temporarily unreachable. The connection is retried with backoff.
 */
const cfg = require('./config/env');
if (cfg.NODE_ENV === 'test') {
  throw new Error('The normal server cannot start with NODE_ENV=test.');
}
const { connectDB, mongoose } = require('./config/database');
const app = require('./app');
const { startScheduler, stopScheduler } = require('./scheduler');

const MAX_DB_ATTEMPTS = 5;
const BASE_RETRY_DELAY_MS = 3000;

// Remove credentials such as mongodb+srv://user:pass@host from any text.
const redact = (text) =>
  String(text || '').replace(/(mongodb(?:\+srv)?:\/\/)[^@/\s]+@/gi, '$1***@');

// Print a useful, secret-free description of a MongoDB error.
const describeDbError = (err) => {
  if (!err) return 'unknown error';
  const parts = [err.name || 'Error'];
  if (err.code) parts.push(`code=${err.code}`);
  if (err.codeName) parts.push(`codeName=${err.codeName}`);
  if (err.reason && err.reason.type) parts.push(`reason=${err.reason.type}`);
  parts.push(redact(err.message));
  return parts.join(' | ');
};

// Quick sanity check of the URI shape, without ever printing its value.
const checkUri = () => {
  const uri = process.env.MONGODB_URI || cfg.MONGODB_URI;
  if (!uri) return 'MONGODB_URI is not set (add it in the Render Environment tab).';
  if (!/^mongodb(\+srv)?:\/\//i.test(uri.trim())) {
    return 'MONGODB_URI must start with mongodb:// or mongodb+srv:// (check for quotes or spaces).';
  }
  if (/[<>]/.test(uri)) {
    return 'MONGODB_URI still contains a <placeholder>; put the real password in.';
  }
  return null;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let dbConnected = false;

// Connect in the background with retries. Never throws, never blocks boot.
const connectWithRetry = async () => {
  const uriProblem = checkUri();
  if (uriProblem) {
    // eslint-disable-next-line no-console
    console.error(`MongoDB config problem: ${uriProblem}`);
  }

  for (let attempt = 1; attempt <= MAX_DB_ATTEMPTS; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await connectDB();
      dbConnected = true;
      startScheduler();
      // eslint-disable-next-line no-console
      console.log('MongoDB connected; background scheduler started.');
      return;
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(
        `MongoDB connection failed (attempt ${attempt}/${MAX_DB_ATTEMPTS}): ${describeDbError(err)}`,
      );
      if (attempt === MAX_DB_ATTEMPTS) break;
      const delay = BASE_RETRY_DELAY_MS * 2 ** (attempt - 1);
      // eslint-disable-next-line no-console
      console.error(`Retrying MongoDB connection in ${Math.round(delay / 1000)}s...`);
      // eslint-disable-next-line no-await-in-loop
      await sleep(delay);
    }
  }

  // eslint-disable-next-line no-console
  console.error(
    'MongoDB still unreachable after all attempts. /health and the portal shell keep serving; '
      + 'DB-backed API routes will error. Fix MONGODB_URI / Atlas Network Access (0.0.0.0/0) and redeploy.',
  );
};

const start = async () => {
  const server = app.listen(cfg.PORT, cfg.HOST, () => {
    const { port } = server.address();
    // eslint-disable-next-line no-console
    console.log(`Cyethack HR API + portal listening on ${cfg.HOST}:${port} (${cfg.NODE_ENV})`);
  });

  server.on('error', (err) => {
    // eslint-disable-next-line no-console
    console.error('Failed to start HTTP server:', err.message);
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    // eslint-disable-next-line no-console
    console.error('Unhandled Rejection:', reason instanceof Error ? describeDbError(reason) : reason);
  });

  process.on('uncaughtException', (err) => {
    // eslint-disable-next-line no-console
    console.error('Uncaught Exception:', err);
    process.exit(1);
  });

  // Graceful shutdown
  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    // eslint-disable-next-line no-console
    console.log('Shutting down gracefully...');
    stopScheduler();
    server.close(() => {
      // eslint-disable-next-line no-console
      console.log('Server closed');
      process.exit(0);
    });
    // Force exit if connections do not drain in time.
    setTimeout(() => process.exit(0), 10000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  // Runtime connection events (after the first connect, or during retries).
  mongoose.connection.on('error', (err) => {
    // eslint-disable-next-line no-console
    console.error(`MongoDB connection error: ${describeDbError(err)}`);
  });
  mongoose.connection.on('disconnected', () => {
    if (dbConnected) {
      // eslint-disable-next-line no-console
      console.error('MongoDB disconnected; mongoose will try to reconnect.');
    }
  });

  // Fire and forget: the HTTP server never waits for MongoDB.
  connectWithRetry();
};

start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start:', err.message);
  process.exit(1);
});