CREATE TABLE admin_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX admin_audit_logs_created_at_idx
  ON admin_audit_logs (created_at DESC);

CREATE INDEX admin_audit_logs_action_created_at_idx
  ON admin_audit_logs (action, created_at DESC);

CREATE INDEX admin_audit_logs_target_created_at_idx
  ON admin_audit_logs (target_type, target_id, created_at DESC);
