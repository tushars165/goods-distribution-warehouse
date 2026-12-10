import Guard from '@/components/shell/Guard';
import PickingMethodsScreen from '@/components/picking/PickingMethodsScreen';

export const metadata = { title: 'Picking methods' };

export default function Page() {
  return (
    <Guard perm="dashboard.view">
      <PickingMethodsScreen />
    </Guard>
  );
}
