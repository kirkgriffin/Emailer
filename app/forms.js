'use client';

import { useActionState, useEffect, useState } from 'react';
import { body, cc, subject } from '../email-template';
import { sendApplication } from './actions';
import { isEmail, uniqueRecipients } from './email-addresses';
import { resumeError } from './resume';

const storageKey = 'internship-mailer:settings';
const defaults = { cc, subject, body };

export function SendForm({ sender, configured, connectionError }) {
  const [settings, setSettings] = useState(defaults);
  const [recipientList, setRecipientList] = useState(['']);
  const [resume, setResume] = useState(null);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (typeof saved?.subject === 'string' && typeof saved.body === 'string') {
        const { subject, body } = saved;
        setSettings({ cc: typeof saved.cc === 'string' ? saved.cc : defaults.cc, subject, body });
      }
    } catch {
      // The form remains usable when browser storage is unavailable.
    }
  }, []);

  function update(event) {
    const { name, value } = event.target;
    const next = { ...settings, [name]: value };
    setSettings(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Edits remain available in the current page.
    }
  }

  const [result, action, pending] = useActionState(async () => {
    if (uploadError) return { error: uploadError };
    const recipients = uniqueRecipients(recipientList);
    if (!recipients.length) return { error: 'Enter at least one recipient email address.' };
    const invalid = recipients.find((address) => !isEmail(address));
    if (invalid) return { error: 'Check this recipient address: ' + invalid };

    const message = {
      from: sender,
      cc: settings.cc.trim(),
      subject: settings.subject.trim(),
      body: settings.body.trim(),
    };
    const attachment = resume ? new FormData() : undefined;
    attachment?.set('resume', resume);

    let accepted = 0;
    for (const to of recipients) {
      let response;
      try {
        response = await sendApplication({ ...message, to }, attachment);
      } catch {
        response = { error: 'Sending could not be confirmed. Check Gmail Sent before retrying.' };
      }
      if (!response.accepted) {
        setRecipientList(recipients.slice(accepted));
        return { accepted, error: to + ' — ' + response.error };
      }
      accepted++;
    }
    setRecipientList(['']);
    return { accepted };
  }, {});

  return (
    <form action={action} className="workspace">
      <section className="card" aria-labelledby="compose-title">
        <h2 id="compose-title">Application email</h2>
        <fieldset className="form" disabled={pending}>
          {recipientList.map((recipient, index) => (
            <div className="recipient-field" key={index}>
              <label htmlFor={`recipient-${index}`}>{index === 0 ? 'Recipient email' : `Recipient email ${index + 1}`}</label>
              <div className="recipient-row">
                <input id={`recipient-${index}`} type="email" autoComplete="off" maxLength={254}
                  placeholder="recruiter@company.com" required={index === 0} value={recipient}
                  onChange={(event) => {
                    const { value } = event.target;
                    setRecipientList((addresses) => addresses.map((address, position) => position === index ? value : address));
                  }} />
                {index > 0 && (
                  <button type="button" className="recipient-button" aria-label={`Remove recipient email ${index + 1}`}
                    onClick={() => setRecipientList((addresses) => addresses.filter((_, position) => position !== index))}>Remove</button>
                )}
              </div>
            </div>
          ))}
          <button type="button" className="recipient-button add-recipient"
            onClick={() => setRecipientList((addresses) => [...addresses, ''])}>+ Add another email</button>
          <label htmlFor="cc">CC (optional)</label>
          <input id="cc" name="cc" type="email" maxLength={254} value={settings.cc} onChange={update} />
          <label htmlFor="subject">Subject</label>
          <input id="subject" name="subject" maxLength={200} required value={settings.subject} onChange={update} />
          <label htmlFor="body">Body</label>
          <textarea id="body" name="body" rows={11} maxLength={20000} required value={settings.body} onChange={update} />
          <label htmlFor="resume">Résumé (optional)</label>
          <input id="resume" type="file" accept=".pdf,.docx" aria-describedby="resume-hint"
            onChange={(event) => {
              const file = event.target.files[0];
              if (!file) return;
              const error = resumeError(file);
              setResume(error ? null : file);
              setUploadError(error ?? '');
              event.target.value = '';
            }} />
          <p className="hint" id="resume-hint">PDF or DOCX up to 3 MB. The same file is attached to each email.</p>
          {resume && <p className="selected-resume" role="status">Selected file {resume.name}</p>}
          {uploadError && <p className="error" role="alert">{uploadError}</p>}
          {(resume || uploadError) && (
            <button type="button" className="recipient-button add-recipient" onClick={() => {
              setResume(null);
              setUploadError('');
            }}>Remove résumé</button>
          )}
          <button className="primary" disabled={!sender || Boolean(uploadError)}>{pending ? 'Sending…' : 'Send email'}<span aria-hidden="true">↗</span></button>
        </fieldset>
        {result.error && <p className="error" role="alert">{result.error}</p>}
        {result.accepted > 0 && <p className="success" role="status">Gmail accepted {result.accepted} {result.accepted === 1 ? 'email' : 'emails'} for delivery.</p>}
      </section>

      <section className="card" aria-labelledby="settings-title">
        <h2 id="settings-title">Sender settings</h2>
        {sender && <p className="connected">Connected as <strong>{sender}</strong></p>}
        {configured && <a className="connect" href="/api/gmail/connect">{sender ? 'Reconnect or switch account' : 'Connect Gmail'}</a>}
        {!configured && <p className="hint">Google OAuth setup is required before you can connect Gmail.</p>}
        {connectionError && <p className="error" role="alert">{connectionError}</p>}
      </section>
    </form>
  );
}
