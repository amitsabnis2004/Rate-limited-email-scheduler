import app from './app';
import { env } from './config/env';

const server = app.listen(env.PORT, () => {
  console.log(`=========================================`);
  console.log(` Outbox Email Scheduler Backend Service`);
  console.log(` Server listening on port: ${env.PORT}`);
  console.log(` Health check: http://localhost:${env.PORT}/api/health`);
  console.log(`=========================================`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
  });
});
