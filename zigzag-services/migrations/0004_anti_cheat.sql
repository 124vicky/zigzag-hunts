CREATE TABLE anti_cheat_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL UNIQUE REFERENCES submissions(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES hunt_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  risk_score INTEGER NOT NULL CHECK (risk_score >= 0),
  decision TEXT NOT NULL CHECK (decision IN ('pass', 'review', 'reject')),
  flags JSONB NOT NULL DEFAULT '[]'::JSONB,
  signals JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX anti_cheat_findings_user_created_idx
  ON anti_cheat_findings (user_id, created_at DESC);

CREATE INDEX anti_cheat_findings_decision_idx
  ON anti_cheat_findings (decision, created_at DESC);

CREATE TABLE social_trust_scores (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  trust_score INTEGER NOT NULL DEFAULT 50 CHECK (trust_score >= 0 AND trust_score <= 100),
  verified_submissions INTEGER NOT NULL DEFAULT 0 CHECK (verified_submissions >= 0),
  flagged_submissions INTEGER NOT NULL DEFAULT 0 CHECK (flagged_submissions >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER social_trust_scores_set_updated_at
BEFORE UPDATE ON social_trust_scores
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
