import { disconnectGmail } from './actions';
import { SendForm } from './forms';
import { gmailSession, googleConfig } from './gmail';
import { ThemeToggle } from './theme-toggle';

const connectionErrors = new Map([
  ['expired', 'The connection request expired. Click Connect Gmail to try again.'],
  ['cancelled', 'Google authorization was cancelled or denied.'],
  ['permission', 'Google did not grant permission to send email. Connect again and allow Gmail sending.'],
  ['failed', 'Gmail could not connect. Try again or check the Google OAuth setup.'],
]);

export default async function Home({ searchParams }) {
  const session = await gmailSession();
  const configured = Boolean(googleConfig());
  const { gmail } = await searchParams;
  return (
    <main className="shell">
      <header className="top">
        <div className="brand"><span className="mark" aria-hidden="true">✉</span> Internship Mailer</div>
        <div className="top-actions">
          <ThemeToggle />
          <details className="account-menu">
            <summary>{session?.email ?? 'Sender settings'} <span aria-hidden="true">v</span></summary>
            <div className="account-popover">
              <p className="menu-label">Sender account</p>
              {session ? <p className="account-email">{session.email}</p> : <p className="menu-muted">No Gmail account connected</p>}
              {configured && <a className="menu-action" href="/api/gmail/connect">Reconnect / switch account</a>}
              {session && <form action={disconnectGmail}><button className="menu-action sign-out">Sign out account</button></form>}
            </div>
          </details>
        </div>
      </header>

      <div className="intro">
        <p className="eyebrow">Email workspace</p>
        <h1>Internship applications</h1>
        <p>Prepare once. Send a polished application to every recruiter.</p>
      </div>

      <SendForm sender={session?.email ?? ''} configured={configured} connectionError={connectionErrors.get(gmail)} />
    </main>
  );
}
