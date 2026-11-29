import type { UserItem, SystemRole, UserStatus } from '../admin-api';
interface Props {
  user: UserItem; ownId: string | undefined; busy: boolean;
  mutate: (user: UserItem, change: { role: SystemRole } | { status: UserStatus }) => Promise<void>;
}
/** Displays current account status and prevents self-lock/demotion or system-bot mutation in the UI. */
export function AdminUserRow({ user, ownId, busy, mutate }: Props) {
  const own = user.id === ownId;
  const systemBot = Boolean(user.systemAccount) || user.email.toLowerCase().endsWith('@unichat.system');
  return <tr><td><div className="admin-user-info"><span className="admin-user-name">{user.displayName || user.email}</span><span className="admin-user-email">{user.email}</span></div></td>
    <td><span className={`admin-badge ${systemBot ? 'admin-badge--role-user' : user.systemRole === 'ADMIN' ? 'admin-badge--role-admin' : 'admin-badge--role-user'}`}>{systemBot ? 'HỆ THỐNG' : user.systemRole}</span></td>
    <td><span className={`admin-badge ${user.status === 'LOCKED' ? 'admin-badge--locked' : 'admin-badge--active'}`}>
      {systemBot ? 'Tài khoản bot' : user.status === 'LOCKED' ? 'Đã khóa' : user.status === 'ACTIVE' ? 'Hoạt động' : 'Chờ xác minh'}</span></td>
    <td>{new Date(user.createdAt).toLocaleDateString('vi-VN')}</td><td>
      <div className="admin-actions-cell"><button className={`admin-action-btn ${user.status === 'LOCKED' ? 'admin-action-btn--unlock' : 'admin-action-btn--lock'}`} type="button" disabled={busy || own || systemBot} title={systemBot ? 'Tài khoản hệ thống được bảo vệ' : undefined} onClick={() => void mutate(user, { status: user.status === 'LOCKED' ? 'ACTIVE' : 'LOCKED' })}>
        {user.status === 'LOCKED' ? 'Mở khóa' : 'Khóa'}</button>
      <button className={`admin-action-btn ${user.systemRole === 'ADMIN' ? 'admin-action-btn--demote' : 'admin-action-btn--promote'}`} type="button" disabled={busy || systemBot || (own && user.systemRole === 'ADMIN')} title={systemBot ? 'Tài khoản hệ thống được bảo vệ' : undefined} onClick={() => void mutate(user, { role: user.systemRole === 'ADMIN' ? 'USER' : 'ADMIN' })}>
        {user.systemRole === 'ADMIN' ? 'Hạ cấp USER' : 'Cấp quyền ADMIN'}</button></div>
    </td></tr>;
}
