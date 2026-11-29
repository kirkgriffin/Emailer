'use client';

import { useActionState, useEffect, useState } from 'react';
import { sendApplication } from './actions';
import { isEmail, uniqueRecipients } from './email-addresses';
import { resumeError } from './resume';

const storageKey = 'internship-mailer:settings';
const presetsStorageKey = 'internship-mailer:presets';
const defaults = { cc: '', subject: '', body: '' };

export function SendForm({ sender, configured, connectionError }) {
  const [settings, setSettings] = useState(defaults);
  const [recipientList, setRecipientList] = useState(['']);
  const [resume, setResume] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [presets, setPresets] = useState({});
  const [presetName, setPresetName] = useState('');
  const [selectedPreset, setSelectedPreset] = useState('');

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (typeof saved?.subject === 'string' && typeof saved.body === 'string') {
        const { subject, body } = saved;
        setSettings({ cc: typeof saved.cc === 'string' ? saved.cc : defaults.cc, subject, body });
      }
      const savedPresets = JSON.parse(localStorage.getItem(presetsStorageKey));
      if (savedPresets && typeof savedPresets === 'object' && !Array.isArray(savedPresets)) {
        setPresets(savedPresets);
      }
    } catch {
      // The form remains usable when browser storage is unavailable.
    }
  }, []);

  function saveSettings(next) {
    setSettings(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Edits remain available in the current page.
    }
  }

  function update(event) {
    const { name, value } = event.target;
    saveSettings({ ...settings, [name]: value });
  }

  function savePreset() {
    const name = presetName.trim();
    if (!name) return;
    const next = { ...presets, [name]: { subject: settings.subject, body: settings.body } };
    setPresets(next);
    setSelectedPreset(name);
    try {
      localStorage.setItem(presetsStorageKey, JSON.stringify(next));
    } catch {
      // The preset remains available in the current page.
    }
  }

  function loadPreset(name) {
    setSelectedPreset(name);
    const preset = presets[name];
    if (preset) saveSettings({ ...settings, subject: preset.subject, body: preset.body });
  }

  function deletePreset(name = selectedPreset) {
    if (!name) return;
    const next = { ...presets };
    delete next[name];
    setPresets(next);
    if (selectedPreset === name) setSelectedPreset('');
    try {
      localStorage.setItem(presetsStorageKey, JSON.stringify(next));
    } catch {
      // The preset is removed from the current page.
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
          <textarea id="body" name="body" rows={7} maxLength={20000} required value={settings.body} onChange={update} />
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

      <aside className="card preset-card" aria-labelledby="preset-title">
        <div className="card-kicker">Reusable copy</div>
        <h2 id="preset-title">Message presets</h2>
        <p className="card-description">Save common subject lines and message bodies for your next application.</p>
        <div className="preset-tools">
          <label>Saved presets</label>
          <div className="preset-list" aria-label="Saved presets">
            {Object.keys(presets).sort().map((name) => (
              <div className={`preset-item${selectedPreset === name ? ' active' : ''}`} key={name}>
                <button type="button" className="preset-choice" onClick={() => loadPreset(name)}>{name}</button>
                <button type="button" className="preset-delete" aria-label={`Delete ${name} preset`} onClick={() => deletePreset(name)}>×</button>
              </div>
            ))}
            {!Object.keys(presets).length && <p className="empty-presets">No presets yet. Save your current message below.</p>}
          </div>
          <label htmlFor="preset-name">Save current subject and body as</label>
          <div className="preset-row">
            <input id="preset-name" aria-label="Preset name" placeholder="e.g. Software internship" maxLength={80} value={presetName}
              onChange={(event) => setPresetName(event.target.value)} />
            <button type="button" className="recipient-button" disabled={!presetName.trim()} onClick={savePreset}>Save</button>
          </div>
        </div>
        <p className="hint">Presets are saved only in this browser.</p>
        {!configured && <p className="hint">Google OAuth setup is required before you can connect Gmail.</p>}
        {connectionError && <p className="error" role="alert">{connectionError}</p>}
      </aside>
    </form>
  );
}
