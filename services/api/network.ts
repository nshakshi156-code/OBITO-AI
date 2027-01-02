const configured = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const hosted = 'https://obito-ai.onrender.com/api';
export const API_BASE_URL = configured && (__DEV__ || /^https:\/\//i.test(configured))
  && !/^https?:\/\/(localhost|127\.0\.0\.1|api\.example\.com)(?:[:/]|$)/i.test(configured)
  ? configured : hosted;

export async function fetchWithTimeout(url: string, options: RequestInit, ms = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (controller.signal.aborted) throw new TypeError('Request timed out. Check your connection and retry.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
