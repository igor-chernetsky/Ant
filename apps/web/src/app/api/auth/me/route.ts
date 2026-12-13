import { NextResponse } from 'next/server';
import { getBackendApiUrl } from '@/lib/auth-server';
import {
  clearAuthCookieStore,
  clearAuthCookies,
  getValidAccessToken,
  persistAndApplyAuthCookies,
  refreshAccessTokenAfterUnauthorized,
} from '@/lib/auth-tokens';
import {
  clearAcquisitionCookie,
  readPendingAcquisition,
} from '@/lib/acquisition';

export const dynamic = 'force-dynamic';

async function fetchProfile(accessToken: string): Promise<Response> {
  return fetch(`${getBackendApiUrl()}/v1/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });
}

/** Persist a pending "how did you hear about us" answer once the user is known. */
async function flushPendingAcquisition(accessToken: string): Promise<void> {
  const pending = await readPendingAcquisition();
  if (!pending) {
    return;
  }
  try {
    const response = await fetch(
      `${getBackendApiUrl()}/v1/me/acquisition-source`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source: pending.source,
          detail: pending.detail || undefined,
        }),
        cache: 'no-store',
      },
    );
    if (response.ok) {
      await clearAcquisitionCookie();
    }
  } catch (error) {
    console.error('[auth/me] failed to flush acquisition source:', error);
  }
}

export async function GET() {
  const auth = await getValidAccessToken();
  if (!auth.ok) {
    const response = NextResponse.json(
      { message: 'Not authenticated' },
      { status: 401 },
    );
    clearAuthCookies(response);
    await clearAuthCookieStore();
    return response;
  }

  let backendResponse: Response;
  let refreshed = auth.refreshed;

  try {
    backendResponse = await fetchProfile(auth.accessToken);
  } catch {
    return NextResponse.json(
      { message: 'Unable to reach API server' },
      { status: 502 },
    );
  }

  if (backendResponse.status === 401) {
    const retryAuth = await refreshAccessTokenAfterUnauthorized();
    if (!retryAuth.ok) {
      const response = NextResponse.json(
        { message: 'Session expired' },
        { status: 401 },
      );
      clearAuthCookies(response);
      await clearAuthCookieStore();
      return response;
    }

    refreshed = retryAuth.refreshed ?? refreshed;
    try {
      backendResponse = await fetchProfile(retryAuth.accessToken);
    } catch {
      return NextResponse.json(
        { message: 'Unable to reach API server' },
        { status: 502 },
      );
    }
  }

  if (backendResponse.status === 401) {
    const response = NextResponse.json(
      { message: 'Session expired' },
      { status: 401 },
    );
    clearAuthCookies(response);
    await clearAuthCookieStore();
    return response;
  }

  if (!backendResponse.ok) {
    const text = await backendResponse.text();
    return NextResponse.json(
      { message: text || 'Failed to load profile' },
      { status: backendResponse.status },
    );
  }

  const profile = await backendResponse.json();
  await flushPendingAcquisition(
    refreshed?.access_token ?? auth.accessToken,
  );
  const response = NextResponse.json(profile);
  if (refreshed) {
    await persistAndApplyAuthCookies(refreshed, response);
  }
  return response;
}
