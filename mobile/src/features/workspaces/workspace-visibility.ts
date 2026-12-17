/**
 * Mỗi chế độ hiển thị nghĩa là gì, ở một chỗ.
 *
 * Chép từ `frontend/src/features/workspaces/workspace-visibility.ts`; test
 * `form-sync` đọc chính tệp đó nên hai bên không lệch chữ. Trước đây bốn nơi
 * trên mobile tự khai, và thẻ hiện "Riêng tư" cho Workspace được chia sẻ.
 */
import type { IconName } from '../../components/uc-icon';
import type { WorkspaceItem } from './workspace-types';

export type WorkspaceVisibility = WorkspaceItem['visibility'];

export interface VisibilityOption {
  readonly value: WorkspaceVisibility;
  readonly icon: IconName;
  /** Tên ngắn, cho nhãn trên thẻ. */
  readonly label: string;
  /** Một dòng nói chế độ này làm gì, cho chỗ chọn. */
  readonly description: string;
  /** Dạng đầy đủ, cho đầu trang Workspace. */
  readonly groupLabel: string;
}

/** Từ kín nhất tới mở nhất, đúng thứ tự web hiện. */
export const VISIBILITY_OPTIONS: readonly VisibilityOption[] = [
  {
    value: 'PRIVATE',
    icon: 'lock',
    label: 'Riêng tư',
    description: 'Chỉ mình bạn truy cập. Không thể thêm thành viên.',
    groupLabel: 'Workspace riêng tư',
  },
  {
    value: 'SHARED',
    icon: 'group-add',
    label: 'Được chia sẻ',
    description: 'Bạn mời thành viên bằng email. Không hiện ở trang Khám phá.',
    groupLabel: 'Workspace được chia sẻ',
  },
  {
    value: 'PUBLIC',
    icon: 'public',
    label: 'Công khai',
    description: 'Hiện ở trang Khám phá, ai cũng có thể tự tham gia.',
    groupLabel: 'Workspace công khai',
  },
];

/** Một chế độ; giá trị lạ đọc thành kín nhất, cách hiểu an toàn. */
export function visibilityOption(value: WorkspaceVisibility): VisibilityOption {
  return VISIBILITY_OPTIONS.find((option) => option.value === value) ?? VISIBILITY_OPTIONS[0]!;
}
