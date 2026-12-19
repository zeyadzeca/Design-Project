import sql from 'mssql/msnodesqlv8';
import type { ConnectionPool, Request as SqlRequest, Transaction as SqlTransaction } from 'mssql';
import { config } from '../config/AppConfig(SingletonDesignPattern)';

export type QueryParam = string | number | boolean | Date | null;

class Database {
  private static instance: Database;
  private pool?: ConnectionPool;
  private connecting?: Promise<ConnectionPool>;

  private constructor() {}

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public async getPool(): Promise<ConnectionPool> {
    if (this.pool?.connected) {
      return this.pool;
    }
    if (!this.connecting) {
      this.connecting = sql
        .connect({
          connectionString: config.db.connectionString,
          pool: {
            max: 10,
            min: 0,
            idleTimeoutMillis: 30000
          },
          options: {
            trustedConnection: config.db.trustedConnection,
            trustServerCertificate: config.db.trustServerCertificate
          }
        } as never)
        .then((pool) => {
          this.pool = pool;
          pool.on('error', (error) => {
            console.error('SQL Server pool error', error);
          });
          return pool;
        })
        .finally(() => {
          this.connecting = undefined;
        });
    }
    return this.connecting;
  }

  public async query<T = any>(text: string, params: Record<string, QueryParam> = {}): Promise<T[]> {
    const pool = await this.getPool();
    const request = new sql.Request(pool);
    for (const [name, value] of Object.entries(params)) {
      request.input(name, value as never);
    }
    const result = await request.query<T>(text);
    return result.recordset || [];
  }

  public async transaction<T>(callback: (request: SqlRequest, createRequest: () => SqlRequest) => Promise<T>): Promise<T> {
    const pool = await this.getPool();
    const transaction = new sql.Transaction(pool) as SqlTransaction;
    await transaction.begin();
    const request = new sql.Request(transaction) as SqlRequest;
    const createRequest = () => new sql.Request(transaction) as SqlRequest;
    try {
      const value = await callback(request, createRequest);
      await transaction.commit();
      return value;
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.close();
      this.pool = undefined;
    }
  }
}

export const database = Database.getInstance();
