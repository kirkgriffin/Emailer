import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';

export const sendScope = 'https://www.googleapis.com/auth/gmail.send';
export const sessionCookie = 'mailer_gmail';
export const stateCookie = 'mailer_google_state';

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
    return session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}
