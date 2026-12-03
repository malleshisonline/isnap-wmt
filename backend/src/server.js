import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/db.js';

const startServer = async () => {
  try {
    const [connection] = await prisma.$queryRaw`SELECT current_database()`;
    console.log('Database connected successfully', connection.current_database);

    const server = app.listen(env.port, () => {
      console.log(`Server running on http://localhost:${env.port} (${env.nodeEnv})`);
    });

    const shutdown = (signal) => {
      console.log(`${signal} received, shutting down...`);
      server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    process.on('unhandledRejection', (reason) => {
      console.error('Unhandled rejection:', reason);
      server.close(() => process.exit(1));
    });
  } catch (error) {
    console.error('Database connection failed:', error.message);
    await prisma.$disconnect();
    process.exit(1);
  }
};

startServer();