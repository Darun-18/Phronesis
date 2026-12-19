
import { prisma } from '../config/prisma.js';

export const getHealth = async (_req, res) => {
  let database = 'disconnected';

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'connected';
  } catch {
    database = 'disconnected';
  }

  const healthy = database === 'connected';

  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    service: 'phronesis-api',
    name: 'Phronesis',
    status: healthy ? 'ok' : 'degraded',
    dependencies: {
      database,
    },
  });
};

export const getPlatformMeta = async (_req, res) => {
  return res.status(200).json({
    success: true,
    name: 'Phronesis',
    tagline: 'Knowledge with Purpose.',
    description:
      'An academic learning and knowledge management platform for students.',
    version: '1.0.0',
    features: {
      personalNotebook: true,
      academicLibrary: true,
      resourceSharing: true,
      aiAssistant: true,
      flashcards: true,
      examPreparation: true,
      subscriptions: true,
    },
    roadmap: [
      {
        phase: 1,
        name: 'Platform Foundation',
        status: 'implemented',
      },
      {
        phase: 2,
        name: 'Academic Management',
        status: 'implemented',
      },
      {
        phase: 3,
        name: 'Authentication',
        status: 'implemented',
      },
      {
        phase: 4,
        name: 'Personal Notebook',
        status: 'implemented',
      },
      {
        phase: 5,
        name: 'Academic Library',
        status: 'implemented',
      },
      {
        phase: 6,
        name: 'Document Management',
        status: 'implemented',
      },
      {
        phase: 7,
        name: 'AI Study Tools',
        status: 'in_progress',
      },
      {
        phase: 8,
        name: 'Subscriptions and Payments',
        status: 'in_progress',
      },
      {
        phase: 9,
        name: 'Security and Production Deployment',
        status: 'pending',
      },
    ],
  });
};
