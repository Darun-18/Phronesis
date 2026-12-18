
import 'dotenv/config';
import { sendEmail } from './services/emailService.js';

const testEmail = async () => {
  try {
    const result = await sendEmail({
      to: process.env.SMTP_USER || 'darunsureshpdy@gmail.com',
      subject: 'Smart College Notebook - Test Email',
      text: 'Your Resend email integration is working!',
      html: '<h2>Smart College Notebook</h2><p>Your email integration is working!</p>',
    });

    console.log('SUCCESS:', result);
  } catch (error) {
    console.error('FAILED:', error.message);
  }
};

testEmail();
