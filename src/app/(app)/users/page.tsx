import Guard from '@/components/shell/Guard';
import UsersScreen from '@/components/users/UsersScreen';

export const metadata = { title: 'Users & roles' };

export default function Page() {
  return (
    <Guard perm="users.manage">
      <UsersScreen />
    </Guard>
  );
}
