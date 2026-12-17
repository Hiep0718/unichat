import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { UCScreenHeader, headerActionStyle, headerPrimaryActionStyle } from '../../../components/uc-screen-header';
import { palette, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';

interface ChatHeaderProps {
  readonly workspaceName: string;
  /** Tiêu đề cuộc trò chuyện, hoặc "Cuộc trò chuyện mới". */
  readonly title: string;
  readonly isStreaming?: boolean;
  readonly onBack: () => void;
  /** Bỏ trống thì tên nhóm không bấm được. */
  readonly onPickGroup?: () => void;
  readonly onOpenHistory?: () => void;
  readonly onNewChat?: () => void;
}

/**
 * Dải đầu màn chat: nhóm đang hỏi (bấm để đổi), tiêu đề, lịch sử và tạo mới.
 *
 * Chấm màu trước tên nhóm chuyển sang hổ phách khi trợ lý đang trả lời, để
 * trạng thái hiện mà không chiếm thêm một dòng.
 */
export function ChatHeader(props: ChatHeaderProps) {
  const { workspaceName, title, isStreaming = false, onBack, onPickGroup, onOpenHistory, onNewChat } = props;
  const center = (
    <View style={styles.titles}>
      <Pressable
        style={styles.group}
        onPress={onPickGroup}
        disabled={!onPickGroup || isStreaming}
        accessibilityRole="button"
        accessibilityLabel={`Đang hỏi trong ${workspaceName}. Đổi Workspace`}
        testID="chat-header-group"
      >
        <View style={[styles.dot, isStreaming && styles.dotBusy]} />
        <Text style={styles.groupName} numberOfLines={1}>{workspaceName}</Text>
        {onPickGroup && <UCIcon name="keyboard-arrow-down" size={16} color={palette.tot} />}
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>{isStreaming ? 'Trợ lý đang trả lời...' : title}</Text>
    </View>
  );
  const actions = (
    <>
      {onOpenHistory && (
        <Pressable onPress={onOpenHistory} hitSlop={6} style={headerActionStyle} accessibilityRole="button" accessibilityLabel="Lịch sử trò chuyện" testID="chat-header-history">
          <UCIcon name="history" size={22} color={workplace.ink} />
        </Pressable>
      )}
      {onNewChat && (
        <Pressable
          onPress={onNewChat}
          disabled={isStreaming}
          style={({ pressed }) => [headerPrimaryActionStyle, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Cuộc trò chuyện mới"
          testID="chat-header-new"
        >
          <UCIcon name="add" size={22} color={palette.trenAnh} />
        </Pressable>
      )}
    </>
  );
  return <UCScreenHeader title={title} onBack={onBack} backTestID="chat-header-back" center={center} actions={actions} />;
}

const styles = StyleSheet.create({
  titles: { flex: 1, minWidth: 0 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', maxWidth: '100%' },
  dot: { width: 9, height: 9, borderRadius: 3, backgroundColor: palette.tot },
  dotBusy: { backgroundColor: palette.canhBao },
  groupName: { flexShrink: 1, color: palette.tot, fontSize: 13, lineHeight: 18, fontFamily: fonts.bold },
  title: { color: workplace.ink, fontSize: 17, lineHeight: 22, fontFamily: fonts.bold },
  pressed: { opacity: 0.75 },
});
