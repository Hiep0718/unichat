import React, { useCallback } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput } from 'react-native';
import { router } from 'expo-router';

import { FormError, FormField, FormFooter, formInput } from '../../src/components/uc-form';
import { UCScreenHeader } from '../../src/components/uc-screen-header';
import { palette, spacing, workplace } from '../../src/design/tokens';
import { TopicPicker } from '../../src/features/workspaces/components/topic-picker';
import { VisibilityPicker } from '../../src/features/workspaces/components/visibility-picker';
import { MAX_WORKSPACE_DESCRIPTION, MAX_WORKSPACE_NAME, useCreateWorkspace } from '../../src/features/workspaces/use-create-workspace';
import { confirmDestructive } from '../../src/lib/confirm';
import { useToast } from '../../src/lib/toast-context';
import { useHardwareBack } from '../../src/lib/use-hardware-back';

import type { WorkspaceDraft } from '../../src/features/workspaces/use-create-workspace';

function leave(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)' as never);
}

/** Không cắt ngang việc tạo, và không bỏ bản nháp mà không hỏi. */
function closeForm({ busy, dirty }: WorkspaceDraft): void {
  if (busy) return;
  if (!dirty) {
    leave();
    return;
  }
  confirmDestructive({
    title: 'Bỏ Workspace này?',
    message: 'Nội dung bạn đã nhập sẽ không được lưu lại.',
    confirmText: 'Bỏ Workspace',
    onConfirm: leave,
  });
}

/** Màn tạo Workspace, cùng các ô và chữ với hộp thoại của web. */
export default function NewWorkspaceScreen() {
  const draft = useCreateWorkspace();
  const { showToast } = useToast();
  const close = useCallback(() => closeForm(draft), [draft]);
  useHardwareBack(close);

  const submit = async () => {
    if (!(await draft.submit())) return;
    showToast({ message: 'Đã tạo Workspace', type: 'success' });
    leave();
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <UCScreenHeader title="Tạo Workspace mới" onBack={close} backIcon="close" backLabel="Đóng" backTestID="workspace-close" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <WorkspaceFields draft={draft} />
      </ScrollView>
      <FormError message={draft.error} />
      <FormFooter
        onCancel={close}
        cancelDisabled={draft.busy}
        submitLabel={draft.busy ? 'Đang tạo...' : 'Tạo Workspace'}
        onSubmit={() => void submit()}
        disabled={draft.busy}
        busy={draft.busy}
        submitTestID="workspace-submit"
      />
    </KeyboardAvoidingView>
  );
}

function WorkspaceFields({ draft }: { readonly draft: WorkspaceDraft }) {
  return (
    <>
      <FormField label="Tên Workspace" required hint={`${draft.name.length}/${MAX_WORKSPACE_NAME} ký tự`}>
        <TextInput
          style={formInput.box}
          value={draft.name}
          onChangeText={draft.setName}
          editable={!draft.busy}
          placeholder="Ví dụ: Tài liệu môn Trí tuệ nhân tạo"
          placeholderTextColor={palette.mucMo}
          maxLength={MAX_WORKSPACE_NAME}
          accessibilityLabel="Tên Workspace"
          testID="workspace-name"
        />
      </FormField>
      <FormField label="Mô tả" hint={`${draft.description.length}/${MAX_WORKSPACE_DESCRIPTION} ký tự`}>
        <TextInput
          style={[formInput.box, formInput.multiline, styles.description]}
          value={draft.description}
          onChangeText={draft.setDescription}
          editable={!draft.busy}
          placeholder="Mô tả ngắn gọn về Workspace này..."
          placeholderTextColor={palette.mucMo}
          maxLength={MAX_WORKSPACE_DESCRIPTION}
          multiline
          accessibilityLabel="Mô tả"
          testID="workspace-description"
        />
      </FormField>
      <FormField label="Chế độ hiển thị">
        <VisibilityPicker value={draft.visibility} disabled={draft.busy} onChange={draft.setVisibility} />
      </FormField>
      <FormField label="Chủ đề">
        <TopicPicker value={draft.topics} disabled={draft.busy} onToggle={draft.toggleTopic} />
      </FormField>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: workplace.card },
  scroll: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl, gap: 20 },
  description: { minHeight: 84 },
});
