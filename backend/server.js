import app from './app.js';
import { env } from './config/env.js';

const server = app.listen(env.port, () => {
  console.log(
    `[Smart College Notebook API] listening on http://localhost:${env.port} (${env.nodeEnv})`
  );
});

const shutdown = (signal) => {
  console.log(`[Smart College Notebook API] ${signal} received, closing server...`);
  server.close(() => process.exit(0));
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
