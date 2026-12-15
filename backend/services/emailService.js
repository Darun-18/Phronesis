import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass) {
    return null;
  }
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });
  return transporter;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const mailer = getTransporter();
  if (!mailer) {
    if (env.nodeEnv !== 'production') {
      console.log(`[DEV EMAIL] To: ${to} | Subject: ${subject}\n${text || html}`);
      return { delivered: false, devLogged: true };
    }
    throw new Error('SMTP credentials are not configured in production');
  }

  await mailer.sendMail({
    from: env.emailFrom,
    to,
    subject,
    text,
    html,
  });
  return { delivered: true };
};
