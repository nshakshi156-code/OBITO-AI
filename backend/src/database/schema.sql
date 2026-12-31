CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  username VARCHAR(40) NOT NULL,
  email VARCHAR(255) NOT NULL,
  date_of_birth DATE,
  password_hash TEXT NOT NULL,
  avatar TEXT,
  account_status VARCHAR(24) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_users_username UNIQUE (username),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT chk_account_status CHECK (account_status IN ('active', 'suspended', 'pending'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username));

CREATE TABLE IF NOT EXISTS profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  shinobi_rank VARCHAR(60) NOT NULL DEFAULT 'Academy Student',
  xp INTEGER NOT NULL DEFAULT 0,
  learning_streak INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  board VARCHAR(80) NOT NULL DEFAULT 'CBSE',
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  goals TEXT NOT NULL DEFAULT '',
  available_daily_minutes INTEGER NOT NULL DEFAULT 90,
  preferred_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_dates TEXT NOT NULL DEFAULT '',
  revision_needs TEXT NOT NULL DEFAULT '',
  ai_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  plan_id UUID REFERENCES study_plans(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  topic VARCHAR(160) NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  difficulty VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  priority VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE NOT NULL,
  start_time VARCHAR(5) NOT NULL DEFAULT '16:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '16:30',
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  xp_reward INTEGER NOT NULL DEFAULT 50,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  source_module VARCHAR(60) NOT NULL DEFAULT 'shinobi-missions',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  mission_id UUID REFERENCES study_missions(id) ON DELETE SET NULL,
  mission_title VARCHAR(200) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  actual_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mission_preferences (
  owner_key VARCHAR(120) PRIMARY KEY,
  break_interval_minutes INTEGER NOT NULL DEFAULT 25,
  break_duration_minutes INTEGER NOT NULL DEFAULT 5,
  daily_limit_minutes INTEGER NOT NULL DEFAULT 180,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_questions (
  id VARCHAR(140) PRIMARY KEY,
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  difficulty VARCHAR(16) NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type VARCHAR(32) NOT NULL CHECK (
    question_type IN (
      'mcq',
      'multiple_select',
      'true_false',
      'fill_blank',
      'match',
      'assertion_reason',
      'numerical',
      'passage',
      'image_based'
    )
  ),
  prompt TEXT NOT NULL,
  passage TEXT,
  image_diagram_key VARCHAR(80),
  image_caption TEXT,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_pairs JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  explanation TEXT NOT NULL,
  source VARCHAR(200) NOT NULL,
  is_previous_year BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL,
  mode VARCHAR(32) NOT NULL CHECK (mode IN ('practice', 'exam', 'revision', 'adaptive')),
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL DEFAULT '',
  difficulty VARCHAR(16) NOT NULL,
  time_limit_minutes INTEGER NOT NULL DEFAULT 15,
  question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  marked_for_review JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_stats (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  best_score_percent INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_exam_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  target_exam_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_exam_dates JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_syllabus_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  exam_id VARCHAR(80) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  available_hours_per_week INTEGER NOT NULL DEFAULT 14,
  target_date VARCHAR(20) NOT NULL DEFAULT '',
  roadmap_text TEXT NOT NULL,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL CHECK (
    lab_type IN ('physics', 'chemistry', 'biology', 'electronics', 'robotics', 'coding')
  ),
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  difficulty_level VARCHAR(24) NOT NULL DEFAULT 'beginner',
  experiment_id VARCHAR(80) NOT NULL DEFAULT '',
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  results_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_experiment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL,
  experiment_id VARCHAR(80) NOT NULL,
  inputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quest_progress (
  owner_key VARCHAR(120) PRIMARY KEY,
  completed_node_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  claimed_quest_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_world_ids JSONB NOT NULL DEFAULT '["academy-entrance"]'::jsonb,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  collectibles JSONB NOT NULL DEFAULT '[]'::jsonb,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_gear VARCHAR(80) NOT NULL DEFAULT 'academy-headband',
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  player_alias VARCHAR(60) NOT NULL,
  game_id VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_levels JSONB NOT NULL DEFAULT '{}'::jsonb,
  daily_challenge_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS progression_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  shinobi_rank VARCHAR(60) NOT NULL DEFAULT 'Academy Student',
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  active_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_cosmetics JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  source_module VARCHAR(60) NOT NULL,
  activity_type VARCHAR(80) NOT NULL,
  xp_amount INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_xp_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_coin_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  achievement_id VARCHAR(80) NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, achievement_id)
);

CREATE TABLE IF NOT EXISTS reward_inventory (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  reward_id VARCHAR(80) NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, reward_id)
);

CREATE TABLE IF NOT EXISTS leaderboard_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  leaderboard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  category VARCHAR(40) NOT NULL,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  rank_badge VARCHAR(60) NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  improvement_delta INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_leaderboard_owner_cat UNIQUE (owner_key, category)
);

CREATE TABLE IF NOT EXISTS shinobi_challenges (
  id VARCHAR(80) PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  instructions TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 60,
  coins_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS challenge_participation (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  challenge_id VARCHAR(80) NOT NULL REFERENCES shinobi_challenges(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, challenge_id)
);

CREATE TABLE IF NOT EXISTS competition_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  invite_code VARCHAR(16) NOT NULL UNIQUE,
  moderator_key VARCHAR(120) NOT NULL,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  group_mission_title VARCHAR(200) NOT NULL,
  group_progress INTEGER NOT NULL DEFAULT 0,
  group_target INTEGER NOT NULL DEFAULT 5,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seasonal_events (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  theme VARCHAR(160) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  badge_reward VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  category VARCHAR(60) NOT NULL DEFAULT 'chapter',
  target_count INTEGER NOT NULL DEFAULT 1,
  current_progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  analytics_private BOOLEAN NOT NULL DEFAULT TRUE,
  ai_analysis_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  report_type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PHASE 20: AKATSUKI COMMUNITY
CREATE TABLE IF NOT EXISTS community_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  notification_prefs JSONB NOT NULL DEFAULT '{"responses":true,"projectFeedback":true,"groupUpdates":true,"moderationDecisions":true,"announcements":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  post_type VARCHAR(30) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  code_snippet TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  reaction_counts JSONB NOT NULL DEFAULT '{"helpful":0,"insightful":0}'::jsonb,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  content TEXT NOT NULL,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_saved_posts (
  owner_key VARCHAR(120) NOT NULL,
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, post_id)
);

CREATE TABLE IF NOT EXISTS community_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(40) NOT NULL,
  technologies JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_objectives TEXT NOT NULL DEFAULT '',
  progress_percent INTEGER NOT NULL DEFAULT 0,
  screenshot_url TEXT NOT NULL DEFAULT '',
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  teacher_alias VARCHAR(60) NOT NULL,
  mission_title VARCHAR(200) NOT NULL,
  shared_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_count INTEGER NOT NULL DEFAULT 0,
  target_count INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  moderator_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS community_moderation_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_alias VARCHAR(60) NOT NULL,
  action VARCHAR(40) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL,
  notif_type VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  remember_me BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reset_tokens_user_id ON password_reset_tokens (user_id);

CREATE TABLE IF NOT EXISTS student_onboarding (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  education_level VARCHAR(60) NOT NULL,
  education_board VARCHAR(80) NOT NULL,
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_goals JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  preferred_language VARCHAR(40) NOT NULL DEFAULT 'English',
  learning_styles JSONB NOT NULL DEFAULT '[]'::jsonb,
  study_reminder VARCHAR(60) NOT NULL DEFAULT 'Evening (7:00 PM)',
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  board VARCHAR(80) NOT NULL DEFAULT 'CBSE',
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  goals TEXT NOT NULL DEFAULT '',
  available_daily_minutes INTEGER NOT NULL DEFAULT 90,
  preferred_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_dates TEXT NOT NULL DEFAULT '',
  revision_needs TEXT NOT NULL DEFAULT '',
  ai_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  plan_id UUID REFERENCES study_plans(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  topic VARCHAR(160) NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  difficulty VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  priority VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE NOT NULL,
  start_time VARCHAR(5) NOT NULL DEFAULT '16:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '16:30',
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  xp_reward INTEGER NOT NULL DEFAULT 50,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  source_module VARCHAR(60) NOT NULL DEFAULT 'shinobi-missions',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  mission_id UUID REFERENCES study_missions(id) ON DELETE SET NULL,
  mission_title VARCHAR(200) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  actual_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mission_preferences (
  owner_key VARCHAR(120) PRIMARY KEY,
  break_interval_minutes INTEGER NOT NULL DEFAULT 25,
  break_duration_minutes INTEGER NOT NULL DEFAULT 5,
  daily_limit_minutes INTEGER NOT NULL DEFAULT 180,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_questions (
  id VARCHAR(140) PRIMARY KEY,
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  difficulty VARCHAR(16) NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type VARCHAR(32) NOT NULL CHECK (
    question_type IN (
      'mcq',
      'multiple_select',
      'true_false',
      'fill_blank',
      'match',
      'assertion_reason',
      'numerical',
      'passage',
      'image_based'
    )
  ),
  prompt TEXT NOT NULL,
  passage TEXT,
  image_diagram_key VARCHAR(80),
  image_caption TEXT,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_pairs JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  explanation TEXT NOT NULL,
  source VARCHAR(200) NOT NULL,
  is_previous_year BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL,
  mode VARCHAR(32) NOT NULL CHECK (mode IN ('practice', 'exam', 'revision', 'adaptive')),
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL DEFAULT '',
  difficulty VARCHAR(16) NOT NULL,
  time_limit_minutes INTEGER NOT NULL DEFAULT 15,
  question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  marked_for_review JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_stats (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  best_score_percent INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_exam_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  target_exam_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_exam_dates JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_syllabus_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  exam_id VARCHAR(80) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  available_hours_per_week INTEGER NOT NULL DEFAULT 14,
  target_date VARCHAR(20) NOT NULL DEFAULT '',
  roadmap_text TEXT NOT NULL,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL CHECK (
    lab_type IN ('physics', 'chemistry', 'biology', 'electronics', 'robotics', 'coding')
  ),
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  difficulty_level VARCHAR(24) NOT NULL DEFAULT 'beginner',
  experiment_id VARCHAR(80) NOT NULL DEFAULT '',
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  results_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_experiment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL,
  experiment_id VARCHAR(80) NOT NULL,
  inputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quest_progress (
  owner_key VARCHAR(120) PRIMARY KEY,
  completed_node_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  claimed_quest_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_world_ids JSONB NOT NULL DEFAULT '["academy-entrance"]'::jsonb,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  collectibles JSONB NOT NULL DEFAULT '[]'::jsonb,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_gear VARCHAR(80) NOT NULL DEFAULT 'academy-headband',
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  player_alias VARCHAR(60) NOT NULL,
  game_id VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_levels JSONB NOT NULL DEFAULT '{}'::jsonb,
  daily_challenge_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS progression_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  shinobi_rank VARCHAR(60) NOT NULL DEFAULT 'Academy Student',
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  active_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_cosmetics JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  source_module VARCHAR(60) NOT NULL,
  activity_type VARCHAR(80) NOT NULL,
  xp_amount INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_xp_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_coin_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  achievement_id VARCHAR(80) NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, achievement_id)
);

CREATE TABLE IF NOT EXISTS reward_inventory (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  reward_id VARCHAR(80) NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, reward_id)
);

CREATE TABLE IF NOT EXISTS leaderboard_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  leaderboard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  category VARCHAR(40) NOT NULL,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  rank_badge VARCHAR(60) NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  improvement_delta INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_leaderboard_owner_cat UNIQUE (owner_key, category)
);

CREATE TABLE IF NOT EXISTS shinobi_challenges (
  id VARCHAR(80) PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  instructions TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 60,
  coins_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS challenge_participation (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  challenge_id VARCHAR(80) NOT NULL REFERENCES shinobi_challenges(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, challenge_id)
);

CREATE TABLE IF NOT EXISTS competition_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  invite_code VARCHAR(16) NOT NULL UNIQUE,
  moderator_key VARCHAR(120) NOT NULL,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  group_mission_title VARCHAR(200) NOT NULL,
  group_progress INTEGER NOT NULL DEFAULT 0,
  group_target INTEGER NOT NULL DEFAULT 5,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seasonal_events (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  theme VARCHAR(160) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  badge_reward VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  category VARCHAR(60) NOT NULL DEFAULT 'chapter',
  target_count INTEGER NOT NULL DEFAULT 1,
  current_progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  analytics_private BOOLEAN NOT NULL DEFAULT TRUE,
  ai_analysis_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  report_type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PHASE 20: AKATSUKI COMMUNITY
CREATE TABLE IF NOT EXISTS community_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  notification_prefs JSONB NOT NULL DEFAULT '{"responses":true,"projectFeedback":true,"groupUpdates":true,"moderationDecisions":true,"announcements":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  post_type VARCHAR(30) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  code_snippet TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  reaction_counts JSONB NOT NULL DEFAULT '{"helpful":0,"insightful":0}'::jsonb,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  content TEXT NOT NULL,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_saved_posts (
  owner_key VARCHAR(120) NOT NULL,
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, post_id)
);

CREATE TABLE IF NOT EXISTS community_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(40) NOT NULL,
  technologies JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_objectives TEXT NOT NULL DEFAULT '',
  progress_percent INTEGER NOT NULL DEFAULT 0,
  screenshot_url TEXT NOT NULL DEFAULT '',
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  teacher_alias VARCHAR(60) NOT NULL,
  mission_title VARCHAR(200) NOT NULL,
  shared_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_count INTEGER NOT NULL DEFAULT 0,
  target_count INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  moderator_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS community_moderation_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_alias VARCHAR(60) NOT NULL,
  action VARCHAR(40) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL,
  notif_type VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title VARCHAR(160) NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 3,
  completed_count INTEGER NOT NULL DEFAULT 0,
  xp_reward INTEGER NOT NULL DEFAULT 150,
  reward_claimed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_daily_mission UNIQUE (user_id, mission_date, title)
);

CREATE TABLE IF NOT EXISTS learning_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(80) NOT NULL,
  chapter_title VARCHAR(160) NOT NULL,
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  last_opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_chapter UNIQUE (user_id, subject, chapter_title)
);

CREATE TABLE IF NOT EXISTS ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(160) NOT NULL DEFAULT 'New Study Session',
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  learning_mode VARCHAR(32) NOT NULL DEFAULT 'simple',
  language VARCHAR(40) NOT NULL DEFAULT 'English',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  board VARCHAR(80) NOT NULL DEFAULT 'CBSE',
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  goals TEXT NOT NULL DEFAULT '',
  available_daily_minutes INTEGER NOT NULL DEFAULT 90,
  preferred_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_dates TEXT NOT NULL DEFAULT '',
  revision_needs TEXT NOT NULL DEFAULT '',
  ai_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  plan_id UUID REFERENCES study_plans(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  topic VARCHAR(160) NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  difficulty VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  priority VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE NOT NULL,
  start_time VARCHAR(5) NOT NULL DEFAULT '16:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '16:30',
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  xp_reward INTEGER NOT NULL DEFAULT 50,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  source_module VARCHAR(60) NOT NULL DEFAULT 'shinobi-missions',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  mission_id UUID REFERENCES study_missions(id) ON DELETE SET NULL,
  mission_title VARCHAR(200) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  actual_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mission_preferences (
  owner_key VARCHAR(120) PRIMARY KEY,
  break_interval_minutes INTEGER NOT NULL DEFAULT 25,
  break_duration_minutes INTEGER NOT NULL DEFAULT 5,
  daily_limit_minutes INTEGER NOT NULL DEFAULT 180,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_questions (
  id VARCHAR(140) PRIMARY KEY,
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  difficulty VARCHAR(16) NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type VARCHAR(32) NOT NULL CHECK (
    question_type IN (
      'mcq',
      'multiple_select',
      'true_false',
      'fill_blank',
      'match',
      'assertion_reason',
      'numerical',
      'passage',
      'image_based'
    )
  ),
  prompt TEXT NOT NULL,
  passage TEXT,
  image_diagram_key VARCHAR(80),
  image_caption TEXT,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_pairs JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  explanation TEXT NOT NULL,
  source VARCHAR(200) NOT NULL,
  is_previous_year BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL,
  mode VARCHAR(32) NOT NULL CHECK (mode IN ('practice', 'exam', 'revision', 'adaptive')),
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL DEFAULT '',
  difficulty VARCHAR(16) NOT NULL,
  time_limit_minutes INTEGER NOT NULL DEFAULT 15,
  question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  marked_for_review JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_stats (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  best_score_percent INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_exam_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  target_exam_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_exam_dates JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_syllabus_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  exam_id VARCHAR(80) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  available_hours_per_week INTEGER NOT NULL DEFAULT 14,
  target_date VARCHAR(20) NOT NULL DEFAULT '',
  roadmap_text TEXT NOT NULL,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL CHECK (
    lab_type IN ('physics', 'chemistry', 'biology', 'electronics', 'robotics', 'coding')
  ),
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  difficulty_level VARCHAR(24) NOT NULL DEFAULT 'beginner',
  experiment_id VARCHAR(80) NOT NULL DEFAULT '',
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  results_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_experiment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL,
  experiment_id VARCHAR(80) NOT NULL,
  inputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quest_progress (
  owner_key VARCHAR(120) PRIMARY KEY,
  completed_node_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  claimed_quest_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_world_ids JSONB NOT NULL DEFAULT '["academy-entrance"]'::jsonb,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  collectibles JSONB NOT NULL DEFAULT '[]'::jsonb,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_gear VARCHAR(80) NOT NULL DEFAULT 'academy-headband',
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  player_alias VARCHAR(60) NOT NULL,
  game_id VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_levels JSONB NOT NULL DEFAULT '{}'::jsonb,
  daily_challenge_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS progression_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  shinobi_rank VARCHAR(60) NOT NULL DEFAULT 'Academy Student',
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  active_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_cosmetics JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  source_module VARCHAR(60) NOT NULL,
  activity_type VARCHAR(80) NOT NULL,
  xp_amount INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_xp_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_coin_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  achievement_id VARCHAR(80) NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, achievement_id)
);

CREATE TABLE IF NOT EXISTS reward_inventory (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  reward_id VARCHAR(80) NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, reward_id)
);

CREATE TABLE IF NOT EXISTS leaderboard_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  leaderboard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  category VARCHAR(40) NOT NULL,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  rank_badge VARCHAR(60) NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  improvement_delta INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_leaderboard_owner_cat UNIQUE (owner_key, category)
);

CREATE TABLE IF NOT EXISTS shinobi_challenges (
  id VARCHAR(80) PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  instructions TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 60,
  coins_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS challenge_participation (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  challenge_id VARCHAR(80) NOT NULL REFERENCES shinobi_challenges(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, challenge_id)
);

CREATE TABLE IF NOT EXISTS competition_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  invite_code VARCHAR(16) NOT NULL UNIQUE,
  moderator_key VARCHAR(120) NOT NULL,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  group_mission_title VARCHAR(200) NOT NULL,
  group_progress INTEGER NOT NULL DEFAULT 0,
  group_target INTEGER NOT NULL DEFAULT 5,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seasonal_events (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  theme VARCHAR(160) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  badge_reward VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  category VARCHAR(60) NOT NULL DEFAULT 'chapter',
  target_count INTEGER NOT NULL DEFAULT 1,
  current_progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  analytics_private BOOLEAN NOT NULL DEFAULT TRUE,
  ai_analysis_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  report_type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PHASE 20: AKATSUKI COMMUNITY
CREATE TABLE IF NOT EXISTS community_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  notification_prefs JSONB NOT NULL DEFAULT '{"responses":true,"projectFeedback":true,"groupUpdates":true,"moderationDecisions":true,"announcements":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  post_type VARCHAR(30) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  code_snippet TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  reaction_counts JSONB NOT NULL DEFAULT '{"helpful":0,"insightful":0}'::jsonb,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  content TEXT NOT NULL,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_saved_posts (
  owner_key VARCHAR(120) NOT NULL,
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, post_id)
);

CREATE TABLE IF NOT EXISTS community_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(40) NOT NULL,
  technologies JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_objectives TEXT NOT NULL DEFAULT '',
  progress_percent INTEGER NOT NULL DEFAULT 0,
  screenshot_url TEXT NOT NULL DEFAULT '',
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  teacher_alias VARCHAR(60) NOT NULL,
  mission_title VARCHAR(200) NOT NULL,
  shared_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_count INTEGER NOT NULL DEFAULT 0,
  target_count INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  moderator_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS community_moderation_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_alias VARCHAR(60) NOT NULL,
  action VARCHAR(40) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL,
  notif_type VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_owner ON ai_conversations (owner_key, updated_at DESC);

CREATE TABLE IF NOT EXISTS ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  attachment_name VARCHAR(255),
  attachment_type VARCHAR(32),
  learning_mode VARCHAR(32),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON ai_messages (conversation_id, created_at ASC);

CREATE TABLE IF NOT EXISTS socrates_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  grade VARCHAR(60) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  topic VARCHAR(200) NOT NULL,
  difficulty VARCHAR(24) NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  language VARCHAR(40) NOT NULL DEFAULT 'English',
  objective TEXT,
  mode VARCHAR(16) NOT NULL DEFAULT 'socratic' CHECK (mode IN ('socratic', 'direct')),
  questions_answered INTEGER NOT NULL DEFAULT 0,
  hints_used INTEGER NOT NULL DEFAULT 0,
  misconceptions JSONB NOT NULL DEFAULT '[]'::jsonb,
  concepts_understood JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  reflection_report JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  board VARCHAR(80) NOT NULL DEFAULT 'CBSE',
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  goals TEXT NOT NULL DEFAULT '',
  available_daily_minutes INTEGER NOT NULL DEFAULT 90,
  preferred_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_dates TEXT NOT NULL DEFAULT '',
  revision_needs TEXT NOT NULL DEFAULT '',
  ai_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  plan_id UUID REFERENCES study_plans(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  topic VARCHAR(160) NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  difficulty VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  priority VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE NOT NULL,
  start_time VARCHAR(5) NOT NULL DEFAULT '16:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '16:30',
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  xp_reward INTEGER NOT NULL DEFAULT 50,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  source_module VARCHAR(60) NOT NULL DEFAULT 'shinobi-missions',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  mission_id UUID REFERENCES study_missions(id) ON DELETE SET NULL,
  mission_title VARCHAR(200) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  actual_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mission_preferences (
  owner_key VARCHAR(120) PRIMARY KEY,
  break_interval_minutes INTEGER NOT NULL DEFAULT 25,
  break_duration_minutes INTEGER NOT NULL DEFAULT 5,
  daily_limit_minutes INTEGER NOT NULL DEFAULT 180,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_questions (
  id VARCHAR(140) PRIMARY KEY,
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  difficulty VARCHAR(16) NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type VARCHAR(32) NOT NULL CHECK (
    question_type IN (
      'mcq',
      'multiple_select',
      'true_false',
      'fill_blank',
      'match',
      'assertion_reason',
      'numerical',
      'passage',
      'image_based'
    )
  ),
  prompt TEXT NOT NULL,
  passage TEXT,
  image_diagram_key VARCHAR(80),
  image_caption TEXT,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_pairs JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  explanation TEXT NOT NULL,
  source VARCHAR(200) NOT NULL,
  is_previous_year BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL,
  mode VARCHAR(32) NOT NULL CHECK (mode IN ('practice', 'exam', 'revision', 'adaptive')),
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL DEFAULT '',
  difficulty VARCHAR(16) NOT NULL,
  time_limit_minutes INTEGER NOT NULL DEFAULT 15,
  question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  marked_for_review JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_stats (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  best_score_percent INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_exam_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  target_exam_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_exam_dates JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_syllabus_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  exam_id VARCHAR(80) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  available_hours_per_week INTEGER NOT NULL DEFAULT 14,
  target_date VARCHAR(20) NOT NULL DEFAULT '',
  roadmap_text TEXT NOT NULL,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL CHECK (
    lab_type IN ('physics', 'chemistry', 'biology', 'electronics', 'robotics', 'coding')
  ),
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  difficulty_level VARCHAR(24) NOT NULL DEFAULT 'beginner',
  experiment_id VARCHAR(80) NOT NULL DEFAULT '',
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  results_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_experiment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL,
  experiment_id VARCHAR(80) NOT NULL,
  inputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quest_progress (
  owner_key VARCHAR(120) PRIMARY KEY,
  completed_node_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  claimed_quest_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_world_ids JSONB NOT NULL DEFAULT '["academy-entrance"]'::jsonb,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  collectibles JSONB NOT NULL DEFAULT '[]'::jsonb,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_gear VARCHAR(80) NOT NULL DEFAULT 'academy-headband',
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  player_alias VARCHAR(60) NOT NULL,
  game_id VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_levels JSONB NOT NULL DEFAULT '{}'::jsonb,
  daily_challenge_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS progression_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  shinobi_rank VARCHAR(60) NOT NULL DEFAULT 'Academy Student',
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  active_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_cosmetics JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  source_module VARCHAR(60) NOT NULL,
  activity_type VARCHAR(80) NOT NULL,
  xp_amount INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_xp_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_coin_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  achievement_id VARCHAR(80) NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, achievement_id)
);

CREATE TABLE IF NOT EXISTS reward_inventory (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  reward_id VARCHAR(80) NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, reward_id)
);

CREATE TABLE IF NOT EXISTS leaderboard_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  leaderboard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  category VARCHAR(40) NOT NULL,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  rank_badge VARCHAR(60) NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  improvement_delta INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_leaderboard_owner_cat UNIQUE (owner_key, category)
);

CREATE TABLE IF NOT EXISTS shinobi_challenges (
  id VARCHAR(80) PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  instructions TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 60,
  coins_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS challenge_participation (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  challenge_id VARCHAR(80) NOT NULL REFERENCES shinobi_challenges(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, challenge_id)
);

CREATE TABLE IF NOT EXISTS competition_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  invite_code VARCHAR(16) NOT NULL UNIQUE,
  moderator_key VARCHAR(120) NOT NULL,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  group_mission_title VARCHAR(200) NOT NULL,
  group_progress INTEGER NOT NULL DEFAULT 0,
  group_target INTEGER NOT NULL DEFAULT 5,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seasonal_events (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  theme VARCHAR(160) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  badge_reward VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  category VARCHAR(60) NOT NULL DEFAULT 'chapter',
  target_count INTEGER NOT NULL DEFAULT 1,
  current_progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  analytics_private BOOLEAN NOT NULL DEFAULT TRUE,
  ai_analysis_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  report_type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PHASE 20: AKATSUKI COMMUNITY
CREATE TABLE IF NOT EXISTS community_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  notification_prefs JSONB NOT NULL DEFAULT '{"responses":true,"projectFeedback":true,"groupUpdates":true,"moderationDecisions":true,"announcements":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  post_type VARCHAR(30) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  code_snippet TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  reaction_counts JSONB NOT NULL DEFAULT '{"helpful":0,"insightful":0}'::jsonb,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  content TEXT NOT NULL,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_saved_posts (
  owner_key VARCHAR(120) NOT NULL,
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, post_id)
);

CREATE TABLE IF NOT EXISTS community_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(40) NOT NULL,
  technologies JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_objectives TEXT NOT NULL DEFAULT '',
  progress_percent INTEGER NOT NULL DEFAULT 0,
  screenshot_url TEXT NOT NULL DEFAULT '',
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  teacher_alias VARCHAR(60) NOT NULL,
  mission_title VARCHAR(200) NOT NULL,
  shared_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_count INTEGER NOT NULL DEFAULT 0,
  target_count INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  moderator_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS community_moderation_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_alias VARCHAR(60) NOT NULL,
  action VARCHAR(40) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL,
  notif_type VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_socrates_sessions_owner ON socrates_sessions (owner_key, updated_at DESC);

CREATE TABLE IF NOT EXISTS socrates_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES socrates_sessions(id) ON DELETE CASCADE,
  role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  hint_level INTEGER,
  mode VARCHAR(16) NOT NULL DEFAULT 'socratic',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_socrates_messages_session ON socrates_messages (session_id, created_at ASC);

CREATE TABLE IF NOT EXISTS library_resources (
  id VARCHAR(120) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  subject VARCHAR(80) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  education_board VARCHAR(80) NOT NULL,
  language VARCHAR(40) NOT NULL DEFAULT 'English',
  file_location TEXT,
  cover_image TEXT,
  source_url TEXT NOT NULL,
  author_or_org VARCHAR(160) NOT NULL,
  license_info VARCHAR(160) NOT NULL,
  download_permitted BOOLEAN NOT NULL DEFAULT FALSE,
  file_format VARCHAR(24) NOT NULL DEFAULT 'OER-TEXT',
  resource_type VARCHAR(40) NOT NULL DEFAULT 'Textbook Chapter',
  publication_info VARCHAR(160) NOT NULL,
  chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  pages JSONB NOT NULL DEFAULT '[]'::jsonb,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_library_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  resource_id VARCHAR(120) NOT NULL REFERENCES library_resources(id) ON DELETE CASCADE,
  is_saved BOOLEAN NOT NULL DEFAULT FALSE,
  is_downloaded BOOLEAN NOT NULL DEFAULT FALSE,
  last_page INTEGER NOT NULL DEFAULT 1,
  total_pages INTEGER NOT NULL DEFAULT 1,
  progress_percent INTEGER NOT NULL DEFAULT 0,
  last_read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_library_resource UNIQUE (owner_key, resource_id)
);

CREATE TABLE IF NOT EXISTS library_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  resource_id VARCHAR(120) NOT NULL REFERENCES library_resources(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL,
  label VARCHAR(160) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS library_annotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  resource_id VARCHAR(120) NOT NULL REFERENCES library_resources(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL,
  highlight_text TEXT,
  note_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS curriculum_entries (
  id VARCHAR(140) PRIMARY KEY,
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  academic_year VARCHAR(20) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  subtopics JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
  important_concepts JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_definitions JSONB NOT NULL DEFAULT '[]'::jsonb,
  formulas JSONB NOT NULL DEFAULT '[]'::jsonb,
  simple_explanation TEXT NOT NULL,
  detailed_explanation TEXT NOT NULL,
  examples JSONB NOT NULL DEFAULT '[]'::jsonb,
  visual_summary TEXT NOT NULL,
  practice_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  revision_summary TEXT NOT NULL,
  source VARCHAR(200) NOT NULL,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'pending_verification'
    CHECK (verification_status IN ('verified', 'pending_verification')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS curriculum_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  topic_id VARCHAR(140) NOT NULL REFERENCES curriculum_entries(id) ON DELETE CASCADE,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_curriculum_progress UNIQUE (owner_key, topic_id)
);

CREATE TABLE IF NOT EXISTS scroll_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  board VARCHAR(80) NOT NULL DEFAULT 'CBSE',
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_favourite BOOLEAN NOT NULL DEFAULT FALSE,
  is_bookmarked BOOLEAN NOT NULL DEFAULT FALSE,
  last_viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  board VARCHAR(80) NOT NULL DEFAULT 'CBSE',
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  goals TEXT NOT NULL DEFAULT '',
  available_daily_minutes INTEGER NOT NULL DEFAULT 90,
  preferred_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_dates TEXT NOT NULL DEFAULT '',
  revision_needs TEXT NOT NULL DEFAULT '',
  ai_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  plan_id UUID REFERENCES study_plans(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  topic VARCHAR(160) NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  difficulty VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  priority VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE NOT NULL,
  start_time VARCHAR(5) NOT NULL DEFAULT '16:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '16:30',
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  xp_reward INTEGER NOT NULL DEFAULT 50,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  source_module VARCHAR(60) NOT NULL DEFAULT 'shinobi-missions',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  mission_id UUID REFERENCES study_missions(id) ON DELETE SET NULL,
  mission_title VARCHAR(200) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  actual_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mission_preferences (
  owner_key VARCHAR(120) PRIMARY KEY,
  break_interval_minutes INTEGER NOT NULL DEFAULT 25,
  break_duration_minutes INTEGER NOT NULL DEFAULT 5,
  daily_limit_minutes INTEGER NOT NULL DEFAULT 180,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_questions (
  id VARCHAR(140) PRIMARY KEY,
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  difficulty VARCHAR(16) NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type VARCHAR(32) NOT NULL CHECK (
    question_type IN (
      'mcq',
      'multiple_select',
      'true_false',
      'fill_blank',
      'match',
      'assertion_reason',
      'numerical',
      'passage',
      'image_based'
    )
  ),
  prompt TEXT NOT NULL,
  passage TEXT,
  image_diagram_key VARCHAR(80),
  image_caption TEXT,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_pairs JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  explanation TEXT NOT NULL,
  source VARCHAR(200) NOT NULL,
  is_previous_year BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL,
  mode VARCHAR(32) NOT NULL CHECK (mode IN ('practice', 'exam', 'revision', 'adaptive')),
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL DEFAULT '',
  difficulty VARCHAR(16) NOT NULL,
  time_limit_minutes INTEGER NOT NULL DEFAULT 15,
  question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  marked_for_review JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_stats (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  best_score_percent INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_exam_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  target_exam_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_exam_dates JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_syllabus_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  exam_id VARCHAR(80) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  available_hours_per_week INTEGER NOT NULL DEFAULT 14,
  target_date VARCHAR(20) NOT NULL DEFAULT '',
  roadmap_text TEXT NOT NULL,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL CHECK (
    lab_type IN ('physics', 'chemistry', 'biology', 'electronics', 'robotics', 'coding')
  ),
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  difficulty_level VARCHAR(24) NOT NULL DEFAULT 'beginner',
  experiment_id VARCHAR(80) NOT NULL DEFAULT '',
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  results_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_experiment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL,
  experiment_id VARCHAR(80) NOT NULL,
  inputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quest_progress (
  owner_key VARCHAR(120) PRIMARY KEY,
  completed_node_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  claimed_quest_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_world_ids JSONB NOT NULL DEFAULT '["academy-entrance"]'::jsonb,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  collectibles JSONB NOT NULL DEFAULT '[]'::jsonb,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_gear VARCHAR(80) NOT NULL DEFAULT 'academy-headband',
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  player_alias VARCHAR(60) NOT NULL,
  game_id VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_levels JSONB NOT NULL DEFAULT '{}'::jsonb,
  daily_challenge_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS progression_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  shinobi_rank VARCHAR(60) NOT NULL DEFAULT 'Academy Student',
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  active_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_cosmetics JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  source_module VARCHAR(60) NOT NULL,
  activity_type VARCHAR(80) NOT NULL,
  xp_amount INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_xp_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_coin_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  achievement_id VARCHAR(80) NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, achievement_id)
);

CREATE TABLE IF NOT EXISTS reward_inventory (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  reward_id VARCHAR(80) NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, reward_id)
);

CREATE TABLE IF NOT EXISTS leaderboard_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  leaderboard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  category VARCHAR(40) NOT NULL,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  rank_badge VARCHAR(60) NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  improvement_delta INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_leaderboard_owner_cat UNIQUE (owner_key, category)
);

CREATE TABLE IF NOT EXISTS shinobi_challenges (
  id VARCHAR(80) PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  instructions TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 60,
  coins_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS challenge_participation (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  challenge_id VARCHAR(80) NOT NULL REFERENCES shinobi_challenges(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, challenge_id)
);

CREATE TABLE IF NOT EXISTS competition_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  invite_code VARCHAR(16) NOT NULL UNIQUE,
  moderator_key VARCHAR(120) NOT NULL,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  group_mission_title VARCHAR(200) NOT NULL,
  group_progress INTEGER NOT NULL DEFAULT 0,
  group_target INTEGER NOT NULL DEFAULT 5,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seasonal_events (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  theme VARCHAR(160) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  badge_reward VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  category VARCHAR(60) NOT NULL DEFAULT 'chapter',
  target_count INTEGER NOT NULL DEFAULT 1,
  current_progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  analytics_private BOOLEAN NOT NULL DEFAULT TRUE,
  ai_analysis_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  report_type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PHASE 20: AKATSUKI COMMUNITY
CREATE TABLE IF NOT EXISTS community_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  notification_prefs JSONB NOT NULL DEFAULT '{"responses":true,"projectFeedback":true,"groupUpdates":true,"moderationDecisions":true,"announcements":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  post_type VARCHAR(30) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  code_snippet TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  reaction_counts JSONB NOT NULL DEFAULT '{"helpful":0,"insightful":0}'::jsonb,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  content TEXT NOT NULL,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_saved_posts (
  owner_key VARCHAR(120) NOT NULL,
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, post_id)
);

CREATE TABLE IF NOT EXISTS community_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(40) NOT NULL,
  technologies JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_objectives TEXT NOT NULL DEFAULT '',
  progress_percent INTEGER NOT NULL DEFAULT 0,
  screenshot_url TEXT NOT NULL DEFAULT '',
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  teacher_alias VARCHAR(60) NOT NULL,
  mission_title VARCHAR(200) NOT NULL,
  shared_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_count INTEGER NOT NULL DEFAULT 0,
  target_count INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  moderator_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS community_moderation_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_alias VARCHAR(60) NOT NULL,
  action VARCHAR(40) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL,
  notif_type VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scroll_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  summary_type VARCHAR(40) NOT NULL,
  content TEXT NOT NULL,
  source_label VARCHAR(200) NOT NULL,
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scroll_flashcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  deck_title VARCHAR(200) NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  difficulty VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'difficult')),
  status VARCHAR(24) NOT NULL DEFAULT 'unseen' CHECK (status IN ('unseen', 'understood', 'needs_revision')),
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scroll_mindmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  central_topic VARCHAR(200) NOT NULL,
  nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  grade VARCHAR(40) NOT NULL DEFAULT 'Grade 10',
  board VARCHAR(80) NOT NULL DEFAULT 'CBSE',
  subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  goals TEXT NOT NULL DEFAULT '',
  available_daily_minutes INTEGER NOT NULL DEFAULT 90,
  preferred_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_dates TEXT NOT NULL DEFAULT '',
  revision_needs TEXT NOT NULL DEFAULT '',
  ai_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  plan_id UUID REFERENCES study_plans(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  chapter VARCHAR(160) NOT NULL DEFAULT '',
  topic VARCHAR(160) NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  difficulty VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  priority VARCHAR(16) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date DATE NOT NULL,
  start_time VARCHAR(5) NOT NULL DEFAULT '16:00',
  end_time VARCHAR(5) NOT NULL DEFAULT '16:30',
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  xp_reward INTEGER NOT NULL DEFAULT 50,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  source_module VARCHAR(60) NOT NULL DEFAULT 'shinobi-missions',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  mission_id UUID REFERENCES study_missions(id) ON DELETE SET NULL,
  mission_title VARCHAR(200) NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  actual_seconds INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mission_preferences (
  owner_key VARCHAR(120) PRIMARY KEY,
  break_interval_minutes INTEGER NOT NULL DEFAULT 25,
  break_duration_minutes INTEGER NOT NULL DEFAULT 5,
  daily_limit_minutes INTEGER NOT NULL DEFAULT 180,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_questions (
  id VARCHAR(140) PRIMARY KEY,
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL,
  topic VARCHAR(180) NOT NULL,
  difficulty VARCHAR(16) NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  question_type VARCHAR(32) NOT NULL CHECK (
    question_type IN (
      'mcq',
      'multiple_select',
      'true_false',
      'fill_blank',
      'match',
      'assertion_reason',
      'numerical',
      'passage',
      'image_based'
    )
  ),
  prompt TEXT NOT NULL,
  passage TEXT,
  image_diagram_key VARCHAR(80),
  image_caption TEXT,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  match_pairs JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  explanation TEXT NOT NULL,
  source VARCHAR(200) NOT NULL,
  is_previous_year BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  category VARCHAR(40) NOT NULL,
  mode VARCHAR(32) NOT NULL CHECK (mode IN ('practice', 'exam', 'revision', 'adaptive')),
  grade VARCHAR(40) NOT NULL,
  board VARCHAR(80) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  chapter VARCHAR(180) NOT NULL DEFAULT '',
  difficulty VARCHAR(16) NOT NULL,
  time_limit_minutes INTEGER NOT NULL DEFAULT 15,
  question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  marked_for_review JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  elapsed_seconds INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tsukuyomi_stats (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  best_score_percent INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_exam_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  target_exam_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_exam_dates JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_syllabus_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hokage_roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  exam_id VARCHAR(80) NOT NULL,
  grade VARCHAR(40) NOT NULL,
  available_hours_per_week INTEGER NOT NULL DEFAULT 14,
  target_date VARCHAR(20) NOT NULL DEFAULT '',
  roadmap_text TEXT NOT NULL,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL CHECK (
    lab_type IN ('physics', 'chemistry', 'biology', 'electronics', 'robotics', 'coding')
  ),
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  difficulty_level VARCHAR(24) NOT NULL DEFAULT 'beginner',
  experiment_id VARCHAR(80) NOT NULL DEFAULT '',
  state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  results_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_experiment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  lab_type VARCHAR(40) NOT NULL,
  experiment_id VARCHAR(80) NOT NULL,
  inputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quest_progress (
  owner_key VARCHAR(120) PRIMARY KEY,
  completed_node_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  claimed_quest_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_world_ids JSONB NOT NULL DEFAULT '["academy-entrance"]'::jsonb,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
  collectibles JSONB NOT NULL DEFAULT '[]'::jsonb,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_gear VARCHAR(80) NOT NULL DEFAULT 'academy-headband',
  difficult_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  player_alias VARCHAR(60) NOT NULL,
  game_id VARCHAR(80) NOT NULL,
  category VARCHAR(40) NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  score INTEGER NOT NULL DEFAULT 0,
  max_score INTEGER NOT NULL DEFAULT 0,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arcade_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  cosmetics JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlocked_levels JSONB NOT NULL DEFAULT '{}'::jsonb,
  daily_challenge_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS progression_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  total_xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  shinobi_rank VARCHAR(60) NOT NULL DEFAULT 'Academy Student',
  current_streak INTEGER NOT NULL DEFAULT 0,
  longest_streak INTEGER NOT NULL DEFAULT 0,
  active_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  equipped_cosmetics JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  source_module VARCHAR(60) NOT NULL,
  activity_type VARCHAR(80) NOT NULL,
  xp_amount INTEGER NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_xp_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  idempotency_key VARCHAR(180) NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_coin_idempotency UNIQUE (owner_key, idempotency_key)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  achievement_id VARCHAR(80) NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, achievement_id)
);

CREATE TABLE IF NOT EXISTS reward_inventory (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  reward_id VARCHAR(80) NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, reward_id)
);

CREATE TABLE IF NOT EXISTS leaderboard_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  leaderboard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  category VARCHAR(40) NOT NULL,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  rank_badge VARCHAR(60) NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  improvement_delta INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_leaderboard_owner_cat UNIQUE (owner_key, category)
);

CREATE TABLE IF NOT EXISTS shinobi_challenges (
  id VARCHAR(80) PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  difficulty VARCHAR(24) NOT NULL,
  subject VARCHAR(80) NOT NULL,
  instructions TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  xp_reward INTEGER NOT NULL DEFAULT 60,
  coins_reward INTEGER NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS challenge_participation (
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  challenge_id VARCHAR(80) NOT NULL REFERENCES shinobi_challenges(id) ON DELETE CASCADE,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (owner_key, challenge_id)
);

CREATE TABLE IF NOT EXISTS competition_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  invite_code VARCHAR(16) NOT NULL UNIQUE,
  moderator_key VARCHAR(120) NOT NULL,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  group_mission_title VARCHAR(200) NOT NULL,
  group_progress INTEGER NOT NULL DEFAULT 0,
  group_target INTEGER NOT NULL DEFAULT 5,
  badges JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seasonal_events (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  theme VARCHAR(160) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  badge_reward VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS moderation_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  category VARCHAR(60) NOT NULL DEFAULT 'chapter',
  target_count INTEGER NOT NULL DEFAULT 1,
  current_progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_privacy_settings (
  owner_key VARCHAR(120) PRIMARY KEY,
  analytics_private BOOLEAN NOT NULL DEFAULT TRUE,
  ai_analysis_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL DEFAULT 'default',
  report_type VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PHASE 20: AKATSUKI COMMUNITY
CREATE TABLE IF NOT EXISTS community_profiles (
  owner_key VARCHAR(120) PRIMARY KEY,
  pseudonymous_alias VARCHAR(60) NOT NULL,
  opted_in BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  notification_prefs JSONB NOT NULL DEFAULT '{"responses":true,"projectFeedback":true,"groupUpdates":true,"moderationDecisions":true,"announcements":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  post_type VARCHAR(30) NOT NULL,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  code_snippet TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  reaction_counts JSONB NOT NULL DEFAULT '{"helpful":0,"insightful":0}'::jsonb,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  content TEXT NOT NULL,
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_saved_posts (
  owner_key VARCHAR(120) NOT NULL,
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_key, post_id)
);

CREATE TABLE IF NOT EXISTS community_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_key VARCHAR(120) NOT NULL,
  author_alias VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(40) NOT NULL,
  technologies JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_objectives TEXT NOT NULL DEFAULT '',
  progress_percent INTEGER NOT NULL DEFAULT 0,
  screenshot_url TEXT NOT NULL DEFAULT '',
  moderation_status VARCHAR(24) NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_study_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  room_id VARCHAR(60) NOT NULL,
  teacher_alias VARCHAR(60) NOT NULL,
  mission_title VARCHAR(200) NOT NULL,
  shared_resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  member_aliases JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_count INTEGER NOT NULL DEFAULT 0,
  target_count INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_key VARCHAR(120) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  target_alias VARCHAR(60) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  moderator_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS community_moderation_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_alias VARCHAR(60) NOT NULL,
  action VARCHAR(40) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key VARCHAR(120) NOT NULL,
  notif_type VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
