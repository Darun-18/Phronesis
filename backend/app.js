
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import { env } from './config/env.js';

import systemRoutes from './routes/systemRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import academicRoutes from './routes/academicRoutes.js';
import folderRoutes from './routes/folderRoutes.js';
import resourceRoutes from './routes/resourceRoutes.js';
import moderationRoutes from './routes/moderationRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';

import {
  errorHandler,
  notFoundHandler,
} from './middleware/errorHandler.js';

const app = express();

// Trust the reverse proxy when deployed behind one.
// Configure this according to your production hosting environment.
if (env.isProduction) {
  app.set('trust proxy', 1);
}

// Safely serialize Prisma BigInt values.
app.set('json replacer', (_key, value) =>
  typeof value === 'bigint' ? Number(value) : value
);

// Security headers.
app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: 'cross-origin',
    },
  })
);

// Cross-origin requests.
// Cross-origin requests.
const allowedOrigins = [
  'https://phronesislearn.online',
  'https://www.phronesislearn.online',
  'http://localhost:5173',
  env.clientOrigin,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header, such as server-to-server.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
// General API rate limiting.
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        message: 'Too many requests. Please try again later.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
    },
  })
);

// JSON parser.
const jsonParser = express.json({
  limit: '2mb',
});

app.use((req, res, next) => {
  // Preserve raw request bodies for Razorpay webhook verification.
  // Preserve binary upload bodies for local file uploads.
  if (
    req.path === '/api/payments/webhook' ||
    req.path.startsWith('/api/resources/local-upload/')
  ) {
    return next();
  }

  return jsonParser(req, res, next);
});

// URL-encoded form data.
app.use(
  express.urlencoded({
    extended: true,
    limit: '2mb',
  })
);

// Cookie parsing.
app.use(cookieParser());

// API root.
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    name: 'Phronesis',
    tagline: 'Knowledge with Purpose.',
    message:
      'Phronesis API is running. Check /api/health or /api/meta.',
  });
});

// System routes.
app.use('/api', systemRoutes);

// Authentication.
app.use('/api/auth', authRoutes);

// User profile, dashboard and notifications.
app.use('/api/users', userRoutes);

// Public academic hierarchy and academic management routes.
app.use('/api', academicRoutes);

// Folder management.
app.use('/api/folders', folderRoutes);

// Resource uploads, downloads and library.
app.use('/api/resources', resourceRoutes);

// Moderation.
app.use('/api/moderation', moderationRoutes);

// Administration.
app.use('/api/admin', adminRoutes);

// AI functionality.
app.use('/api/ai', aiRoutes);

// Subscriptions.
app.use('/api/subscriptions', subscriptionRoutes);

// Payments and Razorpay webhooks.
app.use('/api/payments', paymentRoutes);

// Handle unknown routes.
app.use(notFoundHandler);

// Centralized error handling.
app.use(errorHandler);

export default app;
