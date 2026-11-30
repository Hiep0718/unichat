/**
 * Phần đầu màn hình một nhóm: ảnh bìa, rồi nhóm này là gì, rồi lối vào trợ lý.
 *
 * Cùng bố cục với `CoverBanner` và tiêu đề trang nhóm của web: ảnh hiện trọn và
 * không bị phủ tối, chữ nằm **dưới** ảnh, chỉ ô chữ cái đè lên mép ảnh. Bản
 * trước viết chữ lên ảnh, nên phải phủ tối tới 78% và cắt ảnh còn một dải.
 *
 * Nút quay lại và menu vẫn nằm trên ảnh nên tự mang nền mờ: biểu tượng trắng
 * trên một tấm ảnh bất kỳ thì có lúc đọc được, có lúc không.
 */
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SCREEN_HEADER_HEIGHT } from '../../../components/uc-screen-header';
import { UCIcon } from '../../../components/uc-icon';
import { button, palette, spacing, workplace } from '../../../design/tokens';
import { typography, fonts } from '../../../design/typography';
import { GroupMark } from './group-mark';
import { COVER_ASPECT, UPLOADED_COVER_ASPECT, WorkspaceCover } from './workspace-cover';

import type { IconName } from '../../../components/uc-icon';
import type { WorkspaceDetail } from '../workspace-types';

/** Máy tính bảng: ảnh không cao thêm nữa, nếu không nó chiếm hết màn hình. */
const MAX_COVER_WIDTH = 640;

const MARK_SIZE = 64;

/** Tên tiếng Việt của mức hiển thị, như dòng phụ dưới tên nhóm viết ra. */
const VISIBILITY_LABEL: Record<string, string> = {
  PUBLIC: 'Workspace công khai',
  SHARED: 'Workspace chia sẻ',
  PRIVATE: 'Workspace riêng tư',
};

/**
 * Chiều cao dải ảnh để thấy trọn bức ảnh.
 *
 * Ảnh mặc định 16/11 chạy lên dưới thanh trạng thái. Ảnh tải lên là một dải 3:1
 * thấp, nên nằm gọn dưới thanh trạng thái để giờ và pin không đè lên nó.
 */
export function coverHeight(width: number, insetTop: number, uploaded: boolean): number {
  const usable = Math.min(width, MAX_COVER_WIDTH);
  return Math.round(uploaded ? insetTop + usable / UPLOADED_COVER_ASPECT : usable / COVER_ASPECT);
}

interface GroupHeroProps {
  readonly workspace: WorkspaceDetail;
  /** Số tệp và số thành viên như nhóm báo về. */
  readonly documentCount: number;
  readonly memberCount: number;
  readonly onBack: () => void;
  readonly onMenu: () => void;
  readonly onAskAssistant: () => void;
}

export function GroupHero({ workspace, documentCount, memberCount, onBack, onMenu, onAskAssistant }: GroupHeroProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const height = coverHeight(width, insets.top, Boolean(workspace.hasCover));

  return (
    <View style={styles.root}>
      <View style={{ height }} testID="group-cover">
        <WorkspaceCover
          workspaceId={workspace.id}
          name={workspace.name}
          topics={workspace.topics ?? []}
          hasCover={workspace.hasCover}
          version={workspace.updatedAt}
          fit="whole"
          scrim={false}
        />
        {/* Chỉ một vệt ở mép trên, cho giờ và pin đọc được trên ảnh sáng. */}
        <LinearGradient colors={['rgba(0,0,0,0.42)', 'rgba(0,0,0,0)']} style={[styles.topShade, { height: insets.top + 24 }]} pointerEvents="none" />
        <View style={[styles.bar, { top: insets.top }]}>
          <BarButton icon="chevron-left" label="Quay lại" onPress={onBack} />
          <BarButton icon="more-horiz" label="Thêm tuỳ chọn" onPress={onMenu} />
        </View>
      </View>

      <View style={styles.identity}>
        <View style={styles.mark}>
          <GroupMark workspaceId={workspace.id} name={workspace.name} size={MARK_SIZE} />
        </View>
        <Text style={styles.name} numberOfLines={2} accessibilityRole="header">{workspace.name}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {`${VISIBILITY_LABEL[workspace.visibility] ?? 'Workspace'} · ${memberCount} thành viên · ${documentCount} tệp`}
        </Text>
        <TouchableOpacity style={styles.askBtn} onPress={onAskAssistant} accessibilityRole="button" accessibilityLabel="Hỏi Trợ lý AI">
          <UCIcon name="auto-awesome" size={18} color={button.primaryInk} />
          <Text style={styles.askText}>Hỏi Trợ lý AI</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

interface BarButtonProps {
  readonly icon: IconName;
  readonly label: string;
  readonly onPress: () => void;
}

function BarButton({ icon, label, onPress }: BarButtonProps) {
  return (
    <TouchableOpacity style={styles.iconBtn} onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
      <UCIcon name={icon} size={icon === 'chevron-left' ? 26 : 22} color={palette.trenAnh} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: workplace.card },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Cùng chiều cao hàng với dải đầu màn con, nên nút quay lại không đổi chỗ.
  bar: {
    position: 'absolute',
    left: 6,
    right: 12,
    height: SCREEN_HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: button.radius,
    backgroundColor: palette.trenAnhNen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  // Nửa trên đè lên ảnh, nửa dưới nằm trên trang, như ô chữ cái của web.
  mark: {
    alignSelf: 'flex-start',
    marginTop: -MARK_SIZE / 2,
    padding: 3,
    borderRadius: 22,
    backgroundColor: workplace.card,
  },
  name: { ...typography.pageTitle, color: workplace.ink, fontFamily: fonts.bold, marginTop: 8 },
  meta: { ...typography.bodyMd, color: workplace.inkMuted, marginTop: 2 },
  askBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: 14,
    minHeight: 48,
    borderRadius: button.radius,
    backgroundColor: button.primaryBg,
  },
  askText: { ...typography.labelMd, color: button.primaryInk, fontFamily: fonts.bold },
});
