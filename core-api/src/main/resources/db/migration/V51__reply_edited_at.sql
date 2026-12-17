-- When a comment's author last changed its text; null for a comment never edited.
--
-- Readers are shown "đã chỉnh sửa", as they are for posts, because a comment
-- can be edited after someone replied to it, reacted to it or accepted it as
-- the answer, and those readers deserve to know the words have changed.
ALTER TABLE discussion_replies ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ;
