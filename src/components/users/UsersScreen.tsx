'use client';

import { Plus, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { type FormEvent, Fragment, useState } from 'react';
import { Chip, Panel, Switch, type Tone } from '@/components/ui';
import { SITES } from '@/lib/data';
import { initials } from '@/lib/logic';
import { ADMIN_LOCKED, BUILT_IN_ROLES, PERMISSIONS } from '@/lib/permissions';
import { useCan, useStore } from '@/lib/store';
import type { AppUser, SiteCode } from '@/lib/types';

const SITE_KEYS = Object.keys(SITES) as SiteCode[];

/** Home site + the other warehouses a person may work at (chips toggle access). */
function SiteAccess({ u }: { u: AppUser }) {
  const updateUser = useStore((s) => s.updateUser);
  const sites = u.sites ?? [u.homeSite];
  return (
    <div className="site-access">
      <select
        value={u.homeSite}
        onChange={(e) => {
          const home = e.target.value as SiteCode;
          updateUser(u.id, { homeSite: home, sites: [...new Set([home, ...sites])] });
        }}
        aria-label={`Home site for ${u.name}`}
      >
        {SITE_KEYS.map((k) => <option key={k} value={k}>{SITES[k].short}</option>)}
      </select>
      {SITE_KEYS.filter((k) => k !== u.homeSite).map((k) => {
        const on = sites.includes(k);
        return (
          <button
            key={k}
            type="button"
            className={`chip ${on ? 'accent' : ''}`}
            aria-pressed={on}
            onClick={() => updateUser(u.id, { sites: on ? sites.filter((x) => x !== k) : [...sites, k] })}
            data-tip={on ? `Can work at ${SITES[k].name} · click to remove` : `Allow ${SITES[k].name}`}
          >
            {on ? '✓ ' : '+ '}{SITES[k].short}
          </button>
        );
      })}
    </div>
  );
}

const roleTone = (r: string): Tone => (r === 'Admin' ? 'berry' : r === 'Supervisor' ? 'orange' : r === 'Picker' ? 'accent' : 'info');

function UserTable() {
  const users = useStore((s) => s.users);
  const roles = useStore((s) => s.roles);
  const session = useStore((s) => s.session);
  const { updateUser, toggleUserActive, addUser } = useStore.getState();
  const [f, setF] = useState({ name: '', email: '', role: 'Picker', pin: '', password: '', homeSite: 'MAIN' as SiteCode });
  const [err, setErr] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = addUser(f);
    setErr(r ?? '');
    if (!r) setF({ name: '', email: '', role: f.role, pin: '', password: '', homeSite: f.homeSite });
  };
  return (
    <Panel title="Users" sub={`${users.filter((u) => u.active).length} active · ${users.length} total`} flush>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>User</th><th>Employee ID</th><th>Email</th><th>Role</th><th>Sites</th><th>Sign-in</th><th>Active</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={u.active ? '' : 'inactive'}>
                <td>
                  <span className="row" style={{ flexWrap: 'nowrap' }}>
                    <span className="avatar" aria-hidden>{initials(u.name)}</span>
                    <strong>{u.name}</strong>
                    {u.name === session?.name && <Chip tone="info">You</Chip>}
                  </span>
                </td>
                <td className="mono">{u.badge}</td>
                <td className="small">{u.email}</td>
                <td>
                  <select value={u.role} onChange={(e) => updateUser(u.id, { role: e.target.value })} aria-label={`Role for ${u.name}`}>
                    {Object.keys(roles).map((r) => <option key={r}>{r}</option>)}
                  </select>
                </td>
                <td>
                  <SiteAccess u={u} />
                  {(roles[u.role] ?? []).includes('tasks.pick') && !(roles[u.role] ?? []).includes('dashboard.view') && (
                    <button
                      type="button"
                      className={`chip ${u.pilot ? 'accent' : ''}`}
                      style={{ marginTop: 6, border: '1px dashed var(--line)', cursor: 'pointer' }}
                      aria-pressed={!!u.pilot}
                      onClick={() => updateUser(u.id, { pilot: !u.pilot })}
                      data-tip="Pilot pickers try PickFlow first during rollout"
                    >
                      {u.pilot ? '✓ Pilot group' : '+ Pilot group'}
                    </button>
                  )}
                </td>
                <td className="small muted">{(roles[u.role] ?? []).includes('dashboard.view') ? 'Email + password' : 'ID + PIN on iPad'}</td>
                <td><Switch checked={u.active} onChange={() => toggleUserActive(u.id)} label={`${u.name} active`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="form-grid" onSubmit={submit}>
        <label>Name<input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Alex P." required /></label>
        <label>Email<input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="alex@harvestlane.com" required /></label>
        <label>Home site
          <select className="input" value={f.homeSite} onChange={(e) => setF({ ...f, homeSite: e.target.value as SiteCode })}>
            {SITE_KEYS.map((k) => <option key={k} value={k}>{SITES[k].name}</option>)}
          </select>
        </label>
        <label>Role
          <select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {Object.keys(roles).map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <label>iPad PIN (ID is assigned automatically)<input className="input" inputMode="numeric" maxLength={4} value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, '') })} placeholder="4 digits" required /></label>
        <label>Password<input className="input" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="6+ characters" required /></label>
        <button type="submit" className="btn primary"><UserPlus className="icon" /> Create user</button>
        {err && <div className="error" role="alert" style={{ gridColumn: '1 / -1' }}>{err}</div>}
      </form>
    </Panel>
  );
}

