import { NextResponse } from 'next/server';
import { cookieOptions, googleConfig, persistentSessionMaxAge, sealSession, sendScope, sessionCookie, stateCookie } from '../../../gmail';

export async function GET(request) {
  const config = googleConfig();
  if (!config) return NextResponse.redirect(new URL('/?gmail=setup', request.url));

  function finish(status = '') {
    const response = NextResponse.redirect(new URL(status ? '/?gmail=' + status : '/', config.origin));
    response.cookies.set(stateCookie, '', cookieOptions(config, 0));
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  }

  const params = request.nextUrl.searchParams;
  const [state, verifier] = (request.cookies.get(stateCookie)?.value ?? '').split('.');
  if (!state || !verifier || params.get('state') !== state) return finish('expired');
  if (params.has('error')) return finish('cancelled');
  const code = params.get('code');
  if (!code) return finish('failed');

  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code,
        code_verifier: verifier,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!tokenResponse.ok) return finish('failed');
    const token = await tokenResponse.json();
    if (!token.scope?.split(' ').includes(sendScope)) return finish('permission');
    const maxAge = Math.min(3600, Math.floor(token.expires_in) - 30);
    if (!token.access_token || !token.refresh_token || !(maxAge > 0)) return finish('failed');

    const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + token.access_token },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!profileResponse.ok) return finish('failed');
    const profile = await profileResponse.json();
    if (!profile.email_verified || typeof profile.email !== 'string') return finish('failed');

    const response = finish();
    response.cookies.set(sessionCookie, sealSession(config, {
      email: profile.email,
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: Date.now() + maxAge * 1000,
    }), cookieOptions(config, persistentSessionMaxAge));
    return response;
  } catch {
    return finish('failed');
  }
}
