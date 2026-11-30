import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { shadows } from '../../../design/shadows';
import { button, palette, radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';

/**
 * Lối vào Trợ lý AI ở đầu tab Nhóm.
 *
 * Bấm là sang màn chat chứ không gửi tại đây: câu hỏi phải thuộc về một nhóm,
 * và việc chọn nhóm nằm ở màn đó.
 */
export function WorkspaceQuickAsk({ onPress }: { readonly onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.ask, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Hỏi UniChat về tài liệu"
    >
      <UCIcon name="auto-awesome" size={18} color={palette.nhan} />
      <Text style={styles.text} numberOfLines={1}>Hỏi UniChat về tài liệu...</Text>
      <View style={styles.send}>
        <UCIcon name="arrow-upward" size={18} color={palette.trenAnh} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ask: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: radii.full,
    backgroundColor: workplace.card,
    ...shadows.card,
  },
  pressed: { opacity: 0.85 },
  text: { flex: 1, color: workplace.inkMuted, fontSize: 15, fontFamily: fonts.regular },
  send: { width: 40, height: 40, borderRadius: button.radius, backgroundColor: button.primaryBg, alignItems: 'center', justifyContent: 'center' },
});
