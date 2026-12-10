import Guard from '@/components/shell/Guard';
import ShiftsScreen from '@/components/shifts/ShiftsScreen';

export const metadata = { title: 'Shifts & roster' };

export default function Page() {
  return (
    <Guard perm="shifts.manage">
      <ShiftsScreen />
    </Guard>
  );
}
