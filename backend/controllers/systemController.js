import { env } from '../config/env.js';

export const getHealth = (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      service: 'smart-college-notebook-api',
      status: 'ok',
      phase: 9,
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        mysql: env.databaseConfigured ? 'configured' : 'pending_manual_setup',
        storage: env.storageProvider,
        aiService: env.aiServiceUrl,
        payments: env.razorpayKeyId && env.razorpayKeySecret ? 'configured' : 'pending_manual_setup',
      },
    },
  });
};

export const getPlatformMeta = (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      name: 'Smart College Notebook',
      tagline: 'Every student is both a learner and a contributor.',
      supportedFileTypes: ['pdf', 'ppt', 'pptx', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'txt'],
      visibilityLevels: ['PRIVATE', 'COLLEGE', 'PUBLIC', 'LINK'],
      roles: ['STUDENT', 'MODERATOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN'],
      roadmapPhases: [
        { phase: 1, name: 'Project Initialisation & Foundation', status: 'completed' },
        { phase: 2, name: 'MySQL, Prisma & Authentication', status: 'implemented' },
        { phase: 3, name: 'Academic Structures & Dashboard', status: 'implemented' },
        { phase: 4, name: 'Personal Notebook & Document Viewer', status: 'implemented' },
        { phase: 5, name: 'Shared Academic Library & Versioning', status: 'implemented' },
        { phase: 6, name: 'Collaboration, Ratings & Moderation', status: 'implemented' },
        { phase: 7, name: 'FastAPI & Gemini AI Study Assistant', status: 'implemented' },
        { phase: 8, name: 'Subscriptions, Credits & Razorpay', status: 'implemented' },
        { phase: 9, name: 'Security, Performance & Deployment', status: 'implemented' },
      ],
    },
  });
};
