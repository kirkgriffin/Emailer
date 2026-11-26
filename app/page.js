import { disconnectGmail } from './actions';
import { SendForm } from './forms';
import { gmailSession, googleConfig } from './gmail';

const connectionErrors = new Map([
  ['expired', 'The connection request expired. Click Connect Gmail to try again.'],
  ['cancelled', 'Google authorization was cancelled or denied.'],
  ['permission', 'Google did not grant permission to send email. Connect again and allow Gmail sending.'],
  ['failed', 'Gmail could not connect. Try again or check the Google OAuth setup.'],
]);

export default async function Home({ searchParams }) {
  const session = await gmailSession();
  const { gmail } = await searchParams;
  return (
    <main className="shell">
      <header className="top">
        <div className="brand"><span className="mark" aria-hidden="true">✉</span> Internship Mailer</div>
        {session && <form action={disconnectGmail}><button className="disconnect">Disconnect Gmail</button></form>}
      </header>

      <div className="intro">
        <h1>Internship applications</h1>
        <p>Send your saved application email to a recruiter.</p>
      </div>

      <SendForm sender={session?.email ?? ''} configured={Boolean(googleConfig())} connectionError={connectionErrors.get(gmail)} />
    </main>
  );
}
