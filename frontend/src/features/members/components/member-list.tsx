/**
 * Who is in a group, one row each.
 *
 * A list rather than a table: there are three facts per member — who they are,
 * what they may do, and the way to remove them — and column headings over
 * three columns cost a row of chrome to label what each row already says.
 */
import { useCallback } from 'react';

import { EntityAvatar } from '../../../components/entity-avatar';
import { Icon } from '../../../components/icon';
import { SelectMenu } from '../../../components/select-menu';
import { ROLE_LABELS } from '../member-schema';

import type { AvatarColorKey } from '../../../components/entity-avatar';
import type { SelectMenuOption } from '../../../components/select-menu';
import type { MemberRole, MemberRowData } from '../member-schema';
import './member-list.css';

interface MemberListProps {
  readonly members: readonly MemberRowData[];
  readonly isLoading: boolean;
  /** Marks the viewer's own row; empty while the session is still loading. */
  readonly currentUserId: string;
  /** Only an owner may change roles or remove anyone. */
  readonly canManage: boolean;
  /** Hidden where the workspace holds nobody but its owner. */
  readonly canInvite: boolean;
  readonly onRoleChange: (userId: string, role: MemberRole) => void;
  readonly onRemove: (userId: string) => void;
  readonly onInviteClick: () => void;
}

/** Roles a manager may hand out; ownership is never assigned from a row. */
const ASSIGNABLE_ROLES: readonly SelectMenuOption<MemberRole>[] = [
  { value: 'EDITOR', label: ROLE_LABELS.EDITOR },
  { value: 'VIEWER', label: ROLE_LABELS.VIEWER },
];

/** Shown for an account the server could not read, rather than a blank row. */
const UNKNOWN_MEMBER = 'Thành viên';

/** The server only sends colours it accepts, but the type is a plain string. */
function toColourKey(value: string | null): AvatarColorKey | null {
  const keys = ['navy', 'teal', 'plum', 'moss', 'clay', 'slate'];
  return value && keys.includes(value) ? (value as AvatarColorKey) : null;
}

export function MemberList({
  members,
  isLoading,
  currentUserId,
  canManage,
  canInvite,
  onRoleChange,
  onRemove,
  onInviteClick,
}: MemberListProps) {
  return (
    <section className="member-section">
      <header className="member-section__header">
        <h2 className="member-section__title">
          Thành viên
          <span className="member-section__count">({members.length})</span>
        </h2>
        {canInvite && (
          <button className="member-section__invite-btn" type="button" onClick={onInviteClick}>
            <Icon name="person_add" size={18} />
            Mời thành viên
          </button>
        )}
      </header>

      {isLoading && <MemberListSkeleton />}

      {!isLoading && members.length === 0 && (
        <div className="member-list__empty">
          <Icon name="group" size={40} />
          <p>Chưa có thành viên nào ngoài bạn.</p>
        </div>
      )}

      {!isLoading && members.length > 0 && (
        <ul className="member-list">
          {members.map((member) => (
            <MemberRow
              key={member.userId}
              member={member}
              isSelf={member.userId === currentUserId}
              canManage={canManage}
              onRoleChange={onRoleChange}
              onRemove={onRemove}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

interface MemberRowProps {
  readonly member: MemberRowData;
  readonly isSelf: boolean;
  readonly canManage: boolean;
  readonly onRoleChange: (userId: string, role: MemberRole) => void;
  readonly onRemove: (userId: string) => void;
}

/** One member: who they are, what they may do, and the way to remove them. */
function MemberRow({ member, isSelf, canManage, onRoleChange, onRemove }: MemberRowProps) {
  const isOwner = member.role === 'OWNER';
  const email = member.email ?? null;
  const name = member.displayName?.trim() || email || UNKNOWN_MEMBER;
  // The address is unique where names may repeat, so labels keep it when known.
  const who = email ?? name;

  const handleRoleChange = useCallback(
    (role: MemberRole) => {
      onRoleChange(member.userId, role);
    },
    [member.userId, onRoleChange],
  );

  return (
    <li className="member-list__row">
      <EntityAvatar
        name={name}
        size={40}
        shape="circle"
        userId={member.userId}
        hasAvatar={member.hasAvatar}
        avatarColor={toColourKey(member.avatarColor)}
      />

      <div className="member-list__identity">
        <span className="member-list__name">
          <span className="member-list__name-text">{name}</span>
          {isSelf && <span className="member-list__self">Bạn</span>}
        </span>
        {email && name !== email && (
          <span className="member-list__email" title={email}>
            {email}
          </span>
        )}
      </div>

      {/* An owner's role is not editable — a group without one is a group
          nobody can administer. */}
      {canManage && !isOwner ? (
        <SelectMenu
          className="member-list__role-select"
          label={`Vai trò của ${who}`}
          value={member.role}
          options={ASSIGNABLE_ROLES}
          onChange={handleRoleChange}
        />
      ) : (
        <span className={`member-list__role member-list__role--${member.role.toLowerCase()}`}>
          {ROLE_LABELS[member.role]}
        </span>
      )}

      <span className="member-list__action">
        {canManage && !isOwner && (
          <button
            className="member-list__remove"
            type="button"
            title="Gỡ khỏi Workspace"
            aria-label={`Gỡ ${who} khỏi Workspace`}
            onClick={() => onRemove(member.userId)}
          >
            <Icon name="person_remove" size={18} />
          </button>
        )}
      </span>
    </li>
  );
}

/** Three grey rows while the list loads, so the card does not jump into place. */
function MemberListSkeleton() {
  return (
    <div className="member-list__skeleton" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="member-list__skeleton-row">
          <div className="member-list__skeleton-avatar" />
          <div className="member-list__skeleton-line" />
          <div className="member-list__skeleton-pill" />
        </div>
      ))}
    </div>
  );
}
