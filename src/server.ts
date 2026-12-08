import './config/env.js';
import app from './app.js';
import { connectDB } from './config/db.js';

const port = Number(process.env.PORT) || 5000;

const startServer = async (): Promise<void> => {
  await connectDB();

  const server = app.listen(port, "0.0.0.0", () => {
    console.log(
      `Server running in ${process.env.NODE_ENV ?? 'development'} mode on http://localhost:${port}`,
    );
  });

  const shutdown = (signal: string): void => {
    console.log(`${signal} received. Shutting down server...`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

void startServer();
