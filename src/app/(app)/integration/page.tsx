import Guard from '@/components/shell/Guard';
import IntegrationScreen from '@/components/integration/IntegrationScreen';

export const metadata = { title: 'ERP integration' };

export default function Page() {
  return (
    <Guard perm="integration.manage">
      <IntegrationScreen />
    </Guard>
  );
}
