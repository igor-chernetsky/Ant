/**
 * Admin "view as user" (read-only) plumbing shared by the BFF proxy and the UI.
 *
 * The BFF forwards the impersonation token to the API on every proxied request;
 * the banner reads the companion name cookie to show "Viewing as …".
 */

export const IMPERSONATION_COOKIE = 'ant_impersonation';
export const IMPERSONATION_NAME_COOKIE = 'ant_impersonation_name';
export const IMPERSONATION_HEADER = 'x-ant-impersonation';

export interface ImpersonationStartResult {
  token: string;
  target: {
    id: string;
    displayName: string | null;
    email: string | null;
  };
  expiresInSeconds: number;
}

function setCookie(name: string, value: string, maxAge: number): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; samesite=lax`;
}

/** Start a read-only "view as user" session and persist its cookies. */
export async function startImpersonation(
  userId: string,
): Promise<ImpersonationStartResult> {
  const response = await fetch('/api/admin/impersonation/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  const body = (await response.json().catch(() => ({}))) as Partial<
    ImpersonationStartResult & { message?: string }
  >;
  if (!response.ok || !body.token) {
    throw new Error(body.message || 'Failed to start view-as mode');
  }

  const name =
    body.target?.displayName?.trim() ||
    body.target?.email?.trim() ||
    body.target?.id ||
    '';
  setCookie(IMPERSONATION_COOKIE, body.token, body.expiresInSeconds ?? 1800);
  setCookie(IMPERSONATION_NAME_COOKIE, name, body.expiresInSeconds ?? 1800);
  return body as ImpersonationStartResult;
}

/** End the view-as session client-side (the API token simply expires). */
export function clearImpersonation(): void {
  setCookie(IMPERSONATION_COOKIE, '', 0);
  setCookie(IMPERSONATION_NAME_COOKIE, '', 0);
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const prefix = `${name}=`;
  const entry = document.cookie
    .split('; ')
    .find((item) => item.startsWith(prefix));
  if (!entry) {
    return null;
  }
  try {
    return decodeURIComponent(entry.slice(prefix.length));
  } catch {
    return null;
  }
}

/** Display name of the user being viewed, or null when not impersonating. */
export function readImpersonationName(): string | null {
  const value = readCookie(IMPERSONATION_NAME_COOKIE);
  return value ? value : null;
}
