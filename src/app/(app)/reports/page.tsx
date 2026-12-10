import Guard from '@/components/shell/Guard';
import ReportsScreen from '@/components/reports/ReportsScreen';

export const metadata = { title: 'Productivity' };

export default function Page() {
  return (
    <Guard perm="reports.view">
      <ReportsScreen />
    </Guard>
  );
}
