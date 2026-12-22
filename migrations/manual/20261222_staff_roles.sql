-- 中央登入的角色對系統權限表。只新增，可重複執行。
-- 這張表不存在時，系統一律拒絕中央登入（舊登入不受影響）。
CREATE TABLE IF NOT EXISTS staff_roles (
  role_code text PRIMARY KEY,
  can_access_admin boolean NOT NULL DEFAULT false
);

INSERT INTO staff_roles (role_code, can_access_admin) VALUES
  ('主管職', true),
  ('行政專員', true),
  ('資訊工程師', true),
  ('行政櫃台', true)
ON CONFLICT (role_code) DO NOTHING;
