import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { UCIcon } from '../../../components/uc-icon';
import { palette, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { GRADIENT_END, GRADIENT_START, POST_BACKGROUNDS } from '../post-background';

import type { PostBackgroundKey } from '../post-background';

interface BackgroundPickerProps {
  readonly value: PostBackgroundKey | null;
  readonly disabled: boolean;
  readonly onChange: (key: PostBackgroundKey | null) => void;
}

/** Hàng ô màu chọn nền bài viết, ô đầu là không dùng nền. */
export function BackgroundPicker({ value, disabled, onChange }: BackgroundPickerProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Nền bài viết</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        <Swatch label="Không dùng nền" selected={value === null} disabled={disabled} onPress={() => onChange(null)}>
          <View style={[styles.fill, styles.none]}>
            <UCIcon name="format-color-reset" size={16} color={workplace.inkSoft} />
          </View>
        </Swatch>
        {POST_BACKGROUNDS.map((preset) => (
          <Swatch
            key={preset.key}
            label={preset.label}
            selected={value === preset.key}
            disabled={disabled}
            onPress={() => onChange(preset.key)}
          >
            <LinearGradient colors={preset.colors} start={GRADIENT_START} end={GRADIENT_END} style={styles.fill} />
          </Swatch>
        ))}
      </View>
    </View>
  );
}

interface SwatchProps {
  readonly label: string;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly children: React.ReactNode;
}

function Swatch({ label, selected, disabled, onPress, children }: SwatchProps) {
  return (
    <Pressable
      // Viền luôn có, chỉ đổi màu, để chọn không làm hàng xê dịch.
      style={[styles.swatch, selected && styles.swatchSelected]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={label}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { color: workplace.inkSoft, fontSize: 12, lineHeight: 16, fontFamily: fonts.semibold },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  swatch: { width: 40, height: 40, padding: 2, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  swatchSelected: { borderColor: workplace.ink },
  fill: { flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  none: { backgroundColor: palette.ke },
});
