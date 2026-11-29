import { UserManagementTable } from './components/user-management-table';

export function AdminUserPage() {
  return (
    <section className="admin-page admin-user-page">
      <header className="admin-page__header">
        <h1>Quản trị Người dùng Hệ thống</h1>
        <p>
          Tìm kiếm, kiểm tra trạng thái và điều khiển khóa / mở khóa tài khoản người dùng trong toàn hệ thống.
        </p>
      </header>

      <UserManagementTable />
    </section>
  );
}

export default AdminUserPage;
