import nodemailer from 'nodemailer';

import { env } from '../config/env';

export interface EmailDeliveryResult {
  configured: boolean;
  sent: boolean;
}

export function isEmailConfigured(): boolean {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
}

export async function sendPasswordResetEmail(
  toEmail: string,
  resetToken: string
): Promise<EmailDeliveryResult> {
  if (!isEmailConfigured()) {
    return { configured: false, sent: false };
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });

  const resetLink = `${env.appResetUrl}?token=${encodeURIComponent(resetToken)}`;

  await transporter.sendMail({
    from: env.smtpFrom,
    to: toEmail,
    subject: 'OBITO AI – Password Recovery',
    text: `You requested a password reset for OBITO AI – THE SHINOBI ACADEMY.\n\nUse this link within 15 minutes:\n${resetLink}\n\nOr enter this token in the app:\n${resetToken}`,
    html: `<p>You requested a password reset for <strong>OBITO AI – THE SHINOBI ACADEMY</strong>.</p><p>This link expires in 15 minutes and can only be used once:</p><p><a href="${resetLink}">${resetLink}</a></p><p>Reset token: <code>${resetToken}</code></p>`,
  });

  return { configured: true, sent: true };
}

export async function sendPasswordResetOtpEmail(
  toEmail: string,
  otpCode: string
): Promise<EmailDeliveryResult> {
  if (!isEmailConfigured()) {
    return { configured: false, sent: false };
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
  });

  await transporter.sendMail({
    from: env.smtpFrom,
    to: toEmail,
    subject: 'OBITO AI — Your Password Reset Verification Code',
    text: [
      'OBITO AI — THE SHINOBI ACADEMY',
      '',
      `Your 6-digit password reset verification code is: ${otpCode}`,
      '',
      'This code expires in 5 minutes and can only be used once.',
      'Security Warning: Never share this code with anyone. OBITO AI staff will never ask for your verification code.',
    ].join('\n'),
    html: `
      <div style="background:#08070D;color:#F9FAFB;font-family:Arial,sans-serif;padding:24px;border-radius:12px;border:1px solid #4C1D3D;max-width:480px;margin:0 auto;">
        <h2 style="color:#EF4444;margin:0 0 8px 0;letter-spacing:1px;">OBITO AI — THE SHINOBI ACADEMY</h2>
        <p style="color:#D1D5DB;font-size:14px;margin:0 0 18px 0;">Use this verification code to reset your password:</p>
        <div style="background:#160F24;border:1px solid #DC2626;border-radius:10px;padding:16px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:10px;color:#FFFFFF;">
          ${otpCode}
        </div>
        <p style="color:#9CA3AF;font-size:12px;margin:18px 0 6px 0;">This code expires in <strong>5 minutes</strong> and can only be used once.</p>
        <p style="color:#FCA5A5;font-size:12px;margin:0;">Security warning: Do not share this code with anyone.</p>
      </div>
    `,
  });

  return { configured: true, sent: true };
}
