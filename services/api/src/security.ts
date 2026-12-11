import crypto from 'node:crypto';
import {
  authorize,
  type ActorSession,
  type AuthorizationContext,
  type PermissionAction,
  type ResourceDomain,
  type RoleId,
} from './rbacPolicy.js';

const DEV_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  return process.env.FLOCKORA_JWT_SECRET || DEV_EPHEMERAL_SECRET;
}

export function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): string {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const existing = Buffer.from(keyHex, 'hex');
  if (derived.length !== existing.length) return false;
  return crypto.timingSafeEqual(derived, existing);
}

export interface JwtClaims {
  sub: string;
  email: string;
  fullName: string;
  activeRoleId: RoleId;
  approvedRoleIds: RoleId[];
  organizationId?: string;
  ownedFarmIds: string[];
  assignedFarmIds: string[];
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signJwt(claims: Omit<JwtClaims, 'exp'>, ttlSeconds = 3600 * 8): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({ ...claims, exp: Math.floor(Date.now() / 1000) + ttlSeconds }),
  );
  const sig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export function verifyJwt(token: string): JwtClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts as [string, string, string];
  const expectedSig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as JwtClaims;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function evaluateServerPermission(
  actor: ActorSession | null,
  action: PermissionAction,
  resource: ResourceDomain,
  scope?: AuthorizationContext,
) {
  return authorize(actor, action, resource, scope);
}
