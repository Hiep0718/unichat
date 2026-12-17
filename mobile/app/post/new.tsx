import React, { useCallback } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { FormError, FormFooter } from '../../src/components/uc-form';
import { UCScreenHeader } from '../../src/components/uc-screen-header';
import { spacing, workplace } from '../../src/design/tokens';
import { PostComposerForm } from '../../src/features/feed/components/post-composer-form';
import { postPath } from '../../src/features/feed/post-route';
import { usePostComposer } from '../../src/features/feed/use-post-composer';
import { confirmDestructive } from '../../src/lib/confirm';
import { useToast } from '../../src/lib/toast-context';
import { useHardwareBack } from '../../src/lib/use-hardware-back';
import { isValidUuid } from '../../src/lib/uuid';

import type { CreatedPost, PostComposer } from '../../src/features/feed/use-post-composer';

function leave(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/feed' as never);
}

/** Thay màn soạn bằng bài vừa đăng, để "quay lại" về danh sách chứ không về bản nháp. */
function openPost(post: CreatedPost): void {
  router.replace(postPath({ ...post, isBookmarked: false }) as never);
}

/** Đóng màn soạn: không bao giờ cắt ngang việc gửi hay làm mất bản nháp mà không hỏi. */
function closeComposer({ status, created, dirty }: PostComposer): void {
  if (status !== null) return;
  if (created) {
    openPost(created);
    return;
  }
  if (!dirty) {
    leave();
    return;
  }
  confirmDestructive({
    title: 'Bỏ bài viết này?',
    message: 'Nội dung bạn đã nhập sẽ không được lưu lại.',
    confirmText: 'Bỏ bài viết',
    onConfirm: leave,
  });
}

function submitText({ created, files, status }: PostComposer): string {
  if (status !== null) return created ? 'Đang gửi...' : 'Đang đăng...';
  if (!created) return 'Đăng bài';
  return files.length > 0 ? 'Gửi lại tệp' : 'Xem bài';
}

/** Màn soạn bài mới, mở từ Bảng tin hoặc từ trong một nhóm. */
export default function NewPostScreen() {
  const { workspaceId } = useLocalSearchParams<{ workspaceId?: string }>();
  const { showToast } = useToast();
  const composer = usePostComposer(isValidUuid(workspaceId) ? workspaceId : undefined);

  const close = useCallback(() => closeComposer(composer), [composer]);

  useHardwareBack(close);

  const submit = async () => {
    const post = await composer.submit();
    if (!post) return;
    showToast({ message: 'Đã đăng bài viết', type: 'success' });
    openPost(post);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <UCScreenHeader title="Tạo bài viết mới" onBack={close} backIcon="close" backLabel="Đóng" backTestID="post-close" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PostComposerForm composer={composer} />
      </ScrollView>
      <FormError message={composer.error} />
      <FormFooter
        onCancel={close}
        cancelDisabled={composer.status !== null}
        submitLabel={submitText(composer)}
        onSubmit={() => void submit()}
        disabled={!composer.canSubmit}
        busy={composer.status !== null}
        status={composer.created ? composer.status : null}
        submitTestID="post-submit"
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: workplace.card },
  scroll: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xl, gap: 20 },
});
