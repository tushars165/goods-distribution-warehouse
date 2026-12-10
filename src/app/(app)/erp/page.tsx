import Guard from '@/components/shell/Guard';
import ErpScreen from '@/components/erp/ErpScreen';

export const metadata = { title: 'Orders & stock' };

export default function Page() {
  return (
    <Guard perm="erp.view">
      <ErpScreen />
    </Guard>
  );
}
