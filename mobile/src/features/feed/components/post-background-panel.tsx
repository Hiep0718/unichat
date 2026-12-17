import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { palette, radii } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { GRADIENT_END, GRADIENT_START } from '../post-background';

import type { PostBackgroundPreset } from '../post-background';

interface PostBackgroundPanelProps {
  readonly preset: PostBackgroundPreset;
  readonly body: string;
  /** Thấp hơn, cho thẻ trong danh sách và bản xem trước. */
  readonly compact?: boolean;
}

/** Một bài ngắn đặt trên màu đã chọn: chữ lớn, đậm, canh giữa như web. */
export function PostBackgroundPanel({ preset, body, compact = false }: PostBackgroundPanelProps) {
  if (!body.trim()) return null;
  return (
    <LinearGradient
      colors={preset.colors}
      start={GRADIENT_START}
      end={GRADIENT_END}
      style={[styles.panel, compact && styles.compact]}
    >
      <Text style={styles.text} testID="post-background">{body}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  panel: {
    minHeight: 200,
    paddingVertical: 22,
    paddingHorizontal: 20,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: 170 },
  text: { color: palette.trenAnh, fontSize: 20, lineHeight: 28, letterSpacing: -0.2, fontFamily: fonts.bold, textAlign: 'center' },
});
