import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { button, palette, radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { VISIBILITY_OPTIONS } from '../workspace-visibility';

import type { WorkspaceVisibility } from '../workspace-visibility';

interface VisibilityPickerProps {
  readonly value: WorkspaceVisibility;
  readonly disabled: boolean;
  readonly onChange: (value: WorkspaceVisibility) => void;
}

/** Ba chế độ hiển thị, mỗi chế độ nói rõ nó làm gì. */
export function VisibilityPicker({ value, disabled, onChange }: VisibilityPickerProps) {
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {VISIBILITY_OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            style={[styles.option, selected && styles.selected]}
            onPress={() => onChange(option.value)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={`${option.label}. ${option.description}`}
            testID={`visibility-${option.value}`}
          >
            <View style={[styles.icon, selected && styles.iconSelected]}>
              <UCIcon name={option.icon} size={19} color={selected ? button.primaryInk : workplace.inkSoft} />
            </View>
            <View style={styles.texts}>
              <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
              <Text style={styles.description}>{option.description}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: palette.vien,
    borderRadius: radii.lg,
  },
  selected: { borderColor: workplace.accent, backgroundColor: workplace.accentSoft },
  icon: { width: 34, height: 34, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.ke },
  iconSelected: { backgroundColor: button.primaryBg },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  label: { color: workplace.ink, fontSize: 14, lineHeight: 20, fontFamily: fonts.medium },
  labelSelected: { color: workplace.accent },
  description: { color: workplace.inkMuted, fontSize: 12, lineHeight: 17, fontFamily: fonts.regular },
});
