'use client';

import { AlertTriangle, CalendarDays, LifeBuoy, MessageSquarePlus, TrendingUp, CloudUpload, History, LayoutDashboard, ListChecks, LogOut, Menu, ScanLine, Timer, Wifi, WifiOff, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Splash from '@/components/shell/Splash';
import ThemeToggle from '@/components/shell/ThemeToggle';
import { SITES } from '@/lib/data';
import { useAutoSync, useHydrated } from '@/lib/hooks';
import { initials } from '@/lib/logic';
import { type PickerSection, useCurrentTask, useStore } from '@/lib/store';
import ActivitySection from './ActivitySection';
import DashboardSection from './DashboardSection';
import FlagSheet from './FlagSheet';
import IssuesSection from './IssuesSection';
import FeedbackSheet from './FeedbackSheet';
import HelpSection from './HelpSection';
import PerformanceSection from './PerformanceSection';
import ScanSection from './ScanSection';
import ShiftsSection from './ShiftsSection';
import SummaryScreen from './SummaryScreen';
import TasksSection from './TasksSection';
import TaskScreen from './TaskScreen';
import { useMyShift, useMyTasks } from './shared';

const NAV: { k: PickerSection; label: string; short: string; icon: typeof Menu }[] = [
  { k: 'dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { k: 'shifts', label: 'My shifts', short: 'Shifts', icon: CalendarDays },
  { k: 'tasks', label: 'Task list', short: 'Tasks', icon: ListChecks },
  { k: 'pick', label: 'Pick', short: 'Pick', icon: Timer },
  { k: 'scan', label: 'Scan', short: 'Scan', icon: ScanLine },
  { k: 'issues', label: 'Issues', short: 'Issues', icon: AlertTriangle },
  { k: 'activity', label: 'Activity log', short: 'Log', icon: History },
  { k: 'performance', label: 'My performance', short: 'Stats', icon: TrendingUp },
  { k: 'help', label: 'Help & training', short: 'Help', icon: LifeBuoy },
];
const BOTTOM: PickerSection[] = ['dashboard', 'tasks', 'scan', 'pick', 'issues'];

function PickSection() {
  const task = useCurrentTask();
  const screen = useStore((s) => s.screen);
  const setSection = useStore((s) => s.setSection);
  if (task && screen === 'summary') return <SummaryScreen />;
  if (task && task.status !== 'done') return <TaskScreen />;
  return (
    <div className="panel">
      <div className="panel-b empty-rich">
        <Timer className="icon" />
        <strong>No task open</strong>
        <span>Choose a task from the task list, or scan a carton to jump straight to its line.</span>
        <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
          <button type="button" className="btn touch primary" onClick={() => setSection('tasks')}>Open task list</button>
          <button type="button" className="btn touch" onClick={() => setSection('scan')}>Scan a carton</button>
        </div>
      </div>
    </div>
  );
}

/** Picker panel: sidebar on tablet / desktop, drawer + bottom bar on phones. Pickers sign in at /picker/login. */
export default function PickerApp() {
  const hydrated = useHydrated();
  const user = useStore((s) => s.user);
  const section = useStore((s) => s.section);
  const deviceId = useStore((s) => s.deviceId);
  const site = useStore((s) => s.site);
  const offline = useStore((s) => s.offline);
  const queued = useStore((s) => s.outbox.length);
  const autoTime = useStore((s) => s.autoTime);
  const openIssues = useStore((s) => s.liveDiscrepancies.filter((d) => d.who === s.user && d.status === 'open').length);
  const { setSection, toggleWifi, pickerLogout } = useStore.getState();
  const task = useCurrentTask();
  const mine = useMyTasks();
  const { open: clockedIn } = useMyShift();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [fbOpen, setFbOpen] = useState(false);
  useAutoSync();

  useEffect(() => {
    if (hydrated && !user) router.replace('/picker/login');
  }, [hydrated, user, router]);
  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0 });
  }, [section]);

  if (!hydrated || !user) return <Splash />;
  const openTasks = mine.filter((t) => t.status !== 'done').length;
  const live = task?.status === 'active';
  const badge = (k: PickerSection) =>
    k === 'tasks' && openTasks ? <span className="badge neutral">{openTasks}</span>
    : k === 'issues' && openIssues ? <span className="badge">{openIssues}</span>
    : k === 'pick' && live ? <span className="live-dot" aria-label="Task running" />
    : k === 'shifts' && !clockedIn ? <span className="badge" aria-label="Not clocked in">!</span>
    : null;
  const current = NAV.find((n) => n.k === section) ?? NAV[0];
  const logout = () => {
    pickerLogout();
    router.replace('/picker/login');
  };

  return (
    <div className="shell pk-shell">
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Picker navigation">
        <div className="brand">
          <span className="brand-mark" aria-hidden>P</span>
          <span className="lbl">
            <span className="brand-name" style={{ display: 'block' }}>PickFlow</span>
            <span className="small muted">{SITES[site].name} · {deviceId}</span>
          </span>
          <button type="button" className="icon-btn pk-close" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="icon" />
          </button>
        </div>

        <div className="pk-me">
          <span className="avatar" aria-hidden>{initials(user)}</span>
          <span className="lbl">
            <strong>{user}</strong>
            <small>Picker</small>
          </span>
        </div>

        <nav className="side-group" aria-label="Sections">
          <span className="lbl">Picking</span>
          {NAV.map((n) => (
            <button
              key={n.k}
              type="button"
              className="side-link"
              aria-current={section === n.k ? 'page' : undefined}
              onClick={() => setSection(n.k)}
              data-tip={n.label}
            >
              <n.icon className="icon" aria-hidden />
              <span className="lbl">{n.label}</span>
              {badge(n.k)}
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <button type="button" className={`wifi ${offline ? 'off' : ''}`} onClick={toggleWifi} aria-pressed={offline} data-tip={offline ? 'Reconnect and sync' : 'Work offline'}>
            {offline ? <WifiOff className="icon" style={{ width: 16 }} /> : <Wifi className="icon" style={{ width: 16 }} />}
            <span className="lbl">{offline ? `Offline · ${queued} queued` : 'Online'}</span>
          </button>
          <span className="row lbl" style={{ gap: 6 }}>
            <span className={`dot ${clockedIn ? 'good' : 'warn'}`} /> {clockedIn ? `On shift since ${new Date(clockedIn.in).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' })}` : 'Not clocked in'}
          </span>
          <span className="row lbl" style={{ gap: 6 }}>
            <span className={`dot ${autoTime ? 'good' : 'warn'}`} /> {autoTime ? 'Auto timestamps' : 'Manual timestamps'}
          </span>
          <button type="button" className="btn ghost" onClick={logout} data-tip="Log out">
            <LogOut className="icon" /> <span className="lbl">Log out</span>
          </button>
        </div>
      </aside>
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} aria-hidden />

      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="icon" />
          </button>
          <div className="topbar-title">
            <div className="crumb hide-sm">Picker app</div>
            <h1>{current.label}</h1>
          </div>
          <span className="spacer" />
          {task && section !== 'pick' && task.status !== 'done' && (
            <button type="button" className={`chip ${live ? 'good' : 'warn'} pk-taskchip`} onClick={() => setSection('pick')}>
              <span className={`dot ${live ? 'good' : 'warn'}`} /> {live ? 'Picking' : 'Paused'} · {task.title.split(' · ')[0]}
            </button>
          )}
          <button type="button" className={`wifi pk-wifi-top ${offline ? 'off' : ''}`} onClick={toggleWifi} aria-label={offline ? 'Reconnect' : 'Go offline'}>
            {offline ? <WifiOff className="icon" style={{ width: 16 }} /> : <Wifi className="icon" style={{ width: 16 }} />}
          </button>
          <button type="button" className="icon-btn round" onClick={() => setFbOpen(true)} aria-label="Send feedback" data-tip="Send feedback">
            <MessageSquarePlus className="icon" />
          </button>
          <ThemeToggle className="icon-btn round" />
          <button type="button" className="icon-btn round bell" onClick={() => setSection('issues')} aria-label={`${openIssues} open issues`} data-tip="Issues">
            <AlertTriangle className="icon" />
            {openIssues > 0 && <span className="bell-dot">{openIssues}</span>}
          </button>
          <div className="user-chip hide-sm">
            <span className="avatar" aria-hidden>{initials(user)}</span>
            <span className="who"><strong>{user}</strong><small>{SITES[site].short} · {deviceId}</small></span>
          </div>
        </header>

        {offline && (
          <div className="offline-banner" role="status">
            <CloudUpload className="icon" style={{ verticalAlign: -3, width: 16 }} /> No Wi-Fi · {queued} change{queued === 1 ? '' : 's'} saved on this device.
            Keep picking: they sync automatically when you’re back in range.
          </div>
        )}

        <main className="page pk-page">
          {section === 'dashboard' && <DashboardSection />}
          {section === 'shifts' && <ShiftsSection />}
          {section === 'tasks' && <TasksSection />}
          {section === 'pick' && <PickSection />}
          {section === 'scan' && <ScanSection />}
          {section === 'issues' && <IssuesSection />}
          {section === 'activity' && <ActivitySection />}
          {section === 'performance' && <PerformanceSection />}
          {section === 'help' && <HelpSection onFeedback={() => setFbOpen(true)} />}
        </main>

        <nav className="pk-bottomnav" aria-label="Quick sections">
          {BOTTOM.map((k) => {
            const n = NAV.find((x) => x.k === k)!;
            return (
              <button key={k} type="button" aria-current={section === k ? 'page' : undefined} className={k === 'scan' ? 'scan' : ''} onClick={() => setSection(k)}>
                <span className="ico"><n.icon className="icon" />{badge(k)}</span>
                {n.short}
              </button>
            );
          })}
        </nav>
      </div>
      <FlagSheet />
      <FeedbackSheet open={fbOpen} screen={current.label} onClose={() => setFbOpen(false)} />
    </div>
  );
}
