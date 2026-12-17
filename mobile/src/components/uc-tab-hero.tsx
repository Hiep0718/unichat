/**
 * Dải đầu tối dùng chung cho cả năm tab, và luôn cao bằng nhau.
 *
 * Nền là họ màu thanh bên của web (`--ray-*`), tiêu đề là `--font-page-title`,
 * tức cùng vai với `PageHeader` ở web.
 *
 * Trước đây mỗi tab tự vẽ dải của mình với chuyển màu, cỡ chữ và trang trí
 * lệch nhau một chút. Gom về một chỗ thì đổi một lần là mọi tab đổi theo, và
 * người dùng chuyển tab không thấy đầu trang nhảy kích thước hay màu.
 *
 * Ba hàng có chiều cao tối thiểu cố định: tiêu đề, một dòng phụ, và một ô nội
 * dung. Dòng phụ và ô nội dung là bắt buộc, vì thiếu một trong hai là dải thấp
 * đi. Phần nào cao hơn ô nội dung thì đặt ở thân màn. Chiều cao là tối thiểu chứ
 * không phải cố định, để cỡ chữ lớn của máy không bị cắt.
 *
 * Dải chạy hẳn lên dưới thanh trạng thái, nên khi tab đang hiện, chữ trên
 * thanh trạng thái được chuyển sang màu sáng và trả lại khi rời tab.
 */
import React, { useCallback } from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { button, palette } from '../design/tokens';
import { fonts, typography } from '../design/typography';

import type { ReactNode } from 'react';

/** Chiều cao hàng tiêu đề; đủ cho nút tròn 42. */
const TITLE_ROW_HEIGHT = 44;

/** Chiều cao ô nội dung dưới tiêu đề; mọi tab lấp đầy đúng ô này. */
export const HERO_SLOT_HEIGHT = 56;

interface UCTabHeroProps {
  readonly title: string;
  /** Một dòng; dài hơn thì bị rút gọn. */
  readonly subtitle: string;
  /** Nút ở góc phải hàng tiêu đề. */
  readonly action?: ReactNode;
  /** Ô nội dung: ô hỏi, thẻ hồ sơ, số liệu..., cao `HERO_SLOT_HEIGHT`. */
  readonly children: ReactNode;
  readonly testID?: string;
}

/** Dải đầu tối với tiêu đề lớn, dòng phụ và nội dung tuỳ tab. */
export function UCTabHero({ title, subtitle, action, children, testID }: UCTabHeroProps) {
  const insets = useSafeAreaInsets();
  useFocusEffect(
    useCallback(() => {
      StatusBar.setBarStyle('light-content');
      return () => StatusBar.setBarStyle('dark-content');
    }, []),
  );

  return (
    <View style={styles.wrap} testID={testID}>
      <LinearGradient
        colors={[palette.rayNen, palette.rayNen, palette.rayNoi]}
        locations={[0, 0.55, 1]}
        start={{ x: 0.05, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(90,155,252,0.28)', 'rgba(90,155,252,0)']}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.body, { paddingTop: insets.top + 12 }]}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
          {action}
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
        <View style={styles.slot}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden', backgroundColor: palette.rayNen },
  body: { paddingHorizontal: 20, paddingBottom: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: TITLE_ROW_HEIGHT },
  // Cỡ tiêu đề trang của web (`--font-page-title`): chuyển tab không thấy tiêu đề đổi cỡ.
  title: { flexShrink: 1, color: palette.rayMuc, ...typography.pageTitle },
  subtitle: { color: palette.rayMucNhat, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, marginTop: 4 },
  slot: { minHeight: HERO_SLOT_HEIGHT, marginTop: 16, justifyContent: 'center' },
});

/** Nút icon tròn mờ trên nền tối, cho góc phải của dải đầu. */
export const heroButtonStyle = {
  width: 42,
  height: 42,
  borderRadius: button.radius,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  backgroundColor: palette.trenAnhNut,
  borderWidth: 1,
  borderColor: palette.trenAnhNutVien,
};
