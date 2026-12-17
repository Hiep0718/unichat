/**
 * Các màu nền một bài ngắn có thể đặt lên.
 *
 * Chép từ `frontend/src/features/community/post-background.ts`; test
 * `form-sync` đọc chính tệp đó. Chỉ khoá được gửi lên máy chủ, nên đổi màu
 * không cần migration.
 */
export const POST_BACKGROUND_KEYS = ['dusk', 'ocean', 'sunrise', 'forest', 'grape', 'ember', 'mint', 'slate'] as const;

export type PostBackgroundKey = (typeof POST_BACKGROUND_KEYS)[number];

export interface PostBackgroundPreset {
  readonly key: PostBackgroundKey;
  readonly label: string;
  /** Hai đầu của dải màu, góc 140 độ. */
  readonly colors: readonly [string, string];
}

/** Giới hạn của `PostBackground.MAX_BODY_LENGTH`: dài hơn thì chữ khó đọc. */
export const MAX_BACKGROUND_BODY = 280;

export const POST_BACKGROUNDS: readonly PostBackgroundPreset[] = [
  { key: 'dusk', label: 'Hoàng hôn', colors: ['#4f46e5', '#a21caf'] },
  { key: 'ocean', label: 'Đại dương', colors: ['#0284c7', '#0f766e'] },
  { key: 'sunrise', label: 'Bình minh', colors: ['#ea580c', '#be123c'] },
  { key: 'forest', label: 'Rừng xanh', colors: ['#15803d', '#0f766e'] },
  { key: 'grape', label: 'Nho tím', colors: ['#7e22ce', '#4338ca'] },
  { key: 'ember', label: 'Than hồng', colors: ['#b91c1c', '#c2410c'] },
  { key: 'mint', label: 'Bạc hà', colors: ['#0d9488', '#1d4ed8'] },
  { key: 'slate', label: 'Khói xám', colors: ['#334155', '#0f172a'] },
];

/** `linear-gradient(140deg, ...)` của web, theo toạ độ của expo-linear-gradient. */
export const GRADIENT_START = { x: 0.18, y: 0.12 } as const;
export const GRADIENT_END = { x: 0.82, y: 0.88 } as const;

/** Nền theo khoá đã lưu; khoá lạ thì null để bài vẫn hiện như thường. */
export function backgroundFor(key: string | null | undefined): PostBackgroundPreset | null {
  return POST_BACKGROUNDS.find((preset) => preset.key === key) ?? null;
}

/** Bài đủ ngắn và không kèm tệp mới đặt lên nền được. */
export function canUseBackground(body: string, fileCount: number): boolean {
  return fileCount === 0 && body.trim().length <= MAX_BACKGROUND_BODY;
}
