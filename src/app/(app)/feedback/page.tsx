import FeedbackScreen from '@/components/rollout/FeedbackScreen';
import Guard from '@/components/shell/Guard';

export const metadata = { title: 'Picker feedback' };

export default function Page() {
  return (
    <Guard perm="rollout.manage">
      <FeedbackScreen />
    </Guard>
  );
}
