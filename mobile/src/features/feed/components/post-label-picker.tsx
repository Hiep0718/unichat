import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { LABEL_TEXT } from '../post-presentation';

import type { IconName } from '../../../components/uc-icon';
import type { PostLabel } from '../feed-types';

const LABEL_ICON: Record<PostLabel, IconName> = {
  QUESTION: 'help-outline',
  DISCUSSION: 'forum',
  ANNOUNCEMENT: 'campaign',
};

interface PostLabelPickerProps {
  /** Chỉ những loại vai trò hiện tại được đăng. */
  readonly labels: readonly PostLabel[];
  readonly value: PostLabel;
  readonly disabled: boolean;
  readonly onPick: (label: PostLabel) => void;
}

/** Chọn loại bài: câu hỏi, thảo luận hoặc thông báo. */
export function PostLabelPicker({ labels, value, disabled, onPick }: PostLabelPickerProps) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {labels.map((label) => {
        const selected = label === value;
        return (
          <Pressable
            key={label}
            style={[styles.chip, selected && styles.chipSelected]}
            onPress={() => onPick(label)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            testID={`post-label-${label}`}
          >
            <UCIcon name={LABEL_ICON[label]} size={17} color={selected ? workplace.accentInk : workplace.inkMuted} />
            <Text style={[styles.text, selected && styles.textSelected]}>{LABEL_TEXT[label]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    backgroundColor: workplace.chip,
  },
  chipSelected: { backgroundColor: workplace.accent },
  text: { color: workplace.inkMuted, fontSize: 13, fontFamily: fonts.medium },
  textSelected: { color: workplace.accentInk, fontFamily: fonts.bold },
});
