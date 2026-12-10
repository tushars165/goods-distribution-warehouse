import Guard from '@/components/shell/Guard';
import SettingsScreen from '@/components/settings/SettingsScreen';

export const metadata = { title: 'Settings' };

export default function Page() {
  return (
    <Guard perm="settings.manage">
      <SettingsScreen />
    </Guard>
  );
}
