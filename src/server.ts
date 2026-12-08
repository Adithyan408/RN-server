import './config/env.js';
import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './config/db.js';
import { closeRedis, connectRedis } from './config/redis.js';

const port = Number(process.env.PORT) || 5000;

const startServer = async (): Promise<void> => {
  await connectDB();
  await connectRedis();

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(
      `Server running in ${process.env.NODE_ENV ?? 'development'} mode on http://localhost:${port}`,
    );
  });

  let isShuttingDown = false;

  const shutdown = (signal: string): void => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log(`${signal} received. Shutting down server...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Forced server shutdown after timeout.');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close(() => {
      void (async () => {
        await closeRedis();
        await mongoose.connection.close();
        clearTimeout(forceExitTimer);
        process.exit(0);
      })().catch((err: unknown) => {
        console.error('Error during graceful shutdown:', err);
        process.exit(1);
      });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

void startServer().catch((err: unknown) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
