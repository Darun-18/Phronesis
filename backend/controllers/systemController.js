import { env } from '../config/env.js';

export const getHealth = (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      service: 'smart-college-notebook-api',
      status: 'ok',
      phase: 1,
      environment: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      dependencies: {
        mysql: env.databaseConfigured ? 'configured' : 'pending_manual_setup',
        storage: env.storageProvider,
        aiService: 'planned_phase_7',
        payments: 'planned_phase_8',
      },
    },
  });
};

export const getPlatformMeta = (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      name: 'Smart College Notebook',
      tagline: 'Every student is both a learner and a contributor.',
      supportedFileTypes: ['pdf', 'ppt', 'pptx', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'txt'],
      visibilityLevels: ['PRIVATE', 'COLLEGE', 'PUBLIC', 'LINK'],
      roles: ['STUDENT', 'MODERATOR', 'COLLEGE_ADMIN', 'SUPER_ADMIN'],
      roadmapPhases: [
        { phase: 1, name: 'Project Initialisation & Foundation', status: 'active' },
        { phase: 2, name: 'MySQL, Prisma & Authentication', status: 'upcoming' },
        { phase: 3, name: 'Academic Structures & Dashboard', status: 'upcoming' },
        { phase: 4, name: 'Personal Notebook & Document Viewer', status: 'upcoming' },
        { phase: 5, name: 'Shared Academic Library & Versioning', status: 'upcoming' },
        { phase: 6, name: 'Collaboration, Ratings & Moderation', status: 'upcoming' },
        { phase: 7, name: 'FastAPI & Gemini AI Study Assistant', status: 'upcoming' },
        { phase: 8, name: 'Subscriptions, Credits & Razorpay', status: 'upcoming' },
        { phase: 9, name: 'Security, Performance & Deployment', status: 'upcoming' },
      ],
    },
  });
};
