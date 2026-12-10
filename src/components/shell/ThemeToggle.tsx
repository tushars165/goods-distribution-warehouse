'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Light / dark switch. Follows the OS until the user picks one, then remembers it. */
export default function ThemeToggle({ className = 'icon-btn' }: { className?: string }) {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    setDark(t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  }, []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try {
      localStorage.setItem('pf-theme', next ? 'dark' : 'light');
    } catch {
      /* private mode: theme just isn't remembered */
    }
  };
  return (
    <button type="button" className={className} onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} data-tip={dark ? 'Light theme' : 'Dark theme'}>
      {dark ? <Sun className="icon" /> : <Moon className="icon" />}
    </button>
  );
}
