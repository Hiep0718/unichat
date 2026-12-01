/** Gõ `@` để nhắc thành viên: phần thuần, cùng luật với `MentionTextarea` của web. */

export interface MentionableMember {
  readonly userId: string;
  /** Tên dùng sau dấu `@`, đúng thứ máy chủ đối chiếu. */
  readonly handle: string;
}

export interface MentionEdit {
  readonly text: string;
  /** Vị trí con trỏ ngay sau tên vừa chèn. */
  readonly caret: number;
}

/** Tên đang gõ ngay trước con trỏ. */
const TRAILING_MENTION = /@([A-Za-z0-9._-]*)$/;

const MAX_SUGGESTIONS = 6;

/** Phần đã gõ sau `@`, hoặc null khi con trỏ không đứng sau một lời nhắc. */
export function activeMention(text: string, caret: number): string | null {
  const match = TRAILING_MENTION.exec(text.slice(0, caret));
  return match ? match[1] ?? '' : null;
}

/** Các thành viên khớp với phần đang gõ. */
export function matchMembers(members: readonly MentionableMember[], query: string | null): MentionableMember[] {
  if (query === null) return [];
  const needle = query.toLowerCase();
  return members.filter((member) => member.handle.startsWith(needle)).slice(0, MAX_SUGGESTIONS);
}

/** Thay phần đang gõ bằng tên đầy đủ. */
export function insertMention(text: string, caret: number, handle: string): MentionEdit {
  const before = text.slice(0, caret).replace(TRAILING_MENTION, `@${handle} `);
  return { text: before + text.slice(caret), caret: before.length };
}
