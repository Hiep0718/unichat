import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Lớp tối ở nửa dưới thẻ nhóm, cùng các nấc với `.workspace-card__scrim` của web.
 *
 * Chỉ nửa dưới: bản trước phủ đều 52% lên cả thẻ nên ảnh nào cũng ra gần đen.
 */
export function CoverScrim() {
  return (
    <LinearGradient
      colors={['rgba(2,6,23,0)', 'rgba(2,6,23,0.03)', 'rgba(2,6,23,0.24)', 'rgba(2,6,23,0.46)']}
      locations={[0, 0.28, 0.58, 1]}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    />
  );
}
