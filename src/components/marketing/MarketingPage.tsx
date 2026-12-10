import {
  ArrowDown, ArrowRight, CalendarCheck, Check, CloudOff, Database, Fingerprint, LayoutDashboard, Lock, MapPinned,
  ScanLine, ShieldCheck, Tablet, Truck, Users, Wifi,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import DeviceShowcase from './DeviceShowcase';
import Mascot from './Mascot';
import Reveal from './Reveal';
import SiteHeader from './SiteHeader';

const FEATURES = [
  { icon: ScanLine, title: 'Paperless picking', text: 'Big buttons and barcode scanning. No more pick sheets, no more guesswork.' },
  { icon: CalendarCheck, title: 'Use-by dates, sorted', text: 'Batch dates captured for the customers who need them, before the order can close.' },
  { icon: LayoutDashboard, title: 'A live control room', text: 'See every order move. Allocate, reassign and check from one board.' },
  { icon: Database, title: 'Friends with your ERP', text: 'Orders flow in, picks flow back. Your ERP stays the boss.' },
  { icon: CloudOff, title: 'Freezer-proof', text: 'No Wi-Fi in the cold room? Keep picking. It syncs the moment you’re back.' },
];

const ZONES = [
  { img: '/images/chiller.jpg', name: 'Freezer', temp: '−18 °C' },
  { img: '/images/salad.jpg', name: 'Chiller', temp: '0–4 °C' },
  { img: '/images/dairy.jpg', name: 'Dairy', temp: '2–5 °C' },
  { img: '/images/grocery-aisle.jpg', name: 'Dry goods', temp: 'Ambient' },
  { img: '/images/bakery.jpg', name: 'Bakery', temp: 'Ambient' },
  { img: '/images/trolley.jpg', name: 'General', temp: 'Ambient' },
];

const STEPS = [
  { icon: Database, title: 'Orders roll in', text: 'Customer orders, stock and delivery runs arrive from the ERP every few seconds.' },
  { icon: Users, title: 'Work gets shared out', text: 'Tasks are built by order, run or zone and handed to pickers in walk order.' },
  { icon: ScanLine, title: 'Pickers scan & go', text: 'Scan, confirm cartons, add use-by dates, flag anything odd. Every pick is timed.' },
  { icon: Truck, title: 'Checked & out the door', text: 'Supervisor checks, the ERP gets the real quantities, the truck leaves on time.' },
];

const METHODS = [
  { img: '/images/trolley.jpg', title: 'By customer order', text: 'One order at a time: ambient, then chilled, frozen last.' },
  { img: '/images/warehouse-floor.jpg', title: 'By delivery run', text: 'Every order on Run 1 – North in one walk, split by customer at the shelf.' },
  { img: '/images/warehouse-aisle.jpg', title: 'By warehouse zone', text: 'Stay in the freezer or dry goods and pick for many orders. Least walking.' },
];

const ROLES = [
  { icon: Tablet, name: 'Pickers', href: '/picker/login', cta: 'Open the picker app', items: ['Your tasks, in walk order', 'Scan & confirm cartons', 'Flag shortages', 'Enter use-by dates'] },
  { icon: LayoutDashboard, name: 'Supervisors', href: '/admin/login', cta: 'Go to the admin panel', items: ['Allocate & reassign', 'Watch progress live', 'Sort out discrepancies', 'See who’s on pace'] },
  { icon: ShieldCheck, name: 'Admins', href: '/admin/login', cta: 'Go to the admin panel', items: ['Reports & exports', 'Picking method & settings', 'Locations & benchmarks', 'Users & permissions'] },
];

export default function MarketingPage() {
  return (
    <div className="mk">
      {/* Hero */}
      <section id="top" className="mk-hero-wrap">
        <div className="mk-hero">
          <SiteHeader />
          <div className="mk-hero-grid">
            <div className="mk-hero-copy">
              <h1>Fresh orders, picked right, every time</h1>
              <p>Paperless warehouse picking for food distributors: an iPad app your pickers will actually like, and a live dashboard your managers will never close.</p>
              <div className="mk-cta">
                <Link href="/admin/login" className="mk-btn">
                  Open the admin panel <ArrowRight className="icon" />
                </Link>
                <span className="mk-or">or</span>
                <Link href="/picker/login" className="mk-link">Launch the picker app</Link>
              </div>
            </div>
            <div className="mk-hero-art">
              <Mascot />
            </div>
          </div>
        </div>
        <div className="mk-wave" aria-hidden>
          <svg viewBox="0 0 1200 90" preserveAspectRatio="none">
            <path d="M0 0 H 420 C 500 0, 520 80, 600 80 C 680 80, 700 0, 780 0 H 1200 V 0 Z" />
          </svg>
        </div>
        <a href="#features" className="mk-down" aria-label="Scroll to features"><ArrowDown className="icon" /></a>
      </section>

      {/* Features + devices */}
      <section id="features" className="mk-section mk-wrap">
        <Reveal>
          <h2 className="mk-title">Packed fresh for your warehouse</h2>
        </Reveal>
        <div className="mk-feat">
          <ul className="mk-feat-list">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={i * 60}>
                <li>
                  <span className="mk-feat-ico"><f.icon className="icon" /></span>
                  <span>
                    <strong>{f.title}</strong>
                    <small>{f.text}</small>
                  </span>
                </li>
              </Reveal>
            ))}
          </ul>
          <Reveal delay={120}>
            <DeviceShowcase />
          </Reveal>
        </div>
      </section>

      {/* Numbers */}
      <section className="mk-wrap">
        <div className="mk-stats">
          {[
            ['1,124', 'cartons picked a day'],
            ['42', 'CTN/hr top picker'],
            ['100%', 'use-by dates captured'],
            ['< 10 s', 'from scan to ERP'],
          ].map(([n, l]) => (
            <div key={l}><strong>{n}</strong><span>{l}</span></div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mk-section mk-wrap">
        <Reveal>
          <h2 className="mk-title">How it works</h2>
        </Reveal>
        <ol className="mk-steps">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 80}>
              <li>
                <span className="mk-step-num">{i + 1}</span>
                <s.icon className="icon mk-step-ico" />
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* Zones */}
      <section className="mk-band">
        <div className="mk-wrap">
          <Reveal>
            <h2 className="mk-title">Six zones, one smart route</h2>
            <p className="mk-sub">Picks are sequenced so cold goods spend the least time out of the cold.</p>
          </Reveal>
          <div className="zone-cards">
            {ZONES.map((z, i) => (
              <Reveal key={z.name} delay={i * 50}>
                <div className="zone-card">
                  <Image src={z.img} alt="" fill sizes="(max-width: 700px) 50vw, 200px" />
                  <span><strong>{z.name}</strong><small>{z.temp}</small></span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Methods */}
      <section id="methods" className="mk-section mk-wrap">
        <Reveal>
          <h2 className="mk-title">Pick it your way</h2>
          <p className="mk-sub">Management chooses the method. PickFlow builds the tasks and the walking route.</p>
        </Reveal>
        <div className="method-grid">
          {METHODS.map((m, i) => (
            <Reveal key={m.title} delay={i * 70}>
              <article className="mk-card mk-method">
                <div className="method-img"><Image src={m.img} alt="" fill sizes="(max-width: 900px) 100vw, 400px" /></div>
                <div className="method-body">
                  <MapPinned className="icon" />
                  <h3>{m.title}</h3>
                  <p>{m.text}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Offline */}
      <section id="offline" className="mk-offline">
        <div className="mk-wrap offline-grid">
          <Reveal>
            <div className="stack">
              <span className="mk-tag"><CloudOff className="icon" /> Patchy Wi-Fi? No worries.</span>
              <h2>Keeps picking in the freezer. Never picks twice.</h2>
              <ul className="offline-list">
                <li><Fingerprint className="icon" /> Every scan gets a unique ID and is saved on the iPad first.</li>
                <li><Wifi className="icon" /> Back in range, it all syncs in order, and nothing is counted twice.</li>
                <li><Lock className="icon" /> One task, one iPad, so two pickers never pick the same lines.</li>
                <li><ShieldCheck className="icon" /> Any clash goes to a supervisor, never silently merged.</li>
              </ul>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="outbox-mock" aria-hidden>
              <div className="outbox-h"><CloudOff className="icon" /> iPad-07 · No signal</div>
              {['Scan · Garden Peas 2kg', 'Pick 3 CTN · FZ-01-A2', 'Use-by 2026-12-09 × 3', 'Pick 4 CTN · FZ-02-B1'].map((t, i) => (
                <div key={t} className="outbox-row" style={{ animationDelay: `${i * 0.6}s` }}>
                  <span>⏳ {t}</span><span className="ok">✓ synced</span>
                </div>
              ))}
              <div className="outbox-foot">4 synced · 0 duplicates</div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Roles */}
      <section className="mk-section mk-wrap">
        <Reveal>
          <h2 className="mk-title">Made for everyone on the floor</h2>
        </Reveal>
        <div className="role-grid">
          {ROLES.map((r, i) => (
            <Reveal key={r.name} delay={i * 70}>
              <article className="mk-card mk-role">
                <span className="mk-feat-ico"><r.icon className="icon" /></span>
                <h3>{r.name}</h3>
                <ul>{r.items.map((x) => <li key={x}><Check className="icon" /> {x}</li>)}</ul>
                <Link href={r.href} className="mk-btn ghost">{r.cta} <ArrowRight className="icon" /></Link>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mk-wrap">
        <Reveal>
          <div className="mk-cta-card">
            <div>
              <h2>Ready when your first truck is</h2>
              <p>Pick where you’re heading.</p>
              <div className="mk-cta">
                <Link href="/admin/login" className="mk-btn">Admin panel <ArrowRight className="icon" /></Link>
                <span className="mk-or">or</span>
                <Link href="/picker/login" className="mk-link">Picker app</Link>
              </div>
            </div>
            <Mascot size={200} className="small" />
          </div>
        </Reveal>
      </section>

      <footer className="mk-footer">
        <div className="mk-wrap footer-in">
          <span className="mk-logo">pick<span>flow</span></span>
          <nav className="row" aria-label="Footer">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
            <a href="#methods">Picking</a>
            <a href="#offline">Offline</a>
            <Link href="/admin/login">Admin panel</Link>
            <Link href="/picker/login">Picker app</Link>
          </nav>
          <small>© 2026 PickFlow</small>
        </div>
      </footer>
    </div>
  );
}
