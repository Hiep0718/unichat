import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

import { radii, spacing, palette } from '../../../design/tokens';
import { shadows } from '../../../design/shadows';
import { typography } from '../../../design/typography';
import { UCIcon } from '../../../components/uc-icon';
import { CoverScrim } from './cover-scrim';
import { COVER_ASPECT, WorkspaceCover } from './workspace-cover';

import type { IconName } from '../../../components/uc-icon';
import type { WorkspaceItem } from '../workspace-types';

interface WorkspaceQuickCardProps {
  readonly workspace: WorkspaceItem;
  /** Đánh dấu thẻ mới nhất; chỉ một thẻ trong hàng mang nó. */
  readonly latest?: boolean;
  readonly onPress: (id: string) => void;
}

const VISIBILITY: Readonly<Record<string, { label: string; icon: IconName }>> = {
  PUBLIC: { label: 'Công khai', icon: 'public' },
  SHARED: { label: 'Được chia sẻ', icon: 'group-add' },
  PRIVATE: { label: 'Riêng tư', icon: 'lock' },
};

/** Bề rộng thẻ trên máy đủ rộng. */
const MAX_CARD_WIDTH = 300;

/** Lề hai bên của màn, cộng một dải hở cho thấy còn thẻ kế tiếp để cuộn. */
const ROW_RESERVED = 2 * spacing.md + 24;

/**
 * Bề rộng thẻ theo màn hình; chiều cao do tỷ lệ của ảnh quyết định.
 *
 * Trước đây rộng cố định 300, nên máy rộng 320 cắt mất mép phải của ảnh.
 */
export function quickCardWidth(screenWidth: number): number {
  return Math.min(MAX_CARD_WIDTH, screenWidth - ROW_RESERVED);
}

/** Khoảng thời gian từ lúc cập nhật tới giờ, viết gọn. */
function since(updatedAt?: string): string {
  if (!updatedAt) return 'chưa rõ';
  const ms = Date.now() - Date.parse(updatedAt);
  if (Number.isNaN(ms)) return 'chưa rõ';

  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return 'vừa xong';
  if (hours < 24) return `${hours} giờ trước`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return `${Math.floor(days / 7)} tuần trước`;
}

/**
 * Thẻ trong hàng "Truy cập nhanh".
 *
 * Cùng một cách dựng với thẻ trong danh sách bên dưới: ảnh tràn kín cả thẻ,
 * một lớp tối phủ lên, rồi chữ viết đè lên ảnh. Bản trước tách ảnh thành một
 * dải ở trên rồi thêm một chân trắng mang tên và số liệu, nên hai hàng thẻ
 * trên cùng màn hình đọc ra là hai thành phần khác nhau chứ không phải cùng
 * một thứ ở hai cỡ.
 */
export function WorkspaceQuickCard({
  workspace,
  latest = false,
  onPress,
}: WorkspaceQuickCardProps) {
  const badge = VISIBILITY[workspace.visibility] ?? VISIBILITY.PRIVATE!;
  const { width } = useWindowDimensions();

  return (
    <TouchableOpacity
      style={[styles.card, { width: quickCardWidth(width) }]}
      onPress={() => onPress(workspace.id)}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={`Mở Workspace ${workspace.name}`}
    >
      <View style={styles.coverFill} pointerEvents="none">
        <WorkspaceCover
          workspaceId={workspace.id}
          name={workspace.name}
          {...(workspace.topics ? { topics: workspace.topics } : {})}
          hasCover={workspace.hasCover}
          version={workspace.updatedAt}
        />
        <CoverScrim />
      </View>

      <View style={styles.top}>
        {latest ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>Mới nhất</Text>
          </View>
        ) : (
          <View />
        )}

        <View style={styles.chip}>
          <UCIcon name={badge.icon} size={12} color={palette.trenAnh} />
          <Text style={styles.chipText}>{badge.label}</Text>
        </View>
      </View>

      <View style={styles.foot}>
        <Text style={styles.name} numberOfLines={2}>
          {workspace.name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {workspace.documentCount} tài liệu · {since(workspace.updatedAt)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    aspectRatio: COVER_ASPECT,
    borderRadius: radii.xl,
    overflow: 'hidden',
    justifyContent: 'space-between',
    padding: spacing.md,
    ...shadows.card,
  },

  /** Ảnh và lớp tối nửa dưới trải kín thẻ, nằm dưới mọi nội dung. */
  coverFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: palette.trenAnhNen,
  },
  chipText: { ...typography.labelSm, color: palette.trenAnh, fontWeight: '700' },

  foot: {},
  name: { ...typography.bodyLg, color: palette.trenAnh, fontWeight: '700' },
  meta: {
    ...typography.labelSm,
    marginTop: 3,
    color: 'rgba(255, 255, 255, 0.82)',
  },
});
