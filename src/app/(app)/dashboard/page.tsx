import Guard from '@/components/shell/Guard';
import DashboardScreen from '@/components/dashboard/DashboardScreen';

export const metadata = { title: 'Dashboard' };

export default function Page() {
  return (
    <Guard perm="dashboard.view">
      <DashboardScreen />
    </Guard>
  );
}
