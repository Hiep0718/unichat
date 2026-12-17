import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { palette, radii, spacing, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { topicIcon } from '../workspace-topics';

import type { IconName } from '../../../components/uc-icon';
import type { DiscoverableTopic } from '../workspace-topics';

interface TopicFilterProps {
  readonly topics: readonly DiscoverableTopic[];
  /** Tên chủ đề đang lọc, null là mọi chủ đề. */
  readonly value: string | null;
  readonly onChange: (topic: string | null) => void;
}

/**
 * Lọc tab Khám phá theo chủ đề, một hàng cuộn ngang.
 *
 * Web dồn phần dư vào nút "Thêm"; trên điện thoại vuốt ngang là đủ. Bấm lại
 * chủ đề đang chọn thì bỏ lọc, như web.
 */
export function TopicFilter({ topics, value, onChange }: TopicFilterProps) {
  if (topics.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.bleed}
      contentContainerStyle={styles.row}
      accessibilityLabel="Lọc theo chủ đề"
    >
      <Chip label="Tất cả" on={value === null} onPress={() => onChange(null)} />
      {topics.map((topic) => (
        <Chip
          key={topic.name}
          label={topic.label}
          icon={topicIcon(topic.icon)}
          count={topic.count}
          on={value === topic.name}
          onPress={() => onChange(value === topic.name ? null : topic.name)}
        />
      ))}
    </ScrollView>
  );
}

interface ChipProps {
  readonly label: string;
  readonly icon?: IconName;
  readonly count?: number;
  readonly on: boolean;
  readonly onPress: () => void;
}

function Chip({ label, icon, count, on, onPress }: ChipProps) {
  const ink = on ? workplace.accentInk : workplace.inkSoft;
  return (
    <Pressable
      style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={count === undefined ? label : `${label}, ${count} Workspace`}
    >
      {icon ? <UCIcon name={icon} size={15} color={ink} /> : null}
      <Text style={[styles.text, on && styles.textOn]}>{label}</Text>
      {count === undefined ? null : <Text style={[styles.count, { color: ink }]}>{count}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Tràn ra hai mép màn hình rồi đệm lại bên trong, để chip cuối không bị cắt.
  bleed: { marginHorizontal: -spacing.md },
  row: { gap: 8, paddingHorizontal: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: palette.vien,
    borderRadius: radii.full,
    backgroundColor: palette.nen,
  },
  chipOn: { borderColor: workplace.accent, backgroundColor: workplace.accent },
  pressed: { opacity: 0.85 },
  text: { color: workplace.ink, fontSize: 13, fontFamily: fonts.medium },
  textOn: { color: workplace.accentInk, fontFamily: fonts.semibold },
  count: { fontSize: 12, fontFamily: fonts.semibold },
});
