import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formInput } from '../../../components/uc-form';
import { palette, radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { useMentionableMembers } from '../compose-api';
import { activeMention, insertMention, matchMembers } from '../mention';

import type { TextInputProps } from 'react-native';

interface MentionInputProps extends Pick<TextInputProps, 'placeholder' | 'maxLength' | 'editable' | 'accessibilityLabel' | 'testID' | 'style'> {
  readonly workspaceId: string | undefined;
  readonly value: string;
  readonly onChange: (value: string) => void;
}

interface Selection {
  readonly start: number;
  readonly end: number;
}

/** Ô nhiều dòng gợi ý thành viên khi gõ `@`. */
export function MentionInput({ workspaceId, value, onChange, style, ...rest }: MentionInputProps) {
  const members = useMentionableMembers(workspaceId);
  const [caret, setCaret] = useState(0);
  // Chỉ điều khiển con trỏ đúng một nhịp sau khi chèn tên. Điều khiển thường
  // xuyên làm bàn phím Android nhảy con trỏ trong lúc gõ.
  const [forced, setForced] = useState<Selection | undefined>(undefined);
  const matches = matchMembers(members, activeMention(value, caret));

  const pick = (handle: string) => {
    const next = insertMention(value, caret, handle);
    onChange(next.text);
    setCaret(next.caret);
    setForced({ start: next.caret, end: next.caret });
  };

  return (
    <View>
      <TextInput
        {...rest}
        style={[formInput.box, formInput.multiline, style]}
        value={value}
        onChangeText={onChange}
        placeholderTextColor={palette.mucMo}
        multiline
        selection={forced}
        onSelectionChange={({ nativeEvent }) => {
          setCaret(nativeEvent.selection.end);
          setForced(undefined);
        }}
      />
      {matches.length > 0 && (
        <View style={styles.list} accessibilityRole="list">
          {matches.map((member) => (
            <Pressable
              key={member.userId}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              onPress={() => pick(member.handle)}
              accessibilityRole="button"
              testID={`mention-${member.handle}`}
            >
              <Text style={styles.text}>@{member.handle}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 6, paddingVertical: 4, borderWidth: 1, borderColor: palette.vien, borderRadius: radii.lg, backgroundColor: workplace.card },
  item: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 },
  pressed: { backgroundColor: workplace.accentSoft },
  text: { color: workplace.ink, fontSize: 14, fontFamily: fonts.medium },
});
