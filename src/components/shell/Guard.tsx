'use client';

import { ShieldAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { PERMISSIONS } from '@/lib/permissions';
import { useCan, useRole, useStore } from '@/lib/store';
import type { Permission } from '@/lib/types';

/** Shows the page only when the signed-in role has the permission. */
export default function Guard({ perm, children }: { perm: Permission; children: ReactNode }) {
  const ok = useCan(perm);
  const role = useRole();
  const logout = useStore((s) => s.logout);
  const router = useRouter();
  if (ok) return <>{children}</>;
  const label = PERMISSIONS.find((p) => p.key === perm)?.label ?? perm;
  return (
    <main className="page">
      <div className="panel" style={{ maxWidth: 560, margin: '40px auto' }}>
        <div className="panel-b stack" style={{ textAlign: 'center' }}>
          <ShieldAlert className="icon" style={{ width: 40, height: 40, margin: '0 auto', color: 'var(--warn)' }} />
          <h1 style={{ fontSize: '1.5rem' }}>No access</h1>
          <p className="muted">
            The <strong>{role}</strong> role doesn’t have the “{label}” permission. An admin can grant it in Users &amp; roles.
          </p>
          <div>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                logout();
                router.replace('/admin/login');
              }}
            >
              Sign in as someone else
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
