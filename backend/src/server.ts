import { createApp } from './app';
import { config } from './config/AppConfig(SingletonDesignPattern)';
import { database } from './database/DatabaseManager(SingletonDesignPattern)';
import { startScheduler } from './jobs/scheduler';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`Backend listening on http://localhost:${config.port}`);
  console.log(`API docs: http://localhost:${config.port}/api/docs`);
});

let stopScheduler: () => void = () => undefined;

database
  .getPool()
  .then(() => {
    console.log(`Connected to SQL Server database ${config.db.database}`);
    stopScheduler = startScheduler();
  })
  .catch((error) => console.error('SQL Server connection failed:', error));

process.on('SIGINT', async () => {
  stopScheduler();
  await database.close();
  server.close(() => process.exit(0));
});

process.on('SIGTERM', async () => {
  stopScheduler();
  await database.close();
  server.close(() => process.exit(0));
});
