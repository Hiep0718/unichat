import { StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { palette, radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { topicIcon, useWorkspaceTopics, visibleTopics } from '../workspace-topics';

/** Một thẻ đủ chỗ cho hai chủ đề trên một hàng; trang Workspace hiện đủ ba. */
export const CARD_TOPIC_LIMIT = 2;

interface TopicChipsProps {
  readonly topics: readonly string[] | undefined;
  /**
   * Đặt trên ảnh bìa: nền tối mờ, tối đa {@link CARD_TOPIC_LIMIT} nhãn và chỉ
   * một hàng. Thẻ cao đúng bằng ảnh nên thêm hàng thứ hai là đẩy tên ra ngoài.
   */
  readonly onCover?: boolean;
}

/** Chủ đề của một Workspace, chỉ để đọc; không có chủ đề nào thì không vẽ gì. */
export function TopicChips({ topics, onCover = false }: TopicChipsProps) {
  const { data } = useWorkspaceTopics();
  const known = visibleTopics(data, topics ?? [], onCover ? CARD_TOPIC_LIMIT : undefined);
  if (known.length === 0) return null;

  const ink = onCover ? palette.trenAnh : workplace.inkSoft;
  return (
    <View style={[styles.row, !onCover && styles.wrap]}>
      {known.map((topic) => (
        <View key={topic.name} style={[styles.chip, onCover ? styles.chipOnCover : styles.chipOnPage]}>
          <UCIcon name={topicIcon(topic.icon)} size={onCover ? 12 : 14} color={ink} />
          <Text style={[styles.text, { color: ink }, onCover && styles.textOnCover]} numberOfLines={1}>
            {topic.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  wrap: { flexWrap: 'wrap', gap: 8 },
  // Co lại được, để hai nhãn dài rút gọn chữ thay vì tràn khỏi thẻ.
  chip: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radii.full },
  chipOnCover: { paddingHorizontal: 9, paddingVertical: 4, backgroundColor: palette.trenAnhNen },
  chipOnPage: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: palette.vien,
    backgroundColor: palette.beMat,
  },
  text: { flexShrink: 1, fontSize: 13, fontFamily: fonts.medium },
  textOnCover: { fontSize: 11, fontFamily: fonts.semibold },
});
