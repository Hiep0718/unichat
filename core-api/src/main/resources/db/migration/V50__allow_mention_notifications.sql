-- Lets a mention notification be stored.
--
-- NotificationEventListener writes type 'MENTION' when someone is named with
-- @handle in a post or comment, but the CHECK created in V8 only accepts
-- 'COMMUNITY_MENTION' (the community chat's mention, which the web labels
-- "Bạn được nhắc đến trong chat"). Every insert failed inside the @Async
-- listener, was logged and dropped, so nobody ever received a mention
-- notification. Confirmed on the shared database before this was written: the
-- table held DISCUSSION_REPLY rows only.
--
-- The code is not switched to 'COMMUNITY_MENTION' instead: the web already
-- tells the two apart and would describe a post mention as a chat one.
--
-- Only widens the constraint. The values no code writes any more
-- (JOIN_REQUEST, JOIN_APPROVED, AI_MENTION_REPLY, ...) stay accepted here; a
-- narrowing belongs with the cleanup of unused columns and values (report item
-- S16), not with this fix.
--
-- Numbered 50. Confirmed against flyway_schema_history on the shared database,
-- where 49 is "drop direct messages read at after v46".
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN (
    'DOCUMENT_APPROVED', 'DOCUMENT_REJECTED',
    'JOIN_REQUEST', 'JOIN_APPROVED',
    'DISCUSSION_REPLY', 'AI_MENTION_REPLY',
    'COMMUNITY_MENTION', 'MENTION'
));
