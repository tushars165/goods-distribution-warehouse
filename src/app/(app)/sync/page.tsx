import Guard from '@/components/shell/Guard';
import SyncScreen from '@/components/sync/SyncScreen';

export const metadata = { title: 'Sync & offline' };

export default function Page() {
  return (
    <Guard perm="sync.manage">
      <SyncScreen />
    </Guard>
  );
}
