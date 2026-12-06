-- =====================================================================
-- YASA Tasker — user feedback after a rated task (2026-12-06)
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Written ONLY by /api/feedback (service role). Users can't read or write
-- this table from the browser; the team reads it in Supabase or by email.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.feedback (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    task_id       UUID,
    role          TEXT,                 -- 'tasker' | 'freelancer'
    experience    SMALLINT CHECK (experience BETWEEN 1 AND 5),
    went_well     TEXT[] NOT NULL DEFAULT '{}',
    improve       TEXT,
    recommend     TEXT CHECK (recommend IN ('yes','maybe','no')),
    emailed       BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One feedback per person per task
CREATE UNIQUE INDEX IF NOT EXISTS uq_feedback_user_task
    ON public.feedback(user_id, task_id) WHERE task_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_feedback_created ON public.feedback(created_at DESC);

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feedback FROM anon, authenticated;
-- No policies on purpose: only the server (service role) reads/writes.
