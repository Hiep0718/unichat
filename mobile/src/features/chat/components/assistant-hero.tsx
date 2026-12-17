import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { UCIcon } from '../../../components/uc-icon';
import { HERO_SLOT_HEIGHT, UCTabHero, heroButtonStyle } from '../../../components/uc-tab-hero';
import { button, palette, radii, workplace } from '../../../design/tokens';
import { GroupMark } from '../../workspaces/components/group-mark';
import { fonts } from '../../../design/typography';

import type { WorkspaceItem } from '../../workspaces/workspace-types';

/** Giới hạn của Core API cho một câu hỏi. */
export const MIN_QUESTION = 3;
export const MAX_QUESTION = 2000;

interface AssistantHeroProps {
  readonly group: WorkspaceItem | null;
  readonly onPickGroup: () => void;
  /** Mở cuộc trò chuyện mới trống trong nhóm đang chọn. */
  readonly onNewChat: () => void;
  readonly onAsk: (question: string) => void;
}

/**
 * Dải đầu của màn Trợ lý AI: tiêu đề, và ô hỏi ngay kèm nhóm sẽ hỏi.
 *
 * Nhóm luôn hiện rõ ngay dưới ô hỏi, nên không thể vô tình hỏi trên tài liệu
 * của một nhóm khác.
 */
export function AssistantHero({ group, onPickGroup, onNewChat, onAsk }: AssistantHeroProps) {
  const [text, setText] = useState('');
  const trimmed = text.trim();
  const canSend = group !== null && group.documentCount > 0 && trimmed.length >= MIN_QUESTION;

  const send = () => {
    if (!canSend) return;
    onAsk(trimmed);
    setText('');
  };

  return (
    <>
      <UCTabHero
        title="Trợ lý AI"
        testID="assistant-hero"
        subtitle="Câu trả lời luôn kèm nguồn trích dẫn."
        action={
          <Pressable
            style={({ pressed }) => [heroButtonStyle, pressed && styles.pressed]}
            onPress={onNewChat}
            disabled={group === null}
            accessibilityRole="button"
            accessibilityLabel="Cuộc trò chuyện mới"
            testID="assistant-new-chat"
          >
            <UCIcon name="add" size={22} color={palette.trenAnh} />
          </Pressable>
        }
      >
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            // Ngắn và không mang tên nhóm: tên dài xuống dòng sẽ đẩy dải này cao
            // hơn các tab khác. Tên nhóm ở ngay chip bên dưới.
            placeholder={group ? 'Đặt câu hỏi...' : 'Chọn một Workspace để hỏi'}
            accessibilityLabel={group ? `Đặt câu hỏi trong Workspace ${group.name}` : 'Chọn một Workspace để hỏi'}
            placeholderTextColor={palette.mucMo}
            multiline
            // Textarea của web mặc định cao hai hàng. Trên máy thật số này lại
            // khoá ô nhập ở một dòng, nên chỉ đặt cho web.
            numberOfLines={Platform.OS === 'web' ? 1 : undefined}
            maxLength={MAX_QUESTION}
            editable={group !== null}
            testID="assistant-question-input"
          />
          <Pressable
            style={[styles.send, canSend && styles.sendActive]}
            onPress={send}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Gửi câu hỏi"
            accessibilityState={{ disabled: !canSend }}
            testID="assistant-send"
          >
            <UCIcon name="arrow-upward" size={20} color={palette.trenAnh} />
          </Pressable>
        </View>
      </UCTabHero>
      <QuestionScope group={group} onPickGroup={onPickGroup} />
    </>
  );
}

/** Nhóm sẽ được hỏi, ngay dưới ô hỏi; bấm để đổi nhóm. */
function QuestionScope({ group, onPickGroup }: Pick<AssistantHeroProps, 'group' | 'onPickGroup'>) {
  return (
    <View style={styles.scope}>
      <Pressable style={styles.groupChip} onPress={onPickGroup} accessibilityRole="button" testID="assistant-group-chip">
        {group && <GroupMark workspaceId={group.id} name={group.name} size={24} />}
        <Text style={styles.groupLabel}>Hỏi trong</Text>
        <Text style={styles.groupName} numberOfLines={1}>{group?.name ?? 'Chọn Workspace'}</Text>
        <UCIcon name="keyboard-arrow-down" size={18} color={workplace.inkMuted} />
      </Pressable>
      <Text style={styles.hint}>
        {group && group.documentCount === 0
          ? 'Workspace này chưa có tài liệu nên chưa hỏi được.'
          : `Chỉ trả lời từ tài liệu của Workspace ${group?.name ?? ''}.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  scope: { gap: 8, paddingHorizontal: 16, paddingTop: 16 },
  groupChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    maxWidth: '100%',
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 8,
    borderRadius: radii.full,
    backgroundColor: workplace.card,
    borderWidth: 1,
    borderColor: workplace.line,
  },
  groupLabel: { color: workplace.inkMuted, fontSize: 13 },
  groupName: { flexShrink: 1, color: workplace.ink, fontSize: 13.5, fontFamily: fonts.bold },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    minHeight: HERO_SLOT_HEIGHT,
    padding: 6,
    paddingLeft: 16,
    borderRadius: 18,
    backgroundColor: workplace.card,
  },
  input: { flex: 1, minHeight: 44, maxHeight: 120, paddingVertical: 11, fontSize: 16, lineHeight: 22, color: workplace.ink },
  send: { width: 44, height: 44, borderRadius: button.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: button.disabledBg },
  sendActive: { backgroundColor: button.primaryBg },
  hint: { color: workplace.inkMuted, fontSize: 12 },
});
