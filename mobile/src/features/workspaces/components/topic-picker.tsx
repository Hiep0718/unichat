import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { palette, radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { MAX_TOPICS_PER_WORKSPACE, toTopicBands, topicIcon, useWorkspaceTopics } from '../workspace-topics';

import type { WorkspaceTopicOption } from '../workspace-topics';

interface TopicPickerProps {
  readonly value: readonly string[];
  readonly disabled: boolean;
  readonly onToggle: (name: string) => void;
}

/** Chọn tối đa ba chủ đề, gom theo mảng như web. */
export function TopicPicker({ value, disabled, onToggle }: TopicPickerProps) {
  const { data, isLoading } = useWorkspaceTopics();
  const bands = useMemo(() => toTopicBands(data ?? []), [data]);
  const full = value.length >= MAX_TOPICS_PER_WORKSPACE;

  if (isLoading) return <Text style={styles.hint}>Đang tải chủ đề…</Text>;
  // Chủ đề là tuỳ chọn, nên tải hỏng không được chặn cả biểu mẫu.
  if (!data) return <Text style={styles.hint}>Không tải được danh sách chủ đề.</Text>;

  return (
    <View style={styles.picker}>
      <View style={styles.head}>
        <Text style={[styles.hint, styles.grow]}>
          Chọn tối đa {MAX_TOPICS_PER_WORKSPACE} chủ đề để Workspace xuất hiện đúng chỗ ở trang Khám phá. Có thể bỏ trống.
        </Text>
        <Text style={[styles.count, full && styles.countFull]} accessibilityLiveRegion="polite">
          {value.length}/{MAX_TOPICS_PER_WORKSPACE}
        </Text>
      </View>
      {bands.map((band) => (
        <View key={band.group} style={styles.band}>
          <Text style={styles.bandTitle}>{band.groupLabel.toUpperCase()}</Text>
          <View style={styles.options}>
            {band.topics.map((topic) => {
              const picked = value.includes(topic.name);
              return <TopicChip key={topic.name} topic={topic} picked={picked} disabled={disabled || (!picked && full)} onToggle={onToggle} />;
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

interface TopicChipProps {
  readonly topic: WorkspaceTopicOption;
  readonly picked: boolean;
  readonly disabled: boolean;
  readonly onToggle: (name: string) => void;
}

/** Chip đã chọn đổi cả icon, để trạng thái không chỉ dựa vào màu. */
function TopicChip({ topic, picked, disabled, onToggle }: TopicChipProps) {
  return (
    <Pressable
      style={[styles.chip, picked && styles.chipPicked, disabled && !picked && styles.chipOff]}
      onPress={() => onToggle(topic.name)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: picked, disabled }}
      testID={`topic-${topic.name}`}
    >
      <UCIcon name={picked ? 'check' : topicIcon(topic.icon)} size={15} color={picked ? workplace.accentInk : workplace.inkSoft} />
      <Text style={[styles.chipText, picked && styles.chipTextPicked]}>{topic.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  picker: { gap: 16 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  grow: { flex: 1 },
  hint: { color: workplace.inkSoft, fontSize: 13, lineHeight: 19, fontFamily: fonts.regular },
  count: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: radii.full,
    overflow: 'hidden',
    backgroundColor: palette.ke,
    color: workplace.inkSoft,
    fontSize: 12,
    fontFamily: fonts.semibold,
  },
  countFull: { backgroundColor: workplace.accent, color: workplace.accentInk },
  band: { gap: 8 },
  bandTitle: { color: workplace.inkSoft, fontSize: 11, letterSpacing: 0.6, fontFamily: fonts.bold },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: palette.vien,
    borderRadius: radii.full,
    backgroundColor: palette.beMat,
  },
  chipPicked: { borderColor: workplace.accent, backgroundColor: workplace.accent },
  chipOff: { opacity: 0.4 },
  chipText: { color: workplace.ink, fontSize: 13, fontFamily: fonts.regular },
  chipTextPicked: { color: workplace.accentInk, fontFamily: fonts.semibold },
});
