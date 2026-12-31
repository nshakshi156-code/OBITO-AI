import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/obito_ai',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:8081,http://localhost:8082')
    .split(',')
    .map((origin: string) => origin.trim())
    .filter(Boolean),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  appResetUrl: process.env.APP_RESET_URL || 'http://localhost:8082/auth/reset-password',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'OBITO AI <no-reply@obitoai.academy>',
  aiProvider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
  aiModel: process.env.AI_MODEL || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    privateKeyConfigured: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
  },
  ownerFirebaseUids: (process.env.OWNER_FIREBASE_UIDS || '')
    .split(',')
    .map((uid: string) => uid.trim())
    .filter(Boolean),
  autonomousGemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || process.env.AI_MODEL || '',
    baseUrl: (
      process.env.GEMINI_API_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta'
    ).replace(/\/+$/, ''),
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS || 20000),
  },
  // Legacy xAI/Grok config retained temporarily for backward-compatible Phase 4 tests only.
  xai: {
    apiKey: process.env.XAI_API_KEY || '',
    model: process.env.XAI_MODEL || '',
    baseUrl: (process.env.XAI_API_BASE_URL || 'https://api.x.ai/v1').replace(/\/+$/, ''),
    timeoutMs: Number(process.env.XAI_TIMEOUT_MS || 20000),
  },
};
