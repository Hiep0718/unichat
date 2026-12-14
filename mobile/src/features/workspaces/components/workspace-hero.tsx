import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { UCIcon } from '../../../components/uc-icon';
import { HERO_SLOT_HEIGHT, UCTabHero, heroButtonStyle } from '../../../components/uc-tab-hero';
import { palette, radii } from '../../../design/tokens';
import { fonts } from '../../../design/typography';

interface WorkspaceHeroProps {
  readonly email?: string | undefined;
  readonly displayName?: string | undefined;
  readonly workspaceCount: number;
  readonly documentCount: number;
  readonly memberCount: number;
  /** Số thông báo chưa đọc, hiện trên chuông. */
  readonly unreadCount?: number | undefined;
  readonly onNotifications?: (() => void) | undefined;
  readonly onAccount?: (() => void) | undefined;
}

/** Lời chào theo giờ trong ngày. */
function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

/** Tên hiển thị rút từ email khi tài khoản chưa đặt tên. */
function nameFrom(displayName?: string, email?: string): string {
  const trimmed = displayName?.trim();
  if (trimmed) return trimmed;
  return email?.split('@')[0] ?? '';
}

/**
 * Dải đầu tab Nhóm, cùng khung với bốn tab còn lại.
 *
 * Trước đây là một dải riêng cao gần gấp đôi các tab kia. Lời chào nay là dòng
 * phụ, ba con số nằm ở ô nội dung; ô hỏi nhanh chuyển xuống thân màn
 * (`WorkspaceQuickAsk`).
 */
export function WorkspaceHero(props: WorkspaceHeroProps) {
  const who = nameFrom(props.displayName, props.email);
  const stats = [
    { value: props.workspaceCount, label: 'Workspace' },
    { value: props.documentCount, label: 'tài liệu' },
    { value: props.memberCount, label: 'thành viên' },
  ];
  return (
    <UCTabHero
      title="Workspace"
      subtitle={who ? `${greeting(new Date())}, ${who}` : greeting(new Date())}
      testID="workspace-hero"
      action={<HeroActions initial={(who || '?').charAt(0).toUpperCase()} unreadCount={props.unreadCount} onNotifications={props.onNotifications} onAccount={props.onAccount} />}
    >
      <View style={styles.stats}>
        {stats.map((stat) => (
          <View key={stat.label} style={styles.stat}>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>{stat.label}</Text>
          </View>
        ))}
      </View>
    </UCTabHero>
  );
}

interface HeroActionsProps extends Pick<WorkspaceHeroProps, 'unreadCount' | 'onNotifications' | 'onAccount'> {
  readonly initial: string;
}

function HeroActions({ initial, unreadCount = 0, onNotifications, onAccount }: HeroActionsProps) {
  const label = unreadCount > 0 ? `Thông báo, ${unreadCount} chưa đọc` : 'Thông báo';
  return (
    <View style={styles.actions}>
      <Pressable style={heroButtonStyle} onPress={onNotifications} accessibilityRole="button" accessibilityLabel={label}>
        <UCIcon name="notifications" size={21} color={palette.trenAnh} />
        {unreadCount > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
          </View>
        ) : null}
      </Pressable>
      <Pressable style={[heroButtonStyle, styles.avatar]} onPress={onAccount} accessibilityRole="button" accessibilityLabel="Tài khoản">
        <Text style={styles.avatarText}>{initial}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: palette.rayNen,
    backgroundColor: palette.hong,
  },
  badgeText: { color: palette.trenAnh, fontSize: 10, lineHeight: 13, fontFamily: fonts.bold },
  avatar: { backgroundColor: '#F2C79A', borderColor: '#F2C79A' },
  avatarText: { color: '#3A2A14', fontSize: 16, fontFamily: fonts.bold },
  stats: { flexDirection: 'row', gap: 8 },
  // Nền đặc như ô số liệu của Bảng tin, để độ tương phản của chữ không đổi.
  stat: {
    flex: 1,
    minHeight: HERO_SLOT_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: radii.xl,
    backgroundColor: palette.rayNoi,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  statValue: { color: palette.rayMuc, fontSize: 19, lineHeight: 23, fontFamily: fonts.bold, letterSpacing: -0.3 },
  statLabel: { color: palette.rayMucNhat, fontSize: 12.5, lineHeight: 16, fontFamily: fonts.regular },
});
