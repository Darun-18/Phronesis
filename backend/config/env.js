
import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config();

const parsePort = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);

  if (
    Number.isNaN(parsed) ||
    parsed < 1 ||
    parsed > 65535
  ) {
    return fallback;
  }

  return parsed;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const databaseUrl = process.env.DATABASE_URL || '';

export const env = {
  // Application
  nodeEnv,
  isProduction,
  port: parsePort(process.env.PORT, 5000),

  // Frontend
  clientOrigin:
    process.env.CLIENT_ORIGIN || 'http://localhost:5173',

  // Database
  databaseUrl,
  databaseConfigured: Boolean(
    databaseUrl &&
    !databaseUrl.includes('USER:PASSWORD') &&
    !databaseUrl.includes('DATABASE_NAME')
  ),

  // Authentication
  jwtSecret:
    process.env.JWT_SECRET ||
    (isProduction ? '' : 'dev-only-jwt-secret-change-me'),

  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  // Keep the existing cookie name to preserve compatibility
  // with existing authentication cookies.
  cookieName: 'scn_session',

  // File storage
  storageProvider: process.env.STORAGE_PROVIDER || 'local',

  localStorageDir: path.resolve(
    process.cwd(),
    process.env.LOCAL_STORAGE_DIR || './storage'
  ),

  // S3 storage
  s3Endpoint: process.env.S3_ENDPOINT || '',
  s3Region: process.env.S3_REGION || 'auto',
  s3Bucket: process.env.S3_BUCKET || '',
  s3AccessKeyId: process.env.S3_ACCESS_KEY_ID || '',
  s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',

  // SMTP email
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: parsePort(process.env.SMTP_PORT, 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',

  // Resend email
  resendApiKey: process.env.RESEND_API_KEY || '',
  emailFrom:
    process.env.EMAIL_FROM || 'onboarding@resend.dev',

  // AI service
  aiServiceUrl:
    process.env.AI_SERVICE_URL || 'http://localhost:8000',

  aiServiceSecret:
    process.env.AI_SERVICE_SHARED_SECRET ||
    (isProduction ? '' : 'dev-ai-shared-secret'),

  // Razorpay payments
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret:
    process.env.RAZORPAY_WEBHOOK_SECRET || '',
};