function RoleMatrix() {
  const roles = useStore((s) => s.roles);
  const users = useStore((s) => s.users);
  const canEdit = useCan('roles.manage');
  const { togglePermission, addRole, deleteRole } = useStore.getState();
  const [name, setName] = useState('');
  const [from, setFrom] = useState('Picker');
  const names = Object.keys(roles);
  const groups = [...new Set(PERMISSIONS.map((p) => p.group))];
  return (
    <Panel title="Roles & permissions" sub={canEdit ? 'Tick to grant. Changes apply immediately to signed-in users.' : 'Read only'} flush>
      <div className="table-wrap">
        <table className="tbl perm-tbl">
          <thead>
            <tr>
              <th>Permission</th>
              {names.map((r) => (
                <th key={r}>
                  <Chip tone={roleTone(r)}>{r}</Chip>
                  <div className="task-meta" style={{ textTransform: 'none', letterSpacing: 0 }}>{users.filter((u) => u.role === r).length} users</div>
                  {canEdit && !BUILT_IN_ROLES.includes(r) && (
                    <button type="button" className="btn sm ghost" onClick={() => deleteRole(r)} aria-label={`Delete role ${r}`}><Trash2 className="icon" /></button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g}>
                <tr className="perm-group"><td colSpan={names.length + 1}>{g}</td></tr>
                {PERMISSIONS.filter((p) => p.group === g).map((p) => (
                  <tr key={p.key}>
                    <td>{p.label}<div className="task-meta mono">{p.key}</div></td>
                    {names.map((r) => {
                      const locked = r === 'Admin' && ADMIN_LOCKED.includes(p.key);
                      return (
                        <td key={r}>
                          <input
                            type="checkbox"
                            checked={(roles[r] ?? []).includes(p.key)}
                            disabled={!canEdit || locked}
                            onChange={() => togglePermission(r, p.key)}
                            aria-label={`${r}: ${p.label}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {canEdit && (
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            if (addRole(name, from)) setName('');
          }}
        >
          <label>New role<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Checker, Driver" /></label>
          <label>Start from
            <select className="input" value={from} onChange={(e) => setFrom(e.target.value)}>
              {names.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <button type="submit" className="btn primary" disabled={!name.trim()}><Plus className="icon" /> Add role</button>
        </form>
      )}
    </Panel>
  );
}

export default function UsersScreen() {
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="lede">
            <ShieldCheck className="icon" style={{ verticalAlign: -3 }} /> Role-based access: every screen and action checks a permission. Pickers sign in on the iPad with a PIN; office staff use email and password.
          </p>
        </div>
      </div>
      <div className="stack">
        <UserTable />
        <RoleMatrix />
      </div>
    </main>
  );
}
