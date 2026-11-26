'use server';

import nodemailer from 'nodemailer';
import { cookies } from 'next/headers';
import { cc as defaultCc } from '../email-template.js';
import { gmailSession, sessionCookie, stateCookie } from './gmail';
import { isEmail } from './email-addresses';
import { resumeError, resumeType } from './resume';

export async function disconnectGmail() {
  const store = await cookies();
  store.delete(sessionCookie);
  store.delete(stateCookie);
}

export async function sendApplication(message, attachment) {
  const session = await gmailSession();
  if (!session) return { error: 'Connect Gmail again before sending.' };
  if (!message || typeof message !== 'object') return { error: 'Enter your email settings.' };
  const fields = ['to', 'from', 'subject', 'body'];
  if (fields.some((field) => typeof message[field] !== 'string')) return { error: 'Enter your email settings.' };

  const { to, from, cc = defaultCc, subject, body } = message;
  if (from !== session.email) return { error: 'The connected Gmail account changed. Reload the page before sending.' };
  if (!isEmail(to)) {
    return { error: 'Check the recipient address.' };
  }
  if (typeof cc !== 'string' || (cc && !isEmail(cc))) {
    return { error: 'Enter a valid CC email address or leave it blank.' };
  }
  if (!subject || subject.length > 200 || /[\r\n]/.test(subject) || !body || body.length > 20000) {
    return { error: 'Enter a subject and message within the character limits.' };
  }
  if (/\[Your [^\]]+\]/i.test(subject + '\n' + body)) {
    return { error: 'Replace the bracketed placeholders before sending.' };
  }
  if (attachment !== undefined && !(attachment instanceof FormData)) {
    return { error: 'Choose a PDF or DOCX résumé.' };
  }
  const resume = attachment?.get('resume');
  if (resume !== null && resume !== undefined) {
    const error = resumeError(resume);
    if (error) return { error };
  }
  try {
    const composer = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
    const email = await composer.sendMail({
      from: { name: '', address: session.email },
      to: [{ name: '', address: to }],
      cc: cc ? [{ name: '', address: cc }] : undefined,
      subject,
      text: body,
      attachments: resume ? [{
        filename: resume.name.replace(/^.*[\\/]/, '').replace(/[\x00-\x1f\x7f]/g, ''),
        content: Buffer.from(await resume.arrayBuffer()),
        contentType: resumeType(resume.name),
      }] : [],
    });
    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + session.accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: email.message.toString('base64url') }),
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 401) {
      await disconnectGmail();
      return { error: 'Your Gmail connection expired. Connect Gmail again before sending.' };
    }
    if (!response.ok) {
      return { error: 'Gmail could not confirm the send. Check Gmail Sent before retrying.' };
    }
    return { accepted: to };
  } catch {
    return { error: 'Sending could not be confirmed. Check Gmail Sent before retrying.' };
  }
}
