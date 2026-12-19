import { database } from './DatabaseManager(SingletonDesignPattern)';

async function main() {
  const rows = await database.query<{ DatabaseName: string }>('SELECT DB_NAME() AS DatabaseName');
  console.log('SQL Server connection successful:', rows[0]?.DatabaseName);
  await database.close();
}

main().catch(async (error) => {
  console.error('SQL Server connection failed:', error);
  await database.close();
  process.exit(1);
});
