-- ZigZag Step 3: Initial PostgreSQL schema
-- Source of truth for core hunt + social entities.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE challenge_type AS ENUM (
  'landmark_spotting',
  'wildlife_sighting',
  'cultural_artifact',
  'timed_reach',
  'cryptic_chain',
  'community_mosaic',
  'moving_target',
  'flash_hunt',
  'ghost_race',
  'silhouette_reveal',
  'sound_hunt',
  'memory_challenge',
  'population_challenge',
  'negative_space_challenge',
  'long_exposure_hunt',
  'seasonal_return',
  'astronomical_challenge',
  'blind_county_drop',
  'consensus_challenge',
  'mentor_map'
);

CREATE TYPE challenge_difficulty AS ENUM (
  'easy',
  'medium',
  'hard',
  'expert'
);

CREATE TYPE hunt_session_status AS ENUM (
  'active',
  'submitted',
  'verified',
  'failed',
  'forfeited'
);

CREATE TYPE verification_status AS ENUM (
  'pending',
  'verified',
  'rejected',
  'flagged'
);

CREATE TYPE hunt_tier AS ENUM (
  'mtembezi',
  'msafiri',
  'mchunguzi',
  'bingwa',
  'hadithi'
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username CITEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  email CITEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT,
  country TEXT,
  is_pro BOOLEAN NOT NULL DEFAULT FALSE,
  coin_balance BIGINT NOT NULL DEFAULT 0 CHECK (coin_balance >= 0),
  followers BIGINT NOT NULL DEFAULT 0 CHECK (followers >= 0),
  following BIGINT NOT NULL DEFAULT 0 CHECK (following >= 0),
  likes BIGINT NOT NULL DEFAULT 0 CHECK (likes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_follows (
  follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, followee_id),
  CHECK (follower_id <> followee_id)
);

CREATE TABLE geo_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  county TEXT NOT NULL,
  lat_center DOUBLE PRECISION NOT NULL,
  lng_center DOUBLE PRECISION NOT NULL,
  radius_m INTEGER NOT NULL CHECK (radius_m > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  hint TEXT,
  challenge_type challenge_type NOT NULL,
  difficulty challenge_difficulty NOT NULL,
  zone_id UUID NOT NULL REFERENCES geo_zones(id) ON DELETE RESTRICT,
  target_lat DOUBLE PRECISION NOT NULL,
  target_lng DOUBLE PRECISION NOT NULL,
  accept_radius_m INTEGER NOT NULL CHECK (accept_radius_m > 0),
  time_limit_secs INTEGER NOT NULL CHECK (time_limit_secs > 0),
  point_reward INTEGER NOT NULL CHECK (point_reward >= 0),
  bonus_per_min_early INTEGER NOT NULL DEFAULT 0 CHECK (bonus_per_min_early >= 0),
  max_winners INTEGER NOT NULL DEFAULT 1 CHECK (max_winners > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  chain_next_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (expires_at > starts_at)
);

ALTER TABLE challenges
  ADD CONSTRAINT challenges_chain_next_fk
  FOREIGN KEY (chain_next_id)
  REFERENCES challenges(id)
  ON DELETE SET NULL;

CREATE TABLE hunt_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  total_points BIGINT NOT NULL DEFAULT 0,
  hunts_won INTEGER NOT NULL DEFAULT 0 CHECK (hunts_won >= 0),
  hunts_attempted INTEGER NOT NULL DEFAULT 0 CHECK (hunts_attempted >= 0),
  current_tier hunt_tier NOT NULL DEFAULT 'mtembezi',
  longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  county TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE hunt_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  status hunt_session_status NOT NULL DEFAULT 'active',
  submission_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (expires_at > started_at)
);

CREATE TABLE submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL UNIQUE REFERENCES hunt_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  media_url TEXT NOT NULL,
  submitted_lat DOUBLE PRECISION NOT NULL,
  submitted_lng DOUBLE PRECISION NOT NULL,
  distance_m DOUBLE PRECISION NOT NULL CHECK (distance_m >= 0),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verification verification_status NOT NULL DEFAULT 'pending',
  ai_confidence REAL,
  ai_labels TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  points_awarded INTEGER NOT NULL DEFAULT 0,
  rank INTEGER,
  time_taken_s INTEGER NOT NULL CHECK (time_taken_s >= 0),
  CHECK (ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 1))
);

ALTER TABLE hunt_sessions
  ADD CONSTRAINT hunt_sessions_submission_fk
  FOREIGN KEY (submission_id)
  REFERENCES submissions(id)
  ON DELETE SET NULL;

CREATE TABLE streams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  is_live BOOLEAN NOT NULL DEFAULT TRUE,
  viewer_count INTEGER NOT NULL DEFAULT 0 CHECK (viewer_count >= 0),
  like_count INTEGER NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  channel_id TEXT NOT NULL UNIQUE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE gifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  emoji TEXT NOT NULL,
  coin_cost INTEGER NOT NULL CHECK (coin_cost > 0)
);

CREATE TABLE chat_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (user_a_id <> user_b_id)
);

-- Prevent duplicate thread pairs independent of participant order.
CREATE UNIQUE INDEX chat_threads_unique_pair_idx ON chat_threads (
  LEAST(user_a_id, user_b_id),
  GREATEST(user_a_id, user_b_id)
);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::JSONB,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX users_display_name_idx ON users (display_name);
CREATE INDEX users_followers_desc_idx ON users (followers DESC);
CREATE INDEX user_follows_followee_idx ON user_follows (followee_id);
CREATE INDEX geo_zones_county_idx ON geo_zones (county);
CREATE INDEX challenges_active_window_idx ON challenges (is_active, starts_at, expires_at);
CREATE INDEX challenges_zone_idx ON challenges (zone_id);
CREATE INDEX hunt_profiles_points_idx ON hunt_profiles (total_points DESC);
CREATE INDEX hunt_profiles_tier_idx ON hunt_profiles (current_tier);
CREATE INDEX hunt_sessions_user_status_idx ON hunt_sessions (user_id, status);
CREATE INDEX hunt_sessions_challenge_status_idx ON hunt_sessions (challenge_id, status);
CREATE INDEX submissions_verification_idx ON submissions (verification);
CREATE INDEX submissions_challenge_rank_idx ON submissions (challenge_id, rank);
CREATE INDEX submissions_user_submitted_at_idx ON submissions (user_id, submitted_at DESC);
CREATE INDEX streams_live_idx ON streams (is_live, started_at DESC);
CREATE INDEX streams_user_idx ON streams (user_id, started_at DESC);
CREATE INDEX messages_thread_created_idx ON messages (thread_id, created_at DESC);
CREATE INDEX notifications_user_created_idx ON notifications (user_id, created_at DESC);
CREATE INDEX refresh_tokens_user_expires_idx ON refresh_tokens (user_id, expires_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER users_set_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER challenges_set_updated_at
BEFORE UPDATE ON challenges
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER hunt_profiles_set_updated_at
BEFORE UPDATE ON hunt_profiles
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER hunt_sessions_set_updated_at
BEFORE UPDATE ON hunt_sessions
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER chat_threads_set_updated_at
BEFORE UPDATE ON chat_threads
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
