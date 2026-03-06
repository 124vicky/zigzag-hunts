ALTER TABLE streams
  ADD COLUMN hunt_session_id UUID REFERENCES hunt_sessions(id) ON DELETE SET NULL;

CREATE INDEX streams_hunt_session_idx ON streams (hunt_session_id);

CREATE TABLE live_hunt_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stream_id UUID NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
  session_id UUID REFERENCES hunt_sessions(id) ON DELETE SET NULL,
  actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX live_hunt_events_stream_created_idx
  ON live_hunt_events (stream_id, created_at DESC);

CREATE TABLE stream_bounty_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stream_id UUID NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prediction TEXT NOT NULL CHECK (prediction IN ('success', 'fail')),
  eta_seconds INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (stream_id, user_id)
);

CREATE INDEX stream_bounty_predictions_stream_idx
  ON stream_bounty_predictions (stream_id, created_at DESC);

CREATE TABLE spectator_guesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stream_id UUID NOT NULL REFERENCES streams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guess_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_winner BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX spectator_guesses_stream_created_idx
  ON spectator_guesses (stream_id, created_at ASC);
