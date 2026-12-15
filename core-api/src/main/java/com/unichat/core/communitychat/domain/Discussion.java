package com.unichat.core.communitychat.domain;

import java.time.Instant;
import java.util.UUID;


import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A discussion thread within a community workspace.
 */
@Entity
@Table(name = "discussions")
public class Discussion {

    @Id
    @Column(name = "id", nullable = false)
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(name = "author_id", nullable = false)
    private UUID authorId;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "body", nullable = false)
    private String body;

    @Column(name = "label", length = 20)
    private String label; // QUESTION, DISCUSSION, ANNOUNCEMENT

    @Column(name = "pinned", nullable = false)
    private boolean pinned;

    @Column(name = "status", nullable = false, length = 20)
    private String status; // OPEN, CLOSED, ARCHIVED

    @Column(name = "view_count", nullable = false)
    private int viewCount;

    @Column(name = "reply_count", nullable = false)
    private int replyCount;

    @Column(name = "vote_score", nullable = false)
    private int voteScore;

    /**
     * Which colour preset sits behind a short post, null for an ordinary one.
     *
     * Only the key is stored; the gradients live in the frontend, so restyling
     * the set needs no migration.
     */
    @Column(name = "background_key", length = 24)
    private String backgroundKey;

    @Column(name = "accepted_reply_id")
    private UUID acceptedReplyId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Set the first time the author edits the post, so the UI can mark it. */
    @Column(name = "edited_at")
    private Instant editedAt;

    public Discussion() {}

    public Discussion(UUID id, UUID workspaceId, UUID authorId, String title, String body, 
                      String label, boolean pinned, String status, Instant now) {
        this.id = id;
        this.workspaceId = workspaceId;
        this.authorId = authorId;
        this.title = title;
        this.body = body;
        this.label = label;
        this.pinned = pinned;
        this.status = status;
        this.viewCount = 0;
        this.replyCount = 0;
        this.voteScore = 0;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public UUID getAuthorId() { return authorId; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public String getLabel() { return label; }
    public boolean isPinned() { return pinned; }
    public String getStatus() { return status; }
    public int getViewCount() { return viewCount; }
    public int getReplyCount() { return replyCount; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setTitle(String title) { this.title = title; }
    public void setBody(String body) { this.body = body; }
    public void setLabel(String label) { this.label = label; }
    public void setPinned(boolean pinned) { this.pinned = pinned; }
    public void setStatus(String status) { this.status = status; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getEditedAt() { return editedAt; }

    /**
     * Applies an author's edit to the post body and metadata.
     *
     * @param now edit timestamp, recorded so the UI can show "đã chỉnh sửa"
     */
    public void applyEdit(String title, String body, Instant now) {
        this.title = title;
        this.body = body;
        this.editedAt = now;
        this.updatedAt = now;
    }

    /** Soft delete: the row stays for referential integrity, listings drop it. */
    public void markDeleted(Instant now) {
        this.status = "DELETED";
        this.updatedAt = now;
    }
    
    public void incrementViewCount() { this.viewCount++; }
    public void incrementReplyCount() { this.replyCount++; }

    /**
     * Takes removed comments off the count, never below zero.
     *
     * @param removed how many comments were deleted together
     */
    public void decrementReplyCount(int removed) {
        this.replyCount = Math.max(0, this.replyCount - removed);
    }
    public int getVoteScore() { return voteScore; }
    public void adjustVoteScore(int delta) { this.voteScore += delta; }

    public String getBackgroundKey() { return backgroundKey; }

    /** A blank key clears the background, which is how "plain" is expressed. */
    public void setBackgroundKey(String backgroundKey) {
        this.backgroundKey = (backgroundKey == null || backgroundKey.isBlank())
                ? null : backgroundKey;
    }

    public UUID getAcceptedReplyId() { return acceptedReplyId; }
    public void setAcceptedReplyId(UUID acceptedReplyId) { this.acceptedReplyId = acceptedReplyId; }
}
