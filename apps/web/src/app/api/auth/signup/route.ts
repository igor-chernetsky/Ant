import { NextResponse } from 'next/server';
import { createKeycloakUser } from '@/lib/auth-keycloak-admin';
import {
  exchangePasswordCredentials,
  persistAndApplyAuthCookies,
} from '@/lib/auth-tokens';
import { tagGuestProjectsWithEmail } from '@/lib/guest-project';
import {
  isAcquisitionSource,
  setAcquisitionCookie,
  type AcquisitionSource,
} from '@/lib/acquisition';

export const dynamic = 'force-dynamic';

interface SignupBody {
  email?: string;
  password?: string;
  displayName?: string;
  roles?: string[];
  acquisitionSource?: string;
  acquisitionSourceDetail?: string;
}

export async function POST(request: Request) {
  let body: SignupBody;
  try {
    body = (await request.json()) as SignupBody;
  } catch {
    return NextResponse.json({ message: 'Invalid request body' }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();
  const password = body.password;
  const displayName = body.displayName?.trim();
  const roles = Array.isArray(body.roles) ? body.roles : ['client'];
  const acquisitionSource: AcquisitionSource | null = isAcquisitionSource(
    body.acquisitionSource,
  )
    ? body.acquisitionSource
    : null;
  const acquisitionDetail = body.acquisitionSourceDetail?.trim() || undefined;

  if (!email || !password) {
    return NextResponse.json(
      { message: 'Email and password are required' },
      { status: 400 },
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { message: 'Password must be at least 8 characters' },
      { status: 400 },
    );
  }

  // A guest draft in this browser gets tied to the address being registered, so
  // it can be found again after confirmation — even from another device. Tagged
  // before creating the account: the tag is harmless if signup fails, and losing
  // it after a successful signup would lose the project.
  await tagGuestProjectsWithEmail(email);

  const created = await createKeycloakUser({
    email,
    password,
    displayName,
    roles,
  });

  if (!created.ok) {
    return NextResponse.json(
      { message: created.message },
      { status: created.status },
    );
  }

  if (created.verifyEmail) {
    if (acquisitionSource) {
      await setAcquisitionCookie(acquisitionSource, acquisitionDetail);
    }
    return NextResponse.json(
      {
        ok: true,
        signedIn: false,
        verifyEmail: true,
        message:
          'Account created. Check your email and click the verification link before signing in.',
      },
      { status: 201 },
    );
  }

  const result = await exchangePasswordCredentials(email, password);
  if (!result.ok) {
    if (acquisitionSource) {
      await setAcquisitionCookie(acquisitionSource, acquisitionDetail);
    }
    console.error(
      '[auth/signup] User created but token exchange failed:',
      result.error,
      result.description ?? '',
    );
    return NextResponse.json(
      {
        ok: true,
        signedIn: false,
        verifyEmail: false,
        message:
          'Account created, but automatic sign-in failed. Try signing in with your email and password.',
        code: result.error,
        detail: result.description,
      },
      { status: 201 },
    );
  }

  if (acquisitionSource) {
    await setAcquisitionCookie(acquisitionSource, acquisitionDetail);
  }

  const response = NextResponse.json(
    { ok: true, signedIn: true, verifyEmail: false },
    { status: 201 },
  );
  await persistAndApplyAuthCookies(result.tokens, response);
  return response;
}
