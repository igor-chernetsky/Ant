import { cookies } from 'next/headers';

/**
 * "How did you hear about us?" handoff.
 *
 * Signup may end with immediate sign-in or with email verification. In the
 * verification case the user has no access token yet, so the answer can't be
 * written to the API at signup time. Instead the BFF stores it in a short-lived
 * cookie; the very first authenticated `/me` request then persists it to the API
 * user row and clears the cookie.
 */
export const ACQUISITION_COOKIE = 'ant_acquisition';

export const ACQUISITION_SOURCES = [
  'facebook',
  'instagram',
  'google',
  'referral',
  'outreach',
  'other',
] as const;

export type AcquisitionSource = (typeof ACQUISITION_SOURCES)[number];

export function isAcquisitionSource(value: unknown): value is AcquisitionSource {
  return (
    typeof value === 'string' &&
    (ACQUISITION_SOURCES as readonly string[]).includes(value)
  );
}

export interface PendingAcquisition {
  source: AcquisitionSource;
  detail: string;
}

export async function setAcquisitionCookie(
  source: AcquisitionSource,
  detail?: string,
): Promise<void> {
  const store = await cookies();
  store.set(
    ACQUISITION_COOKIE,
    JSON.stringify({ s: source, d: detail?.trim() ?? '' }),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    },
  );
}

export async function readPendingAcquisition(): Promise<PendingAcquisition | null> {
  const store = await cookies();
  const raw = store.get(ACQUISITION_COOKIE)?.value;
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as { s?: unknown; d?: unknown };
    if (!isAcquisitionSource(parsed.s)) {
      return null;
    }
    return { source: parsed.s, detail: typeof parsed.d === 'string' ? parsed.d : '' };
  } catch {
    return null;
  }
}

export async function clearAcquisitionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(ACQUISITION_COOKIE);
}
