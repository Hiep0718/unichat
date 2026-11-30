import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { button, palette, workplace } from '../design/tokens';
import { fonts } from '../design/typography';
import { UCIcon } from './uc-icon';

import type { ReactNode } from 'react';

/** Chiều cao hàng đầu của mọi màn con, chưa kể vùng an toàn phía trên. */
export const SCREEN_HEADER_HEIGHT = 56;

interface UCScreenHeaderProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly onBack: () => void;
  /** Màn soạn thảo đóng lại chứ không quay lui, nên dùng dấu X. */
  readonly backIcon?: 'chevron-left' | 'close';
  readonly backLabel?: string;
  readonly backTestID?: string;
  /** Đứng trước tiêu đề, như avatar người đang trò chuyện. */
  readonly leading?: ReactNode;
  /** Thay cho tiêu đề chữ, khi phần giữa bấm được. */
  readonly center?: ReactNode;
  /** Các nút bên phải, cao không quá 40 để hàng không nở ra. */
  readonly actions?: ReactNode;
}

/**
 * Dải đầu sáng của mọi màn con: quay lại, tiêu đề, hành động.
 *
 * Trước đây mỗi màn tự vẽ một dải, cao từ 45 tới 111, nên đi từ màn này sang
 * màn kia nội dung nhảy lên xuống. Ô tìm kiếm hay bộ lọc thuộc về thân màn, đặt
 * ngay dưới dải này chứ không nằm trong nó.
 */
export function UCScreenHeader(props: UCScreenHeaderProps) {
  const { title, subtitle, onBack, backIcon = 'chevron-left', backLabel = 'Quay lại', backTestID } = props;
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top }]} testID="uc-screen-header">
      <View style={styles.row}>
        <Pressable
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          onPress={onBack}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          testID={backTestID}
        >
          <UCIcon name={backIcon} size={backIcon === 'close' ? 24 : 28} color={workplace.ink} />
        </Pressable>
        {props.leading}
        {props.center ?? (
          <View style={styles.titles}>
            <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
            {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
          </View>
        )}
        {props.actions}
      </View>
    </View>
  );
}

/** Nút tròn bên phải dải đầu; bản `headerPrimaryActionStyle` tô màu nhấn. */
export const headerActionStyle = {
  width: 40,
  height: 40,
  borderRadius: button.radius,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};

/** Nút tròn tô màu nhấn, cho hành động chính của màn. */
export const headerPrimaryActionStyle = { ...headerActionStyle, backgroundColor: button.primaryBg };

const styles = StyleSheet.create({
  header: { backgroundColor: palette.nen, borderBottomWidth: 1, borderBottomColor: workplace.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: SCREEN_HEADER_HEIGHT, paddingLeft: 6, paddingRight: 12 },
  back: { width: 40, height: 40, borderRadius: button.radius, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: workplace.canvas },
  titles: { flex: 1, minWidth: 0 },
  title: { color: workplace.ink, fontSize: 17, lineHeight: 22, fontFamily: fonts.bold },
  subtitle: { color: workplace.inkMuted, fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
});
