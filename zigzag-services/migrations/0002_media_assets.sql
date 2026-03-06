CREATE TABLE media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL UNIQUE,
  media_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size BIGINT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX media_assets_user_created_idx ON media_assets (user_id, created_at DESC);
CREATE INDEX media_assets_status_idx ON media_assets (status, created_at DESC);
