-- =============================================================================
-- Gỡ toàn bộ dữ liệu mẫu do 02-seed-explore-demo.sql tạo ra.
--
-- Chỉ nhắm vào id có tiền tố de000000-0000-4000-800{0,1,2}-, nên không đụng
-- tới dữ liệu thật. Người dùng thật đã tham gia, đăng bài hay chat trong nhóm
-- mẫu thì phần đó cũng bị xoá theo nhóm.
-- Một transaction: nếu bước nào lỗi, không có gì bị thay đổi.
-- =============================================================================

BEGIN;

CREATE TEMP TABLE seed_workspaces ON COMMIT DROP AS
SELECT id FROM workspaces WHERE id::text LIKE 'de000000-0000-4000-8001-%';

CREATE TEMP TABLE seed_users ON COMMIT DROP AS
SELECT id FROM users WHERE id::text LIKE 'de000000-0000-4000-8000-%';

-- Tham chiếu tới nhóm không có ON DELETE CASCADE.
DELETE FROM chat_operations WHERE workspace_id IN (SELECT id FROM seed_workspaces);
DELETE FROM notifications   WHERE workspace_id IN (SELECT id FROM seed_workspaces);

UPDATE studio_notes
SET source_message_id = NULL
WHERE source_message_id IN (
    SELECT m.id
    FROM messages m
    JOIN conversations c ON c.id = m.conversation_id
    WHERE c.workspace_id IN (SELECT id FROM seed_workspaces)
);

-- Thành viên, chủ đề, bài viết, hội thoại đi theo CASCADE.
DELETE FROM workspaces WHERE id IN (SELECT id FROM seed_workspaces);

-- Dấu vết người dùng mẫu ngoài nhóm mẫu (nếu ai đó đã nhắn tin hay gọi họ).
DELETE FROM direct_conversations
WHERE participant_low  IN (SELECT id FROM seed_users)
   OR participant_high IN (SELECT id FROM seed_users);
DELETE FROM notifications WHERE user_id IN (SELECT id FROM seed_users);

DELETE FROM users WHERE id IN (SELECT id FROM seed_users);

COMMIT;
