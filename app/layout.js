import './globals.css';

export const metadata = {
  title: 'Internship Mailer',
  description: 'Send your saved internship application email.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
