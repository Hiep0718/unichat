import React, { useCallback, useEffect } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UCIcon } from '../../src/components/uc-icon';
import { UCScreenHeader } from '../../src/components/uc-screen-header';
import { button, palette, radii, spacing, workplace } from '../../src/design/tokens';
import { fonts } from '../../src/design/typography';
import { PostComposerForm } from '../../src/features/feed/components/post-composer-form';
import { postPath } from '../../src/features/feed/post-route';
import { usePostComposer } from '../../src/features/feed/use-post-composer';
import { confirmDestructive } from '../../src/lib/confirm';
import { useToast } from '../../src/lib/toast-context';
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

function submitText({ created, files }: PostComposer): string {
  if (!created) return 'Đăng';
  return files.length > 0 ? 'Gửi lại tệp' : 'Xem bài';
}

/** Màn soạn bài mới, mở từ Bảng tin hoặc từ trong một nhóm. */
export default function NewPostScreen() {
  const { workspaceId } = useLocalSearchParams<{ workspaceId?: string }>();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const composer = usePostComposer(isValidUuid(workspaceId) ? workspaceId : undefined);

  const close = useCallback(() => closeComposer(composer), [composer]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [close]);

  const submit = async () => {
    const post = await composer.submit();
    if (!post) return;
    showToast({ message: 'Đã đăng bài viết', type: 'success' });
    openPost(post);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ComposerHeader composer={composer} onClose={close} onSubmit={() => void submit()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        <ComposerNotice status={composer.status} error={composer.error} />
        <PostComposerForm composer={composer} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

interface ComposerHeaderProps {
  readonly composer: PostComposer;
  readonly onClose: () => void;
  readonly onSubmit: () => void;
}

function ComposerHeader({ composer, onClose, onSubmit }: ComposerHeaderProps) {
  const disabled = !composer.canSubmit;
  const submit = (
    <Pressable
      style={[styles.submit, disabled && styles.submitDisabled]}
      onPress={onSubmit}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      testID="post-submit"
    >
      {composer.status !== null
        ? <ActivityIndicator size="small" color={palette.trenAnh} />
        : <Text style={styles.submitText}>{submitText(composer)}</Text>}
    </Pressable>
  );
  return (
    <UCScreenHeader title="Tạo bài viết" onBack={onClose} backIcon="close" backLabel="Đóng" backTestID="post-close" actions={submit} />
  );
}

function ComposerNotice({ status, error }: Pick<PostComposer, 'status' | 'error'>) {
  if (status !== null) return <Text style={styles.status} accessibilityLiveRegion="polite">{status}</Text>;
  if (error === null) return null;
  return (
    <View style={styles.error} accessibilityRole="alert">
      <UCIcon name="error-outline" size={18} color={palette.pillHongMuc} />
      <Text style={styles.errorText}>{error}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: workplace.card },
  submit: {
    minWidth: 84,
    minHeight: 40,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: button.radius,
    backgroundColor: button.primaryBg,
  },
  submitDisabled: { backgroundColor: button.disabledBg },
  submitText: { color: button.primaryInk, fontSize: 14.5, fontFamily: fonts.bold },
  content: { padding: spacing.md, gap: spacing.md },
  status: { color: workplace.accent, fontSize: 14, fontFamily: fonts.medium },
  error: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: radii.xl, backgroundColor: palette.pillHongNen },
  errorText: { flex: 1, color: palette.pillHongMuc, fontSize: 14, lineHeight: 20, fontFamily: fonts.medium },
});
