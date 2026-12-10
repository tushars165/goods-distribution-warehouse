'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useHydrated } from '@/lib/hooks';
import { homeFor } from '@/lib/permissions';
import { useRole, useStore } from '@/lib/store';
import Splash from './Splash';

/** /admin: to the staff member's home screen, or to the admin sign-in. */
export default function HomeRedirect() {
  const hydrated = useHydrated();
  const session = useStore((s) => s.session);
  const roles = useStore((s) => s.roles);
  const role = useRole();
  const router = useRouter();
  useEffect(() => {
    if (!hydrated) return;
    router.replace(session && role ? homeFor(roles, role) : '/admin/login');
  }, [hydrated, session, role, roles, router]);
  return <Splash />;
}
