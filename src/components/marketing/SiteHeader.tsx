'use client';

import { LogIn, Menu, Tablet, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import ThemeToggle from '@/components/shell/ThemeToggle';

const LINKS = [
  ['#top', 'Home'],
  ['#how', 'How it works'],
  ['#features', 'Features'],
  ['#methods', 'Picking'],
  ['#offline', 'Offline'],
];

/** Header that lives inside the hero card; the active section is underlined as you scroll. */
export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('#top');
  useEffect(() => {
    const ids = LINKS.map(([h]) => h.slice(1));
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (vis) setActive(`#${vis.target.id}`);
      },
      { threshold: [0.25, 0.5] },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  return (
    <header className="mk-header">
      <Link href="/" className="mk-logo" aria-label="PickFlow home">
        pick<span>flow</span>
      </Link>
      <nav className={`mk-nav ${open ? 'open' : ''}`} aria-label="Sections">
        {LINKS.map(([h, l]) => (
          <a key={h} href={h} aria-current={active === h ? 'true' : undefined} onClick={() => setOpen(false)}>{l}</a>
        ))}
        <div className="mk-nav-mobile">
          <Link href="/picker/login" className="mk-pill ghost"><Tablet className="icon" /> Picker app</Link>
          <Link href="/admin/login" className="mk-pill"><LogIn className="icon" /> Admin login</Link>
        </div>
      </nav>
      <div className="mk-head-right">
        <Link href="/picker/login" className="mk-quiet">Picker app</Link>
        <Link href="/admin/login" className="mk-pill"><LogIn className="icon" /> Login</Link>
        <ThemeToggle className="mk-round" />
        <button type="button" className="mk-round mk-burger" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
          {open ? <X className="icon" /> : <Menu className="icon" />}
        </button>
      </div>
    </header>
  );
}
