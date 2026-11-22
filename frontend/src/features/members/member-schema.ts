/**
 * Member data types for workspace membership management.
 * Maps to Core API MemberResponse and InviteMemberRequest DTOs.
 */

import { z } from 'zod';

export type MemberRole = 'OWNER' | 'EDITOR' | 'VIEWER';
export type MemberStatus = 'ACTIVE' | 'REVOKED';

/**
 * What one row of the Thành viên tab needs, whichever list it came from.
 *
 * The owner's list carries an email; the directory every other member reads
 * does not, so `email` is optional here rather than faked as an empty string.
 */
export interface MemberRowData {
  readonly userId: string;
  /** Name to show and to derive a letter avatar from; null when unresolved. */
  readonly displayName: string | null;
  /** Whether to fetch the member's picture or draw the letter avatar. */
  readonly hasAvatar: boolean;
  /** Chosen letter-avatar colour, null to derive one from the name. */
  readonly avatarColor: string | null;
  readonly role: MemberRole;
  /** Present only in the owner's list. */
  readonly email?: string | null;
}

export interface MemberDto extends MemberRowData {
  readonly email: string;
  readonly status: MemberStatus;
  readonly invitedById: string | null;
}

export const inviteMemberSchema = z.object({
  email: z
    .string()
    .min(1, 'Email không được để trống')
    .email('Email không hợp lệ')
    .max(254, 'Email tối đa 254 ký tự'),
  role: z.enum(['EDITOR', 'VIEWER']),
});

export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const addMemberSchema = z.object({
  email: z.string().email('Email không đúng định dạng'),
  role: z.enum(['OWNER', 'EDITOR', 'VIEWER']),
});

export type AddMemberFormValues = z.infer<typeof addMemberSchema>;

export const ROLE_LABELS: Record<MemberRole, string> = {
  OWNER: 'Chủ sở hữu',
  EDITOR: 'Biên tập viên',
  VIEWER: 'Người xem',
};
