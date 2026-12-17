import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { FormField, formInput } from '../../../components/uc-form';
import { UCIcon } from '../../../components/uc-icon';
import { palette, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { GroupPickerSheet } from '../../chat/components/group-picker-sheet';
import { GroupMark } from '../../workspaces/components/group-mark';
import { MAX_POST_BODY, MAX_POST_TITLE } from '../feed-api';
import { backgroundFor } from '../post-background';
import { postPath } from '../post-route';
import { BackgroundPicker } from './background-picker';
import { ComposeSuggestions } from './compose-suggestions';
import { MentionInput } from './mention-input';
import { PostAttachmentField } from './post-attachment-field';
import { PostBackgroundPanel } from './post-background-panel';
import { PostLabelPicker } from './post-label-picker';

import type { GroupOption } from '../../chat/components/group-picker-sheet';
import type { WorkspaceItem } from '../../workspaces/workspace-types';
import type { PostComposer } from '../use-post-composer';

interface FieldsProps {
  readonly composer: PostComposer;
  readonly locked: boolean;
}

/** Mọi Workspace đã tham gia đều đăng bài được, kể cả khi chưa có tài liệu. */
function describeForPosting(workspace: WorkspaceItem): GroupOption {
  return { enabled: true, subtitle: `${workspace.memberCount} thành viên` };
}

/** Các ô của bài viết, đúng thứ tự web. Khoá khi đang gửi hoặc khi bài đã đăng. */
export function PostComposerForm({ composer }: { readonly composer: PostComposer }) {
  const busy = composer.status !== null;
  const locked = busy || composer.created !== null;
  return (
    <View style={styles.form}>
      <View style={[styles.form, locked && styles.locked]} testID="post-fields">
        <FormField label="Chọn Workspace" icon="workspaces">
          <GroupField composer={composer} locked={locked} />
        </FormField>
        <FormField label="Loại bài viết">
          <PostLabelPicker labels={composer.labels} value={composer.label} disabled={locked} onPick={composer.pickLabel} />
        </FormField>
        <TitleField composer={composer} locked={locked} />
        <BodyField composer={composer} locked={locked} />
      </View>
      <PostAttachmentField
        files={composer.files}
        role={composer.group?.userRole}
        canAdd={!locked}
        canRemove={!busy}
        onAdd={composer.addFiles}
        onRemove={composer.removeFile}
        onError={composer.reportError}
      >
        {composer.canUseBackground && !locked && (
          <BackgroundPicker value={composer.backgroundKey} disabled={locked} onChange={composer.pickBackground} />
        )}
      </PostAttachmentField>
    </View>
  );
}

function TitleField({ composer, locked }: FieldsProps) {
  const { group, title } = composer;
  // Mở chồng lên màn soạn: quay lại thì bản nháp vẫn còn nguyên.
  const openPost = (postId: string) => group && router.push(postPath({ id: postId, workspaceId: group.id }) as never);
  return (
    <View style={styles.titleField}>
      <FormField label="Tiêu đề" hint={`${title.length}/${MAX_POST_TITLE}`}>
        <TextInput
          style={formInput.box}
          value={title}
          onChangeText={composer.setTitle}
          editable={!locked}
          placeholder="Nhập tiêu đề bài viết..."
          placeholderTextColor={palette.mucMo}
          maxLength={MAX_POST_TITLE}
          accessibilityLabel="Tiêu đề"
          testID="post-title"
        />
      </FormField>
      {!locked && <ComposeSuggestions workspaceId={group?.id} draft={title} onOpenPost={openPost} />}
    </View>
  );
}

function BodyField({ composer, locked }: FieldsProps) {
  const preset = backgroundFor(composer.backgroundKey);
  return (
    <FormField label="Nội dung">
      <MentionInput
        workspaceId={composer.group?.id}
        style={styles.body}
        value={composer.body}
        onChange={composer.setBody}
        editable={!locked}
        // Chỉ bình luận mới gọi trợ lý, nên ô này không được mời gõ @AI.
        placeholder="Viết nội dung... (@tên để nhắc thành viên; hỏi trợ lý bằng @AI trong bình luận)"
        maxLength={MAX_POST_BODY}
        accessibilityLabel="Nội dung"
        testID="post-body"
      />
      {/* Hiện đúng như sẽ đăng: chọn màu từ một ô nhỏ khác với thấy nó sau chữ thật. */}
      {preset && <PostBackgroundPanel preset={preset} body={composer.body} compact />}
    </FormField>
  );
}

function GroupField({ composer, locked }: FieldsProps) {
  const [open, setOpen] = useState(false);
  const { groups, group } = composer;

  if (groups.isError) {
    return (
      <Pressable style={[formInput.box, styles.group]} onPress={() => void groups.refetch()} accessibilityRole="button">
        <Text style={styles.groupEmpty}>Không tải được danh sách Workspace. Chạm để thử lại.</Text>
      </Pressable>
    );
  }
  if (groups.data?.length === 0) {
    return <Text style={styles.none}>Bạn chưa tham gia Workspace nào. Hãy tham gia một Workspace trước.</Text>;
  }
  return (
    <>
      <Pressable
        style={[formInput.box, styles.group]}
        onPress={() => setOpen(true)}
        disabled={locked || groups.isLoading}
        accessibilityRole="button"
        accessibilityLabel={group ? `Đăng vào ${group.name}` : 'Chọn Workspace để đăng'}
        testID="post-group"
      >
        {group && <GroupMark workspaceId={group.id} name={group.name} size={26} />}
        <Text style={group ? styles.groupName : styles.groupEmpty} numberOfLines={1}>
          {group?.name ?? (groups.isLoading ? 'Đang tải...' : 'Chọn Workspace để đăng')}
        </Text>
        <UCIcon name="expand-more" size={22} color={workplace.inkMuted} />
      </Pressable>
      {group && <Text style={styles.target}>Bài viết sẽ đăng vào: {group.name}</Text>}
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
  titleField: { gap: 10 },
  body: { minHeight: 140 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  groupName: { flex: 1, minWidth: 0, color: workplace.ink, fontSize: 15, fontFamily: fonts.regular },
  groupEmpty: { flex: 1, minWidth: 0, color: workplace.inkMuted, fontSize: 15, fontFamily: fonts.regular },
  target: { color: workplace.accent, fontSize: 12, lineHeight: 16, fontFamily: fonts.regular },
  none: { paddingVertical: 12, color: workplace.inkSoft, fontSize: 14, textAlign: 'center', fontFamily: fonts.regular },
});
