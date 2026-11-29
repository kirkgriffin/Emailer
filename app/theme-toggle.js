'use client';

import { useEffect, useState } from 'react';

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('internship-mailer:theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const next = saved ? saved === 'dark' : prefersDark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    localStorage.setItem('internship-mailer:theme', next ? 'dark' : 'light');
  }

  return <button type="button" className="theme-toggle" onClick={toggle} aria-label={dark ? 'Use light theme' : 'Use dark theme'}>
    <span>{dark ? 'Light' : 'Night'}</span>
  </button>;
}
