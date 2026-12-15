import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export type AppConfig = {
  env: string;
  port: number;
  clientOrigin: string;
  db: {
    server: string;
    database: string;
    driver: string;
    trustedConnection: boolean;
    trustServerCertificate: boolean;
    connectionString: string;
  };
  jwt: {
    secret: string;
    expiresIn: string;
  };
  seed: {
    adminEmail: string;
    adminPassword: string;
    adminFirstName: string;
    adminLastName: string;
  };
};

class Config implements AppConfig {
  private static instance: Config;

  public readonly env: string;
  public readonly port: number;
  public readonly clientOrigin: string;
  public readonly db: AppConfig['db'];
  public readonly jwt: AppConfig['jwt'];
  public readonly seed: AppConfig['seed'];

  private constructor() {
    this.env = process.env.NODE_ENV || 'development';
    this.port = Number(process.env.PORT || 4000);
    this.clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

    const server = process.env.DB_SERVER || 'localhost\\SQLEXPRESS';
    const database = process.env.DB_DATABASE || 'CampusReservationDB';
    const driver = process.env.DB_DRIVER || 'ODBC Driver 17 for SQL Server';
    const trustedConnection = (process.env.DB_TRUSTED_CONNECTION || 'true').toLowerCase() === 'true';
    const trustServerCertificate = (process.env.DB_TRUST_SERVER_CERTIFICATE || 'true').toLowerCase() === 'true';

    this.db = {
      server,
      database,
      driver,
      trustedConnection,
      trustServerCertificate,
      connectionString: `Driver={${driver}};Server=${server};Database=${database};Trusted_Connection=${trustedConnection ? 'yes' : 'no'};TrustServerCertificate=${trustServerCertificate ? 'yes' : 'no'};`
    };

    this.jwt = {
      secret: process.env.JWT_SECRET || 'development-only-secret-change-me',
      expiresIn: process.env.JWT_EXPIRES_IN || '8h'
    };

    this.seed = {
      adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@campus.edu',
      adminPassword: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe!123',
      adminFirstName: process.env.SEED_ADMIN_FIRST_NAME || 'Campus',
      adminLastName: process.env.SEED_ADMIN_LAST_NAME || 'Administrator'
    };
  }

  public static getInstance(): Config {
    if (!Config.instance) {
      Config.instance = new Config();
    }
    return Config.instance;
  }
}

export const config = Config.getInstance();
