import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/db.js';
import { startEmailWorker } from '../src/jobs/email.worker.js';
import { startBillingWorker } from './jobs/billing.worker.js';
import { startNotificationWorker } from './jobs/notification.worker.js';
import { startPaymentWorker } from './jobs/payment.worker.js';
import { startRepeatingTasksWorker } from './jobs/repeating-tasks.worker.js';

let server;

async function startServer() {
  // Check the database before accepting requests, so a bad DATABASE_URL fails fast
  try {
    const result = await prisma.$queryRaw`SELECT current_database()`;
    console.log('Database connected:', result[0].current_database);
  } catch (error) {
    console.error('Database connection failed:', error.message);
    await prisma.$disconnect();
    process.exit(1);
  }
  startEmailWorker()
  startPaymentWorker();
  startBillingWorker();
  startNotificationWorker();
  startRepeatingTasksWorker();

  server = app.listen(env.port, () => {
    console.log(`Server running on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

const shutdown = (signal) => {
  console.log(`${signal} received, shutting down...`);
  if (!server) {
    prisma.$disconnect().finally(() => process.exit(0));
    return;
  }
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
  if (server) server.close(() => process.exit(1));
  else process.exit(1);
});

startServer();