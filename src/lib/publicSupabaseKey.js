import { Buffer } from 'node:buffer';

export function isPublicSupabaseKey(key) {
  if (typeof key !== 'string') return false;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;

  const parts = key.split('.');
  if (parts.length !== 3) return false;

  try {
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return claims.role === 'anon';
  } catch {
    return false;
  }
}
