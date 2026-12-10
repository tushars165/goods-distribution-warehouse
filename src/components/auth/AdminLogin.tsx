'use client';

import { ArrowLeft, BarChart3, Database, Eye, EyeOff, Lock, ShieldCheck, Tablet } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import Splash from '@/components/shell/Splash';
import ThemeToggle from '@/components/shell/ThemeToggle';
import { COMPANY } from '@/lib/data';
import { useHydrated } from '@/lib/hooks';
import { homeFor } from '@/lib/permissions';
import { useStore } from '@/lib/store';

const POINTS = [
  { icon: BarChart3, title: 'Live picking board', text: 'Orders waiting, in progress, awaiting check and with discrepancies.' },
  { icon: Database, title: 'ERP in sync', text: 'Orders in, picks and statuses back out, with no duplicates.' },
  { icon: ShieldCheck, title: 'Roles & audit trail', text: 'Every action recorded against the person who did it.' },
];

/** Office sign-in for supervisors and admins: desktop-first, email + password. */
export default function AdminLogin() {
  const hydrated = useHydrated();
  const router = useRouter();
  const session = useStore((s) => s.session);
  const roles = useStore((s) => s.roles);
  const users = useStore((s) => s.users);
  const login = useStore((s) => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (hydrated && session) router.replace(homeFor(roles, users.find((u) => u.name === session.name)?.role ?? session.role));
  }, [hydrated, session, roles, users, router]);

  if (!hydrated) return <Splash />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setTimeout(() => {
      const r = login(email, password);
      setBusy(false);
      if (!r.ok) setError(r.error);
    }, 350);
  };

  return (
    <div className="login-page">
      <section className="login-hero">
        <Image className="bg" src="/images/produce-shelves.jpg" alt="" fill priority sizes="(max-width: 900px) 100vw, 60vw" />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <Link href="/" className="brand" style={{ color: '#fff' }}>
            <span className="brand-mark" aria-hidden>P</span>
            <span className="brand-name">PickFlow</span>
          </Link>
          <span className="chip" style={{ background: 'rgba(255,255,255,.16)', color: '#fff' }}>Admin panel</span>
        </div>
        <div className="stack" style={{ maxWidth: 620 }}>
          <h1>Run the warehouse from one screen.</h1>
          <p className="lead">Allocate work, watch every carton move, sort out shortages and keep the ERP up to date: all in real time.</p>
        </div>
        <div className="admin-points">
          {POINTS.map((p) => (
            <div key={p.title} className="admin-point">
              <span><p.icon className="icon" /></span>
              <div>
                <strong>{p.title}</strong>
                <small>{p.text}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="login-side" style={{ position: 'relative' }}>
        <div className="theme-float row">
          <Link href="/" className="btn sm ghost"><ArrowLeft className="icon" /> Home</Link>
          <ThemeToggle />
        </div>
        <div className="login-card">
          <div>
            <span className="chip berry" style={{ marginBottom: 10 }}>Supervisors &amp; admins</span>
            <h2>Sign in to the admin panel</h2>
            <p className="muted">{COMPANY} · warehouse operations</p>
          </div>
          <form className="stack" onSubmit={submit}>
            {error && <div className="error" role="alert">{error}</div>}
            <label className="field">
              Work email
              <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@harvestlane.com" required />
            </label>
            <label className="field">
              Password
              <span style={{ position: 'relative' }}>
                <input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ paddingRight: 48 }} />
                <button type="button" className="icon-btn" style={{ position: 'absolute', right: 4, top: 4, border: 0 }} onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="icon" /> : <Eye className="icon" />}
                </button>
              </span>
            </label>
            <button type="submit" className="btn primary touch block" disabled={busy}>
              <Lock className="icon" /> {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <Link href="/picker/login" className="switch-card">
            <span className="switch-ico"><Tablet className="icon" /></span>
            <span className="grow">
              <strong>Picking today?</strong>
              <small>Open the picker app and sign in with your PIN</small>
            </span>
            <span aria-hidden>→</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
