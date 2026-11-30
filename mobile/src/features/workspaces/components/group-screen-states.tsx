/**
 * Trạng thái chờ và lỗi của màn hình một nhóm.
 *
 * Bộ khung lúc tải vẽ đúng hình dạng màn thật — dải ảnh bìa, tên nhóm, thanh
 * tab, vài thẻ — để khi dữ liệu về, nội dung hiện vào đúng chỗ thay vì cả màn nhảy từ
 * một thẻ xám lẻ loi sang một dải bìa tối. Nút quay lại dùng được ngay, vì
 * người dùng không nên bị giữ lại chỉ để chờ một màn họ đã đổi ý.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UCIcon } from '../../../components/uc-icon';
import { SCREEN_HEADER_HEIGHT } from '../../../components/uc-screen-header';
import { UCSkeleton, UCSkeletonCard } from '../../../components/uc-skeleton';
import { button, palette, radii, spacing, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { coverHeight } from './group-hero';

/** Họ xanh đậm của dải đầu, giữ chỗ cho ảnh bìa. */
const DARK = [palette.rayNen, palette.rayNoi] as const;

function BackButton({ onBack }: { readonly onBack: () => void }) {
  return (
    <Pressable style={styles.iconBtn} onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Quay lại" testID="group-back">
      <UCIcon name="chevron-left" size={26} color={palette.trenAnh} />
    </Pressable>
  );
}

/** Khung chờ mô phỏng dải bìa, thanh tab và danh sách. */
export function GroupLoadingSkeleton({ onBack }: { readonly onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <View style={styles.screen} testID="group-loading" accessibilityLabel="Đang tải Workspace" accessibilityState={{ busy: true }}>
      <LinearGradient colors={DARK} style={{ height: coverHeight(width, insets.top, false) }}>
        <View style={[styles.bar, { marginTop: insets.top }]}>
          <BackButton onBack={onBack} />
        </View>
      </LinearGradient>
      <View style={styles.identity}>
        <View style={styles.mark}>
          <UCSkeleton width={64} height={64} radius={radii.xl} />
        </View>
        <UCSkeleton width="70%" height={24} radius={6} style={styles.gapTop} />
        <UCSkeleton width="50%" height={14} radius={4} style={styles.gapTop} />
        <UCSkeleton height={48} radius={button.radius} style={styles.ask} />
      </View>
      <View style={styles.tabs}>
        {[64, 40, 82, 70].map((width) => (
          <UCSkeleton key={width} width={width} height={14} radius={4} />
        ))}
      </View>
      <View style={styles.cards}>
        <UCSkeletonCard />
        <UCSkeletonCard />
      </View>
    </View>
  );
}

interface GroupErrorStateProps {
  /** Lỗi mạng thì có thử lại; nhóm không tồn tại thì không. */
  readonly kind: 'failed' | 'missing';
  readonly onBack: () => void;
  readonly onRetry: () => void;
}

/** Không tải được nhóm, hoặc nhóm không tồn tại / không còn quyền xem. */
export function GroupErrorState({ kind, onBack, onRetry }: GroupErrorStateProps) {
  const insets = useSafeAreaInsets();
  const failed = kind === 'failed';
  return (
    <View style={styles.screen}>
      <LinearGradient colors={DARK} style={{ paddingTop: insets.top }}>
        <View style={styles.bar}>
          <BackButton onBack={onBack} />
        </View>
      </LinearGradient>
      <View style={styles.errorBody}>
        <UCIcon name={failed ? 'cloud-off' : 'search-off'} size={40} color={workplace.inkMuted} />
        <Text style={styles.errorTitle}>{failed ? 'Không tải được Workspace' : 'Không tìm thấy Workspace này'}</Text>
        <Text style={styles.errorText}>
          {failed ? 'Kiểm tra kết nối rồi thử lại.' : 'Workspace có thể đã bị xoá, hoặc bạn không còn là thành viên.'}
        </Text>
        {failed && (
          <Pressable style={styles.retry} onPress={onRetry} accessibilityRole="button" testID="group-retry">
            <Text style={styles.retryText}>Thử lại</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: workplace.canvas },
  bar: { height: SCREEN_HEADER_HEIGHT, paddingLeft: 6, justifyContent: 'center' },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: button.radius,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, backgroundColor: workplace.card },
  mark: { alignSelf: 'flex-start', marginTop: -32, padding: 3, borderRadius: 22, backgroundColor: workplace.card },
  gapTop: { marginTop: 8 },
  ask: { marginTop: 14 },
  tabs: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    backgroundColor: workplace.card,
    borderBottomWidth: 1,
    borderBottomColor: workplace.line,
  },
  cards: { padding: spacing.md, gap: spacing.md },
  errorBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: spacing.xl },
  errorTitle: { color: workplace.ink, fontSize: 17, fontFamily: fonts.bold, textAlign: 'center' },
  errorText: { color: workplace.inkMuted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  retry: { marginTop: 8, paddingHorizontal: 22, paddingVertical: 12, borderRadius: button.radius, backgroundColor: button.primaryBg },
  retryText: { color: button.primaryInk, fontSize: 14, fontFamily: fonts.bold },
});
