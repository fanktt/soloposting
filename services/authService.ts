import type { Account, StoredAuth, AuthStartResponse } from '../types/auth';

const STORAGE_KEY = 'auth';
let authCancelled = false;

export function normalizeInstanceUrl(url: string): string {
  return url
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}
