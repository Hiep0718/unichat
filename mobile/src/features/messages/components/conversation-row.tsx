import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { dock, messenger, palette } from '../../../design/tokens';
import { formatListTime, latestAt, previewOf } from '../conversation-presenter';
import { ConversationAvatar } from './conversation-avatar';
import { fonts } from '../../../design/typography';

import type { Conversation } from '../messages-api';

interface ConversationRowProps {
  readonly conversation: Conversation;
  readonly onOpen: (conversation: Conversation) => void;
}

/** Một dòng trong danh sách tin nhắn: avatar, tên, xem trước, thời gian. */
export const ConversationRow = React.memo(function ConversationRow({
  conversation,
  onOpen,
}: ConversationRowProps) {
  const unread = conversation.unreadCount > 0;
  const time = latestAt(conversation);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => onOpen(conversation)}
      accessibilityRole="button"
      accessibilityLabel={`Mở cuộc trò chuyện với ${conversation.title}`}
      testID={`conversation-row-${conversation.id}`}
    >
      <ConversationAvatar conversation={conversation} size={48} />
      <View style={styles.body}>
        <View style={styles.topLine}>
          <Text style={styles.title} numberOfLines={1}>{conversation.title}</Text>
          {time && (
            <Text style={[styles.time, unread && styles.timeUnread]}>
              {formatListTime(time)}
            </Text>
          )}
        </View>
        <View style={styles.bottomLine}>
          {conversation.lastCall ? (
            <UCIcon name="call" size={14} color={unread ? messenger.theirsInk : messenger.chipInk} />
          ) : null}
          <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
            {previewOf(conversation)}
          </Text>
          {unread && (
            <View style={styles.unread}>
              <Text style={styles.unreadText}>
                {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  pressed: { backgroundColor: messenger.canvas },
  body: { flex: 1, minWidth: 0, gap: 3 },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bottomLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 16, fontFamily: fonts.bold, color: messenger.theirsInk },
  time: { fontSize: 12, fontFamily: fonts.regular, color: messenger.chipInk },
  timeUnread: { color: dock.accent, fontFamily: fonts.semibold },
  preview: { flex: 1, fontSize: 14, fontFamily: fonts.regular, color: messenger.chipInk },
  previewUnread: { color: messenger.theirsInk, fontFamily: fonts.semibold },
  unread: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: dock.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: palette.trenAnh, fontSize: 11, fontFamily: fonts.bold },
});
