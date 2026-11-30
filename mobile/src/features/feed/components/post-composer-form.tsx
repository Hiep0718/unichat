import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { palette, radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { GroupPickerSheet } from '../../chat/components/group-picker-sheet';
import { GroupMark } from '../../workspaces/components/group-mark';
import { MAX_POST_BODY, MAX_POST_TITLE } from '../feed-api';
import { PostAttachmentField } from './post-attachment-field';
import { PostLabelPicker } from './post-label-picker';

import type { GroupOption } from '../../chat/components/group-picker-sheet';
import type { WorkspaceItem } from '../../workspaces/workspace-types';
import type { PostComposer } from '../use-post-composer';

/** Mọi nhóm đã tham gia đều đăng bài được, kể cả nhóm chưa có tài liệu. */
function describeForPosting(workspace: WorkspaceItem): GroupOption {
  return { enabled: true, subtitle: `${workspace.memberCount} thành viên` };
}

/** Các ô nhập của bài viết. Khoá lại khi đang gửi hoặc khi bài đã đăng. */
export function PostComposerForm({ composer }: { readonly composer: PostComposer }) {
  const busy = composer.status !== null;
  const locked = busy || composer.created !== null;
  return (
    <View style={styles.form}>
      <View style={[styles.form, locked && styles.locked]} testID="post-fields">
        <Field label="Workspace">
          <GroupField composer={composer} disabled={locked} />
        </Field>
        <Field label="Loại bài viết">
          <PostLabelPicker labels={composer.labels} value={composer.label} disabled={locked} onPick={composer.pickLabel} />
        </Field>
        <Field label="Tiêu đề" note={`${composer.title.length}/${MAX_POST_TITLE}`}>
          <TextInput
            style={styles.input}
            value={composer.title}
            onChangeText={composer.setTitle}
            editable={!locked}
            placeholder="Nhập tiêu đề bài viết..."
            placeholderTextColor={palette.mucMo}
            maxLength={MAX_POST_TITLE}
            accessibilityLabel="Tiêu đề"
            testID="post-title"
          />
        </Field>
        <Field label="Nội dung">
          <TextInput
            style={[styles.input, styles.body]}
            value={composer.body}
            onChangeText={composer.setBody}
            editable={!locked}
            // Chỉ bình luận mới gọi trợ lý, nên ô này không được mời gõ @AI.
            placeholder="Viết nội dung... (hỏi trợ lý bằng @AI trong bình luận)"
            placeholderTextColor={palette.mucMo}
            maxLength={MAX_POST_BODY}
            multiline
            accessibilityLabel="Nội dung"
            testID="post-body"
          />
        </Field>
      </View>
      <PostAttachmentField
        files={composer.files}
        role={composer.group?.userRole}
        canAdd={!locked}
        canRemove={!busy}
        onAdd={composer.addFiles}
        onRemove={composer.removeFile}
        onError={composer.reportError}
      />
    </View>
  );
}

interface FieldProps {
  readonly label: string;
  readonly note?: string;
  readonly children: React.ReactNode;
}

function Field({ label, note, children }: FieldProps) {
  return (
    <View style={styles.field}>
      <View style={styles.fieldHead}>
        <Text style={styles.label}>{label}</Text>
        {note && <Text style={styles.note}>{note}</Text>}
      </View>
      {children}
    </View>
  );
}

function GroupField({ composer, disabled }: { readonly composer: PostComposer; readonly disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const { groups, group } = composer;

  if (groups.isError) {
    return (
      <Pressable style={styles.group} onPress={() => void groups.refetch()} accessibilityRole="button">
        <Text style={styles.groupEmpty}>Không tải được danh sách Workspace. Chạm để thử lại.</Text>
      </Pressable>
    );
  }
  return (
    <>
      <Pressable
        style={styles.group}
        onPress={() => setOpen(true)}
        disabled={disabled || groups.isLoading}
        accessibilityRole="button"
        accessibilityLabel={group ? `Đăng vào ${group.name}` : 'Chọn Workspace để đăng'}
        testID="post-group"
      >
        {group && <GroupMark workspaceId={group.id} name={group.name} size={32} />}
        <Text style={group ? styles.groupName : styles.groupEmpty} numberOfLines={1}>
          {group?.name ?? (groups.isLoading ? 'Đang tải Workspace...' : 'Chọn Workspace để đăng')}
        </Text>
        <UCIcon name="expand-more" size={22} color={workplace.inkMuted} />
      </Pressable>
      <GroupPickerSheet
        visible={open}
        title="Đăng vào..."
        describe={describeForPosting}
        recent={[]}
        others={groups.data ?? []}
        selectedId={group?.id ?? null}
        onPick={(workspace) => {
          composer.pickGroup(workspace.id);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  locked: { opacity: 0.55 },
  field: { gap: 8 },
  fieldHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: workplace.ink, fontSize: 14, fontFamily: fonts.bold },
  note: { color: workplace.inkMuted, fontSize: 12.5, fontFamily: fonts.regular },
  input: {
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: radii.xl,
    backgroundColor: workplace.chip,
    color: workplace.ink,
    fontSize: 15,
    fontFamily: fonts.regular,
  },
  body: { minHeight: 150, textAlignVertical: 'top', lineHeight: 21 },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 14,
    borderRadius: radii.xl,
    backgroundColor: workplace.chip,
  },
  groupName: { flex: 1, minWidth: 0, color: workplace.ink, fontSize: 15, fontFamily: fonts.semibold },
  groupEmpty: { flex: 1, minWidth: 0, color: workplace.inkMuted, fontSize: 15, fontFamily: fonts.regular },
});
