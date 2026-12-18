
import { Resend } from 'resend';
import { env } from '../config/env.js';

let resendClient = null;

const getResendClient = () => {
  if (!env.resendApiKey) {
    throw new Error('RESEND_API_KEY is missing from backend/.env');
  }

  if (!resendClient) {
    resendClient = new Resend(env.resendApiKey);
  }

  return resendClient;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const resend = getResendClient();

  const { data, error } = await resend.emails.send({
    from: env.emailFrom,
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    text,
  });

  if (error) {
    console.error('Resend email error:', error);
    throw new Error(error.message || 'Email delivery failed');
  }

  console.log('Email accepted by Resend:', {
    to,
    messageId: data?.id,
  });

  return {
    delivered: true,
    messageId: data?.id,
  };
};
