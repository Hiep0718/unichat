/**
 * Bộ chủ đề của Workspace, lấy từ máy chủ chứ không chép lại ở đây.
 *
 * Core API giữ tên, nhãn tiếng Việt và icon (`WorkspaceTopic`), nên thêm một
 * chủ đề không cần phát hành lại app.
 */
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useQuery } from '@tanstack/react-query';

import { fetchJson } from '../../lib/api-client';

import type { IconName } from '../../components/uc-icon';

export interface WorkspaceTopicOption {
  /** Giá trị lưu lại, gửi về khi tạo. */
  readonly name: string;
  readonly label: string;
  /** Tên theo bộ Material Symbols của web. */
  readonly icon: string;
  readonly group: string;
  readonly groupLabel: string;
}

/** Chủ đề đang có Workspace công khai để khám phá. */
export interface DiscoverableTopic extends WorkspaceTopicOption {
  readonly count: number;
}

/** Các chủ đề cùng một mảng, đúng thứ tự máy chủ gửi. */
export interface TopicBand {
  readonly group: string;
  readonly groupLabel: string;
  readonly topics: WorkspaceTopicOption[];
}

/** Giới hạn của Core API. */
export const MAX_TOPICS_PER_WORKSPACE = 3;

/** Icon có ở Material Symbols của web mà bộ icon của mobile gọi tên khác. */
const ICON_ALIAS: Readonly<Record<string, string>> = { database: 'storage' };

/** Icon của mobile cho một chủ đề; tên lạ thì dùng icon nhãn chung. */
export function topicIcon(name: string): IconName {
  const candidate = ICON_ALIAS[name] ?? name.replace(/_/g, '-');
  return (candidate in MaterialIcons.glyphMap ? candidate : 'label') as IconName;
}

/** Gom chủ đề theo mảng: hai mươi chip liền một khối thì không ai đọc hết. */
export function toTopicBands(options: readonly WorkspaceTopicOption[]): TopicBand[] {
  const bands: TopicBand[] = [];
  for (const option of options) {
    const last = bands[bands.length - 1];
    if (last?.group === option.group) last.topics.push(option);
    else bands.push({ group: option.group, groupLabel: option.groupLabel, topics: [option] });
  }
  return bands;
}

/** Bật hoặc tắt một chủ đề; đủ ba thì lần chọn thêm bị bỏ qua. */
export function toggleTopic(picked: readonly string[], name: string): readonly string[] {
  if (picked.includes(name)) return picked.filter((item) => item !== name);
  return picked.length >= MAX_TOPICS_PER_WORKSPACE ? picked : [...picked, name];
}

/**
 * Chọn chủ đề để hiện, theo thứ tự của bộ chủ đề chứ không theo mảng nhận được.
 *
 * API không hứa thứ tự, nên lấy nguyên mảng thì nhãn trên thẻ đổi chỗ giữa hai
 * lần tải. Tên lạ bị bỏ qua: thiếu một nhãn còn hơn hiện "NETWORK_SYSTEMS".
 */
export function visibleTopics(
  vocabulary: readonly WorkspaceTopicOption[] | undefined,
  topics: readonly string[],
  max: number = Number.POSITIVE_INFINITY,
): readonly WorkspaceTopicOption[] {
  return (vocabulary ?? []).filter((option) => topics.includes(option.name)).slice(0, max);
}

/** Bộ chủ đề; một giờ mới tải lại vì nó chỉ đổi khi máy chủ được cập nhật. */
export function useWorkspaceTopics() {
  return useQuery({
    queryKey: ['workspace-topics'],
    queryFn: () => fetchJson<WorkspaceTopicOption[]>('/workspaces/topics'),
    staleTime: 60 * 60 * 1000,
  });
}

/** Các chủ đề đáng để lọc ở Khám phá; không giữ lâu vì số đếm thay đổi. */
export function useDiscoverableTopics() {
  return useQuery({
    queryKey: ['workspace-topics', 'discoverable'],
    queryFn: () => fetchJson<DiscoverableTopic[]>('/workspaces/explore/topics'),
  });
}
