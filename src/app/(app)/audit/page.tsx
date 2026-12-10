import Guard from '@/components/shell/Guard';
import AuditScreen from '@/components/audit/AuditScreen';

export const metadata = { title: 'Audit trail' };

export default function Page() {
  return (
    <Guard perm="audit.view">
      <AuditScreen />
    </Guard>
  );
}
