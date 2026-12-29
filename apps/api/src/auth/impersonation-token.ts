import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Compact, stateless token for admin "view as user" sessions.
 *
 * Signed with HMAC-SHA256 using `IMPERSONATION_SECRET`, so only the API can mint
 * one. The payload embeds the target's Keycloak subject and roles, so verification
 * needs no database lookup; the 30-minute expiry bounds the exposure window.
 */

export interface ImpersonationTokenPayload {
  /** Target user's Keycloak subject. */
  sub: string;
  /** Target user's platform roles (copied from the DB at start time). */
  roles: string[];
  imp: {
    /** Database user id of the admin who started the session. */
    adminId: string;
    /** Database user id of the impersonated user. */
    targetId: string;
  };
  /** Expiry, seconds since the Unix epoch. */
  exp: number;
}

export const IMPERSONATION_TOKEN_TTL_SECONDS = 30 * 60;

function encode(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function decode(value: string): string {
  return Buffer.from(value, 'base64url').toString('utf8');
}

export function signImpersonationToken(
  secret: string,
  payload: ImpersonationTokenPayload,
): string {
  const body = encode(JSON.stringify(payload));
  const signature = createHmac('sha256', secret)
    .update(body)
    .digest('base64url');
  return `${body}.${signature}`;
}

export function verifyImpersonationToken(
  secret: string,
  token: string,
): ImpersonationTokenPayload | null {
  const separator = token.indexOf('.');
  if (separator <= 0) {
    return null;
  }
  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!body || !signature) {
    return null;
  }

  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const actual = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    actual.length !== expectedBuffer.length ||
    !timingSafeEqual(actual, expectedBuffer)
  ) {
    return null;
  }

  let payload: ImpersonationTokenPayload;
  try {
    payload = JSON.parse(decode(body)) as ImpersonationTokenPayload;
  } catch {
    return null;
  }

  if (
    typeof payload.sub !== 'string' ||
    !Array.isArray(payload.roles) ||
    !payload.imp ||
    typeof payload.imp.adminId !== 'string' ||
    typeof payload.imp.targetId !== 'string' ||
    typeof payload.exp !== 'number' ||
    payload.exp * 1000 <= Date.now()
  ) {
    return null;
  }

  return payload;
}
