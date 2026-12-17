import React from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { UCScreenHeader, headerActionStyle } from '../../../components/uc-screen-header';
import { messenger } from '../../../design/tokens';
import { MemberAvatar } from '../../account/components/member-avatar';
import { ConversationAvatar } from './conversation-avatar';

import type { Conversation } from '../messages-api';

interface ThreadHeaderProps {
  /** Null khi danh sách chưa tải xong; tiêu đề tạm hiện thay. */
  readonly conversation: Conversation | null;
  readonly onBack: () => void;
  readonly onCall: () => void;
}

function subtitleOf(conversation: Conversation | null): string {
  if (!conversation) return '';
  if (conversation.kind === 'DIRECT') return 'Tin nhắn riêng';
  return `${conversation.participants.length} thành viên`;
}

/** Dải đầu của luồng chat: quay lại, avatar, tên, và nút gọi cho tin riêng. */
export function ThreadHeader({ conversation, onBack, onCall }: ThreadHeaderProps) {
  const title = conversation?.title ?? 'Tin nhắn';
  const call = conversation?.kind === 'DIRECT' ? (
    <Pressable
      onPress={onCall}
      style={({ pressed }) => [headerActionStyle, styles.call, pressed && styles.callPressed]}
      accessibilityRole="button"
      accessibilityLabel={`Gọi ${title}`}
      testID="thread-call-button"
    >
      <UCIcon name="call" size={20} color={messenger.theirsInk} />
    </Pressable>
  ) : null;

  return (
    <UCScreenHeader
      title={title}
      subtitle={subtitleOf(conversation)}
      onBack={onBack}
      leading={conversation ? <ConversationAvatar conversation={conversation} size={40} /> : <MemberAvatar name={title} size={40} />}
      actions={call}
    />
  );
}

const styles = StyleSheet.create({
  call: { backgroundColor: messenger.field },
  callPressed: { backgroundColor: messenger.line },
});
