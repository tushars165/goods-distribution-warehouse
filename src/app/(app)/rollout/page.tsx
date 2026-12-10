import RolloutScreen from '@/components/rollout/RolloutScreen';
import Guard from '@/components/shell/Guard';

export const metadata = { title: 'Rollout plan' };

export default function Page() {
  return (
    <Guard perm="rollout.manage">
      <RolloutScreen />
    </Guard>
  );
}
