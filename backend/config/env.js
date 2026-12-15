import dotenv from 'dotenv';

dotenv.config();

const parsePort = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parsePort(process.env.PORT, 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databaseConfigured: Boolean(
    process.env.DATABASE_URL &&
      !process.env.DATABASE_URL.includes('USER:PASSWORD') &&
      !process.env.DATABASE_URL.includes('DATABASE_NAME')
  ),
  storageProvider: process.env.STORAGE_PROVIDER || 'local',
};
