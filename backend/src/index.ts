import app from './app';
import { env } from './config/env';
import { startEmailWorker, stopEmailWorker } from './workers/email.worker';
import { elasticsearchService } from './services/elasticsearch.service';

// Initialize Elasticsearch index and start BullMQ worker
elasticsearchService.initEmailIndex().catch((err) => {
  console.warn('[Elasticsearch] Init index warning on startup:', err.message);
});
const worker = startEmailWorker();

const server = app.listen(env.PORT, () => {
  console.log(`=========================================`);
  console.log(` ReachInbox Email Scheduler Backend Service`);
  console.log(` Server listening on port: ${env.PORT}`);
  console.log(` Health check:  http://localhost:${env.PORT}/api/health`);
  console.log(` Bull-Board UI: http://localhost:${env.PORT}/admin/queues`);
  console.log(`=========================================`);
});

const gracefulShutdown = async (signal: string) => {
  console.log(`\n[Server] ${signal} signal received: closing HTTP server and BullMQ worker`);
  await stopEmailWorker();
  server.close(() => {
    console.log('[Server] HTTP server closed gracefully');
    process.exit(0);
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
