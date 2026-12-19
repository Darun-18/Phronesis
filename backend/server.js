
import app from './app.js';
import { env } from './config/env.js';
import {
  startDocumentProcessingWorker,
  stopDocumentProcessingWorker,
} from './services/documentProcessingWorker.js';

const server = app.listen(env.port, () => {
  console.info(
    `[Phronesis API] Server running on http://localhost:${env.port}`
  );

  startDocumentProcessingWorker();
});

let shuttingDown = false;

const shutdown = (signal) => {
  if (shuttingDown) return;

  shuttingDown = true;

  console.info(`[Phronesis API] ${signal} received. Shutting down...`);

  stopDocumentProcessingWorker();

  server.close((error) => {
    if (error) {
      console.error('[Phronesis API] Shutdown error:', error);
      process.exit(1);
    }

    console.info('[Phronesis API] Server closed.');
    process.exit(0);
  });

  // Prevent the process from hanging indefinitely.
  setTimeout(() => {
    console.error('[Phronesis API] Forced shutdown.');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[Phronesis API] Unhandled rejection:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[Phronesis API] Uncaught exception:', error);
  shutdown('UNCAUGHT_EXCEPTION');
});
