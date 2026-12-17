import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import { UCIcon } from '../../../components/uc-icon';
import { shadows } from '../../../design/shadows';
import { button, palette, spacing } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { newPostPath } from '../post-route';

interface CreatePostFabProps {
  /** Nhóm chọn sẵn khi mở từ trong một nhóm. */
  readonly workspaceId?: string;
  /** Khoảng cách tới đáy, để tránh dock ở các màn có dock. */
  readonly bottom: number;
}

/**
 * Nút nổi mở màn soạn bài.
 *
 * Nút nổi chứ không phải một nút trong hàng điều khiển: trên màn hẹp, viết bài
 * là việc phải với tới được ở bất kỳ vị trí cuộn nào.
 */
export function CreatePostFab({ workspaceId, bottom }: CreatePostFabProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.fab, { bottom }, pressed && styles.pressed]}
      onPress={() => router.push(newPostPath(workspaceId) as never)}
      accessibilityRole="button"
      accessibilityLabel="Tạo bài viết"
      testID="create-post-fab"
    >
      <UCIcon name="edit" size={19} color={palette.trenAnh} />
      <Text style={styles.text}>Tạo bài viết</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: button.radius,
    backgroundColor: button.primaryBg,
    ...shadows.lg,
  },
  pressed: { backgroundColor: button.primaryBgPressed },
  text: { color: palette.trenAnh, fontSize: 14.5, fontFamily: fonts.bold },
});
