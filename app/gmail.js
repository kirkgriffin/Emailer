import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';

export const sendScope = 'https://www.googleapis.com/auth/gmail.send';
export const sessionCookie = 'mailer_gmail';
export const stateCookie = 'mailer_google_state';
// Browsers cap persistent cookies at roughly 400 days. The cookie is renewed
// whenever the account is used, and is removed only by Disconnect Gmail.
export const persistentSessionMaxAge = 60 * 60 * 24 * 400;

export function googleConfig() {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret, GOOGLE_REDIRECT_URI: redirectUri } = process.env;
  if (!clientId || !clientSecret || !redirectUri) return null;
  let url;
  try {
    url = new URL(redirectUri);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) return null;
  return { clientId, clientSecret, redirectUri, origin: url.origin, secure: url.protocol === 'https:' };
}

export function cookieOptions(config, maxAge) {
  return { httpOnly: true, secure: config.secure, sameSite: 'lax', path: '/', maxAge };
}

function sessionKey(config) {
  return createHmac('sha256', config.clientSecret).update('internship-mailer-gmail-session:' + config.clientId).digest();
}

export function sealSession(config, session) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', sessionKey(config), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(session), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}

export async function gmailSession() {
  const config = googleConfig();
  const value = (await cookies()).get(sessionCookie)?.value;
  if (!config || !value) return null;

  try {
    const data = Buffer.from(value, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', sessionKey(config), data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(12, 28));
    const session = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8'));
    // Keep the session available after the one-hour access token expires. The
    // access token is renewed on the next send using Google's refresh token.
    return session.refreshToken || session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}

export async function validGmailSession() {
  const session = await gmailSession();
  if (!session) return null;
  if (session.expiresAt > Date.now()) return session;

  const config = googleConfig();
  if (!config || !session.refreshToken) return null;

  try {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        refresh_token: session.refreshToken,
        grant_type: 'refresh_token',
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return null;
    const token = await response.json();
    const maxAge = Math.min(3600, Math.floor(token.expires_in) - 30);
    if (!token.access_token || !(maxAge > 0)) return null;

    const renewed = {
      ...session,
      accessToken: token.access_token,
      expiresAt: Date.now() + maxAge * 1000,
      refreshToken: token.refresh_token || session.refreshToken,
    };
    (await cookies()).set(sessionCookie, sealSession(config, renewed), cookieOptions(config, persistentSessionMaxAge));
    return renewed;
  } catch {
    return null;
  }
}
