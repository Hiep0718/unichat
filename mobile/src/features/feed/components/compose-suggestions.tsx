import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { palette, radii, workplace } from '../../../design/tokens';
import { fonts } from '../../../design/typography';
import { useComposeSuggestions } from '../compose-api';

import type { SimilarPost } from '../compose-api';

interface ComposeSuggestionsProps {
  readonly workspaceId: string | undefined;
  /** Tiêu đề đang gõ. */
  readonly draft: string;
  /** Mở bài đã có để đọc, thay vì đăng trùng. */
  readonly onOpenPost: (postId: string) => void;
}

/** Trước khi đăng: trợ lý có gì để đọc, và đã có ai hỏi giống vậy chưa. */
export function ComposeSuggestions({ workspaceId, draft, onOpenPost }: ComposeSuggestionsProps) {
  const suggestion = useComposeSuggestions(workspaceId, draft);
  if (!suggestion) return null;
  const { similarPosts, documentCount } = suggestion;
  return (
    <View style={styles.wrap}>
      <LibraryHint documentCount={documentCount} />
      {similarPosts.length > 0 && (
        <View style={styles.matches}>
          <View style={styles.row}>
            <UCIcon name="lightbulb-outline" size={16} color={workplace.ink} />
            <Text style={styles.heading}>Đã có {similarPosts.length} bài tương tự trong Workspace</Text>
          </View>
          {similarPosts.map((post) => <SimilarRow key={post.id} post={post} onOpen={onOpenPost} />)}
        </View>
      )}
    </View>
  );
}

function LibraryHint({ documentCount }: { readonly documentCount: number }) {
  const empty = documentCount === 0;
  return (
    <View style={styles.row}>
      <UCIcon name={empty ? 'info-outline' : 'auto-awesome'} size={15} color={workplace.inkSoft} />
      <Text style={styles.library}>
        {empty
          ? 'Workspace chưa có tài liệu nào được duyệt, nên trợ lý AI chưa trả lời được.'
          : `Workspace có ${documentCount} tài liệu — có thể nhắc @AI trong bình luận để hỏi.`}
      </Text>
    </View>
  );
}

interface SimilarRowProps {
  readonly post: SimilarPost;
  readonly onOpen: (postId: string) => void;
}

function SimilarRow({ post, onOpen }: SimilarRowProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      onPress={() => onOpen(post.id)}
      accessibilityRole="button"
      testID={`similar-${post.id}`}
    >
      <Text style={styles.title} numberOfLines={1}>{post.title}</Text>
      {post.resolved ? (
        <View style={styles.solved}>
          <UCIcon name="check-circle" size={13} color={workplace.accent} />
          <Text style={[styles.meta, styles.resolved]}>Đã có lời giải</Text>
        </View>
      ) : (
        <Text style={styles.meta}>{post.replyCount} bình luận</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  library: { flex: 1, color: workplace.inkSoft, fontSize: 12, lineHeight: 17, fontFamily: fonts.regular },
  matches: { gap: 6, padding: 12, borderWidth: 1, borderColor: palette.vien, borderRadius: radii.lg, backgroundColor: palette.beMat },
  heading: { flex: 1, color: workplace.ink, fontSize: 12, lineHeight: 16, fontFamily: fonts.bold },
  item: { gap: 2, minHeight: 44, justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 10, borderRadius: radii.md, backgroundColor: workplace.card },
  pressed: { backgroundColor: workplace.accentSoft },
  title: { color: workplace.ink, fontSize: 14, fontFamily: fonts.medium },
  solved: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { color: workplace.inkMuted, fontSize: 12, fontFamily: fonts.regular },
  resolved: { color: workplace.accent, fontFamily: fonts.semibold },
});
