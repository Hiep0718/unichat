import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { workplace, spacing, radii, animation, palette } from '../../../design/tokens';
import { shadows } from '../../../design/shadows';
import { UCIcon } from '../../../components/uc-icon';

import { WorkspaceItem } from '../workspace-types';
import { visibilityOption } from '../workspace-visibility';
import { CoverScrim } from './cover-scrim';
import { TopicChips } from './topic-chips';
import { COVER_ASPECT, WorkspaceCover } from './workspace-cover';
import { fonts } from '../../../design/typography';

interface WorkspaceCardProps {
  workspace: WorkspaceItem;
  mode: 'mine' | 'explore';
  index?: number;
  onPress?: (id: string) => void;
  onJoin?: (id: string) => void;
}

/**
 * A group in the dashboard list.
 *
 * The picture fills the whole card and the name and counts are written over its
 * lower edge — the arrangement the web uses. The card has the picture's own
 * shape, so nothing is cropped, and only its lower half is darkened.
 *
 * The description is not here, as on the web: most groups have none, and the
 * ones that did grew their card past the picture's shape and cropped it. It is
 * on the group's own page.
 */
export function WorkspaceCard({ workspace, mode, index = 0, onPress, onJoin }: WorkspaceCardProps) {
  const isExplore = mode === 'explore';
  const badge = visibilityOption(workspace.visibility);

  return (
    <Animated.View
      entering={FadeInUp.delay(index * animation.staggerDelay).duration(animation.durationMedium)}
      style={styles.wrap}
    >
      <Pressable
        onPress={() => (!isExplore ? onPress?.(workspace.id) : undefined)}
        testID={`workspace-card-${workspace.id}`}
        style={styles.card}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <WorkspaceCover
            workspaceId={workspace.id}
            name={workspace.name}
            topics={workspace.topics}
            hasCover={workspace.hasCover}
            version={workspace.updatedAt}
          />
          <CoverScrim />
        </View>

        <View style={styles.visibility}>
          <UCIcon name={badge.icon} size={12} color={palette.trenAnh} />
          <Text style={styles.visibilityText}>{badge.label}</Text>
        </View>

        <View style={styles.content}>
          <TopicChips topics={workspace.topics} onCover />
          <Text style={styles.name} numberOfLines={2}>{workspace.name}</Text>
          <View style={styles.footer}>
            <View style={styles.stats}>
              <Stat icon="description" text={`${workspace.documentCount || 0} tài liệu`} />
              <Stat icon="group" text={`${workspace.memberCount || 1} thành viên`} />
            </View>
            {isExplore ? (
              <Pressable style={styles.joinBtn} onPress={() => onJoin?.(workspace.id)} testID={`join-btn-${workspace.id}`}>
                <Text style={styles.joinBtnText}>Tham gia</Text>
                <UCIcon name="add" size={15} color={workplace.accentInk} />
              </Pressable>
            ) : (
              <View style={styles.openPill}>
                <Text style={styles.openPillText}>Truy cập</Text>
                <UCIcon name="arrow-forward" size={13} color={workplace.accent} />
              </View>
            )}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function Stat({ icon, text }: { readonly icon: 'description' | 'group'; readonly text: string }) {
  return (
    <View style={styles.stat}>
      <UCIcon name={icon} size={14} color={palette.trenAnh} />
      <Text style={styles.statText} numberOfLines={1}>{text}</Text>
    </View>
  );
}

const pill = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 4,
  paddingHorizontal: 12,
  paddingVertical: 7,
  borderRadius: radii.full,
};

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.sm },
  // Đúng tỷ lệ của ảnh bìa, nên không mép nào bị cắt.
  card: {
    aspectRatio: COVER_ASPECT,
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: workplace.card,
    ...shadows.card,
  },
  visibility: { ...pill, alignSelf: 'flex-end', paddingHorizontal: 9, paddingVertical: 4, backgroundColor: palette.trenAnhNen },
  visibilityText: { color: palette.trenAnh, fontSize: 11, fontFamily: fonts.semibold },
  content: { gap: 8 },
  name: { color: palette.trenAnh, fontSize: 19, lineHeight: 24, letterSpacing: -0.2, fontFamily: fonts.bold },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  stats: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stat: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { flexShrink: 1, color: palette.trenAnh, fontSize: 12, fontFamily: fonts.medium },
  openPill: { ...pill, backgroundColor: workplace.accentSoft },
  openPillText: { color: workplace.accent, fontSize: 12, fontFamily: fonts.bold },
  joinBtn: { ...pill, backgroundColor: workplace.accent },
  joinBtnText: { color: workplace.accentInk, fontSize: 12, fontFamily: fonts.bold },
});
