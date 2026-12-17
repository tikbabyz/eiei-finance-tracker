import crypto from 'node:crypto';

export const SESSION_COOKIE_NAME = 'cpk_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export class AuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthConfigError';
  }
}

interface SessionPayload {
  v: 1;
  iat: number;
  exp: number;
}

interface RateLimitEntry {
  attempts: number;
  windowStartedAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
}

type GlobalWithRateLimit = typeof globalThis & {
  __cpkLoginRateLimitStore?: Map<string, RateLimitEntry>;
};

const globalForAuth = globalThis as GlobalWithRateLimit;
const rateLimitStore: Map<string, RateLimitEntry> =
  globalForAuth.__cpkLoginRateLimitStore ??
  (globalForAuth.__cpkLoginRateLimitStore = new Map<string, RateLimitEntry>());

export function isAuthConfigured(): boolean {
  return Boolean(process.env.APP_PASSCODE && process.env.APP_PASSCODE.trim().length > 0);
}

export function getConfiguredPasscode(): string {
  return (process.env.APP_PASSCODE ?? '').trim();
}

export function isAuthMisconfigured(): boolean {
  return (
    isAuthConfigured() &&
    process.env.NODE_ENV === 'production' &&
    (process.env.AUTH_SECRET ?? '').trim().length === 0
  );
}

export function getAuthSecret(): string {
  const envSecret = (process.env.AUTH_SECRET ?? '').trim();
  if (envSecret.length > 0) {
    return envSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    if (isAuthConfigured()) {
      throw new AuthConfigError(
        'AUTH_SECRET must be configured in production when APP_PASSCODE is enabled.'
      );
    }
    return '';
  }

  // Deterministic dev-only fallback so local testing works with just APP_PASSCODE
  const devSeed = getConfiguredPasscode() || 'cpk-local-dev';
  return crypto.createHash('sha256').update(`cpk-dev-secret:${devSeed}`, 'utf8').digest('hex');
}

/**
 * Compares candidate passcode against expected passcode using SHA-256 + timingSafeEqual.
 */
export function verifyPasscode(candidate: string, expected?: string): boolean {
  const target = expected !== undefined ? expected : getConfiguredPasscode();
  if (typeof candidate !== 'string' || typeof target !== 'string') {
    return false;
  }
  if (candidate.length === 0 || target.length === 0) {
    return false;
  }

  const candidateDigest = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const expectedDigest = crypto.createHash('sha256').update(target, 'utf8').digest();
  return crypto.timingSafeEqual(candidateDigest, expectedDigest);
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(encodedPayload, 'utf8')
    .digest('base64url');
}

/**
 * Creates an HMAC-SHA256 signed session token: `<base64url-json>.<base64url-sig>`.
 */
export function createSessionToken(secret?: string, nowMs: number = Date.now()): string {
  const signingKey = secret !== undefined ? secret : getAuthSecret();
  if (!signingKey) {
    throw new AuthConfigError('Cannot create session token without an auth secret.');
  }

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + SESSION_TTL_SECONDS;
  const payload: SessionPayload = { v: 1, iat, exp };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload, signingKey);
  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies a signed session token's HMAC signature (timing-safe) and expiration.
 */
export function verifySessionToken(
  token: string | undefined,
  secret?: string,
  nowMs: number = Date.now()
): boolean {
  if (!token || typeof token !== 'string') {
    return false;
  }

  let signingKey: string;
  try {
    signingKey = secret !== undefined ? secret : getAuthSecret();
  } catch {
    return false;
  }

  if (!signingKey) {
    return false;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return false;
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return false;
  }

  const expectedSig = signPayload(encodedPayload, signingKey);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return false;
  }

  try {
    const rawJson = Buffer.from(encodedPayload, 'base64url').toString('utf8');
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return false;
    }

    const candidate = parsed as Partial<SessionPayload>;
    if (
      candidate.v !== 1 ||
      typeof candidate.iat !== 'number' ||
      typeof candidate.exp !== 'number' ||
      !Number.isFinite(candidate.iat) ||
      !Number.isFinite(candidate.exp)
    ) {
      return false;
    }

    const nowSec = Math.floor(nowMs / 1000);
    if (candidate.exp <= nowSec) {
      return false;
    }
    if (candidate.iat > nowSec + 60) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

function normalizeRateLimitKey(key: string): string {
  const trimmed = key.trim();
  return trimmed.length > 0 ? trimmed : 'unknown';
}

function pruneExpiredEntries(nowMs: number): void {
  if (rateLimitStore.size < 500) return;
  for (const [k, entry] of rateLimitStore.entries()) {
    if (nowMs - entry.windowStartedAt >= LOGIN_WINDOW_MS) {
      rateLimitStore.delete(k);
    }
  }
}

export function checkLoginRateLimit(key: string, nowMs: number = Date.now()): RateLimitResult {
  const normalized = normalizeRateLimitKey(key);
  const entry = rateLimitStore.get(normalized);

  if (!entry || nowMs - entry.windowStartedAt >= LOGIN_WINDOW_MS) {
    if (entry) {
      rateLimitStore.delete(normalized);
    }
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remainingAttempts: LOGIN_MAX_ATTEMPTS,
    };
  }

  if (entry.attempts >= LOGIN_MAX_ATTEMPTS) {
    const remainingMs = LOGIN_WINDOW_MS - (nowMs - entry.windowStartedAt);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
      remainingAttempts: 0,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, LOGIN_MAX_ATTEMPTS - entry.attempts),
  };
}

export function recordFailedLogin(key: string, nowMs: number = Date.now()): RateLimitResult {
  const normalized = normalizeRateLimitKey(key);
  pruneExpiredEntries(nowMs);

  const existing = rateLimitStore.get(normalized);
  if (!existing || nowMs - existing.windowStartedAt >= LOGIN_WINDOW_MS) {
    rateLimitStore.set(normalized, { attempts: 1, windowStartedAt: nowMs });
  } else {
    existing.attempts += 1;
    rateLimitStore.set(normalized, existing);
  }

  return checkLoginRateLimit(normalized, nowMs);
}

export function clearLoginRateLimit(key: string): void {
  rateLimitStore.delete(normalizeRateLimitKey(key));
}

export function resetRateLimitStore(): void {
  rateLimitStore.clear();
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function extractClientIp(requestHeaders: Pick<Headers, 'get'>): string {
  const forwardedFor = requestHeaders.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }

  const realIp = requestHeaders.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return 'local';
}
