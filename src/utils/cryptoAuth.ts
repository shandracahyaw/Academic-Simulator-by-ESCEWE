import { LocalAuthRecord, SessionRecord } from '../types/academic';

const SESSION_STORAGE_KEY = 'ut_sim_session_v1';
const REMEMBER_PREF_KEY = 'ut_sim_remember_pref_v1';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function fallbackHash(input: string): string {
  // Deterministic non-plaintext fallback only if Web Crypto subtle is unavailable
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
}

export async function createPasswordHash(
  password: string,
  username: string
): Promise<LocalAuthRecord> {
  const saltBytes = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(saltBytes);
  } else {
    for (let i = 0; i < 16; i++) {
      saltBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const salt = bytesToHex(saltBytes);
  const iterations = 100000;

  let passwordHash = '';
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derivedBits = await window.crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    passwordHash = bytesToHex(new Uint8Array(derivedBits));
  } else {
    passwordHash = fallbackHash(`${salt}:${password}:${iterations}`);
  }

  return {
    username: username.trim(),
    passwordHash,
    salt,
    iterations,
    createdAt: new Date().toISOString(),
  };
}

export async function verifyPassword(
  password: string,
  authRecord: LocalAuthRecord
): Promise<boolean> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoder = new TextEncoder();
      const saltBytes = hexToBytes(authRecord.salt);
      const keyMaterial = await window.crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const derivedBits = await window.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes.buffer as ArrayBuffer,
          iterations: authRecord.iterations,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      const computed = bytesToHex(new Uint8Array(derivedBits));
      return constantTimeEqual(computed, authRecord.passwordHash);
    } catch {
      return false;
    }
  }

  const computedFallback = fallbackHash(
    `${authRecord.salt}:${password}:${authRecord.iterations}`
  );
  return constantTimeEqual(computedFallback, authRecord.passwordHash);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function generateSessionToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

export function saveSession(username: string, rememberMe: boolean): SessionRecord {
  const now = Date.now();
  const session: SessionRecord = {
    token: generateSessionToken(),
    username,
    rememberMe,
    createdAt: now,
    lastActiveAt: now,
  };
  try {
    localStorage.setItem(REMEMBER_PREF_KEY, rememberMe ? '1' : '0');
    if (rememberMe) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
  return session;
}

export function loadSession(autoLogoutMinutes: number): SessionRecord | null {
  try {
    const raw =
      localStorage.getItem(SESSION_STORAGE_KEY) ||
      sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as SessionRecord;
    if (!session || !session.token || !session.username) return null;

    if (autoLogoutMinutes > 0) {
      const elapsedMs = Date.now() - session.lastActiveAt;
      if (elapsedMs > autoLogoutMinutes * 60 * 1000) {
        clearSession();
        return null;
      }
    }
    return session;
  } catch {
    return null;
  }
}

export function touchSessionActivity(): void {
  try {
    const rawLocal = localStorage.getItem(SESSION_STORAGE_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal) as SessionRecord;
      parsed.lastActiveAt = Date.now();
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(parsed));
      return;
    }
    const rawSession = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as SessionRecord;
      parsed.lastActiveAt = Date.now();
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(parsed));
    }
  } catch {
    // Ignore
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function getRememberPreference(): boolean {
  try {
    return localStorage.getItem(REMEMBER_PREF_KEY) === '1';
  } catch {
    return false;
  }
}
