import { createApp } from './app';
import { config } from './config';
import { database } from './database/db';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`Backend listening on http://localhost:${config.port}`);
  console.log(`API docs: http://localhost:${config.port}/api/docs`);
});

database
  .getPool()
  .then(() => console.log(`Connected to SQL Server database ${config.db.database}`))
  .catch((error) => console.error('SQL Server connection failed:', error));

process.on('SIGINT', async () => {
  await database.close();
  server.close(() => process.exit(0));
});

process.on('SIGTERM', async () => {
  await database.close();
  server.close(() => process.exit(0));
});
