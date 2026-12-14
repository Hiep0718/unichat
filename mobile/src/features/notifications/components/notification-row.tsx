import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { formatRelativeTime } from '../../../lib/format-time';
import {
  POST_UNAVAILABLE_TEXT,
  isPostUnavailable,
  notificationIcon,
  notificationSentence,
} from '../notification-presentation';

import type { NotificationItem } from '../notification-api';

interface NotificationRowProps {
  readonly notification: NotificationItem;
  readonly onPress: (notification: NotificationItem) => void;
}

/** Một dòng thông báo: ai làm gì, ở bài nào, bình luận gì, trong Workspace nào, lúc nào. */
export function NotificationRow({ notification, onPress }: NotificationRowProps) {
  const sentence = notificationSentence(notification);
  const meta = [notification.workspaceName, formatRelativeTime(notification.createdAt)].filter(Boolean).join(' · ');
  return (
    <Pressable
      style={({ pressed }) => [styles.row, !notification.isRead && styles.unread, pressed && styles.pressed]}
      onPress={() => onPress(notification)}
      accessibilityRole="button"
      testID={`notification-${notification.id}`}
    >
      <View style={styles.icon}>
        <UCIcon name={notificationIcon(notification.type)} size={19} color={workplace.accent} />
      </View>
      <View style={styles.body}>
        <Text style={styles.text} numberOfLines={4}>
          {sentence.actor ? <Text style={styles.strong}>{`${sentence.actor} `}</Text> : null}
          {sentence.action}
          {sentence.title ? <Text style={styles.strong}>{` “${sentence.title}”`}</Text> : null}
        </Text>
        {notification.replyExcerpt ? (
          <View style={styles.excerpt}>
            <UCIcon name="chat-bubble" size={13} color={workplace.inkMuted} />
            <Text style={styles.quote} numberOfLines={2}>{notification.replyExcerpt}</Text>
          </View>
        ) : null}
        <Text style={styles.meta}>{meta}</Text>
        {isPostUnavailable(notification) ? <Text style={styles.meta}>{POST_UNAVAILABLE_TEXT}</Text> : null}
      </View>
      {notification.isRead ? null : <View style={styles.dot} accessible accessibilityLabel="Chưa đọc" />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: workplace.card,
    borderBottomWidth: 1,
    borderBottomColor: workplace.line,
  },
  unread: { backgroundColor: workplace.accentSoft },
  pressed: { opacity: 0.85 },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: workplace.canvas,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  text: { color: workplace.ink, fontSize: 14, lineHeight: 20, fontFamily: fonts.regular },
  strong: { fontFamily: fonts.semibold },
  excerpt: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingTop: 2 },
  quote: { flex: 1, color: workplace.ink, fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  meta: { color: workplace.inkMuted, fontSize: 12.5, lineHeight: 17, fontFamily: fonts.regular },
  dot: { width: 9, height: 9, marginTop: 6, borderRadius: 5, backgroundColor: workplace.accent },
});
