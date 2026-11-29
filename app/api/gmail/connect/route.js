import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cookieOptions, googleConfig, sendScope, stateCookie } from '../../../gmail';

export function GET(request) {
  const config = googleConfig();
  if (!config) return NextResponse.redirect(new URL('/?gmail=setup', request.url));

  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const authorize = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorize.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'openid email ' + sendScope,
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    access_type: 'offline',
    prompt: 'select_account consent',
  });

  const response = NextResponse.redirect(authorize);
  response.cookies.set(stateCookie, state + '.' + verifier, cookieOptions(config, 600));
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
