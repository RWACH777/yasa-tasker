-- =====================================================================
-- YASA Tasker — security hardening (2026-12-03)
-- Run once in Supabase → SQL Editor. Safe to re-run.
--
-- Fixes found in the security review:
--   1. Anyone (even not logged in) could read every profile, including
--      email, Pi user id and wallet addresses.
--   2. Any logged-in user could read other people's private chat messages.
--   3. Profiles, tasks and applications could be changed by users who
--      don't own them (open policies from old setup scripts).
--   4. Admin list, presence and ratings were readable without logging in.
--   5. Maintenance database functions could be called by anyone.
--
-- Server routes use the service role and are NOT affected by any of this.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- Helper: is the current user an admin? (SECURITY DEFINER so policies can
-- check admin_users without exposing that table.)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.yasa_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()::text);
$$;
REVOKE ALL ON FUNCTION public.yasa_is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.yasa_is_admin() TO authenticated;

-- Drop every existing policy on the tables we rebuild (old scripts created
-- several overlapping "USING (true)" policies with different names).
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('profiles','messages','tasks','applications','ratings','presence','admin_users')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- PROFILES
-- Logged-in users can see public profile fields of others (name, avatar,
-- ratings). Email, Pi uid and wallet addresses are readable only by the
-- server. Users can edit only their own display name and avatar.
-- ---------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, username, avatar_url, rating, completed_tasks, created_at, updated_at,
              freelancer_username, average_rating, total_ratings, pi_username,
              wallet_updated_at, wallet_acknowledged)
  ON public.profiles TO authenticated;
GRANT UPDATE (freelancer_username, avatar_url, updated_at) ON public.profiles TO authenticated;

CREATE POLICY profiles_select_authenticated ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
-- No INSERT/DELETE for clients: /api/login (service role) creates profiles.

-- Ratings averages are now kept up to date by the database (the app used to
-- write other users' averages from the browser, which required open access).
CREATE OR REPLACE FUNCTION public.yasa_refresh_rating_stats()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE uid uuid;
BEGIN
  uid := COALESCE(NEW.rated_user_id, OLD.rated_user_id);
  IF uid IS NOT NULL THEN
    UPDATE public.profiles p
       SET average_rating = s.avg_rating,
           total_ratings  = s.cnt
      FROM (SELECT ROUND(COALESCE(AVG(rating), 0)::numeric, 2) AS avg_rating, COUNT(*) AS cnt
              FROM public.ratings WHERE rated_user_id = uid) s
     WHERE p.id = uid;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.yasa_refresh_rating_stats() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_yasa_rating_stats ON public.ratings;
CREATE TRIGGER trg_yasa_rating_stats
  AFTER INSERT OR UPDATE OR DELETE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.yasa_refresh_rating_stats();

-- ---------------------------------------------------------------------
-- MESSAGES — only the two people in a conversation can see it.
-- ---------------------------------------------------------------------
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.messages FROM anon;

CREATE POLICY messages_select_participants ON public.messages
  FOR SELECT TO authenticated
  USING (auth.uid() IN (sender_id, receiver_id, recipient_id));
CREATE POLICY messages_insert_as_sender ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid());
CREATE POLICY messages_update_participants ON public.messages
  FOR UPDATE TO authenticated
  USING (auth.uid() IN (sender_id, receiver_id, recipient_id))
  WITH CHECK (auth.uid() IN (sender_id, receiver_id, recipient_id));
CREATE POLICY messages_delete_own ON public.messages
  FOR DELETE TO authenticated
  USING (sender_id = auth.uid());

-- ---------------------------------------------------------------------
-- TASKS — everyone logged in can browse tasks; only the poster creates /
-- deletes; poster, assigned freelancer or an admin can update.
-- ---------------------------------------------------------------------
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tasks FROM anon;

CREATE POLICY tasks_select_authenticated ON public.tasks
  FOR SELECT TO authenticated USING (true);
CREATE POLICY tasks_insert_own ON public.tasks
  FOR INSERT TO authenticated WITH CHECK (poster_id = auth.uid());
CREATE POLICY tasks_update_involved ON public.tasks
  FOR UPDATE TO authenticated
  USING (auth.uid() IN (poster_id, assignee_id) OR public.yasa_is_admin())
  WITH CHECK (auth.uid() IN (poster_id, assignee_id) OR public.yasa_is_admin());
CREATE POLICY tasks_delete_own ON public.tasks
  FOR DELETE TO authenticated USING (poster_id = auth.uid() OR public.yasa_is_admin());

-- A freelancer may update status fields, but not the money / ownership fields.
CREATE OR REPLACE FUNCTION public.yasa_guard_task_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- service role / SQL editor: no restrictions
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;

  IF NEW.poster_id IS DISTINCT FROM OLD.poster_id THEN
    RAISE EXCEPTION 'The task owner cannot be changed';
  END IF;

  IF auth.uid() <> OLD.poster_id AND NOT public.yasa_is_admin() THEN
    IF NEW.budget      IS DISTINCT FROM OLD.budget
    OR NEW.title       IS DISTINCT FROM OLD.title
    OR NEW.description IS DISTINCT FROM OLD.description
    OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
    OR NEW.payment_txid IS DISTINCT FROM OLD.payment_txid THEN
      RAISE EXCEPTION 'Only the task owner can change these task details';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.yasa_guard_task_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_yasa_guard_task_update ON public.tasks;
CREATE TRIGGER trg_yasa_guard_task_update
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.yasa_guard_task_update();

-- ---------------------------------------------------------------------
-- APPLICATIONS — visible to the applicant and the task's poster (and admins).
-- ---------------------------------------------------------------------
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.applications FROM anon;

CREATE POLICY applications_select_involved ON public.applications
  FOR SELECT TO authenticated
  USING (
    applicant_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.poster_id = auth.uid())
    OR public.yasa_is_admin()
  );
CREATE POLICY applications_insert_own ON public.applications
  FOR INSERT TO authenticated WITH CHECK (applicant_id = auth.uid());
CREATE POLICY applications_update_involved ON public.applications
  FOR UPDATE TO authenticated
  USING (
    applicant_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.poster_id = auth.uid())
  );
CREATE POLICY applications_delete_own ON public.applications
  FOR DELETE TO authenticated USING (applicant_id = auth.uid());

-- ---------------------------------------------------------------------
-- RATINGS — logged-in users can read reviews; you can only write your own.
-- ---------------------------------------------------------------------
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ratings FROM anon;

CREATE POLICY ratings_select_authenticated ON public.ratings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY ratings_insert_own ON public.ratings
  FOR INSERT TO authenticated WITH CHECK (rater_id = auth.uid() AND rated_user_id <> auth.uid());
CREATE POLICY ratings_update_own ON public.ratings
  FOR UPDATE TO authenticated USING (rater_id = auth.uid()) WITH CHECK (rater_id = auth.uid());

-- ---------------------------------------------------------------------
-- PRESENCE — logged-in users can see who is online; you set only your own.
-- ---------------------------------------------------------------------
ALTER TABLE public.presence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.presence FROM anon;

CREATE POLICY presence_select_authenticated ON public.presence
  FOR SELECT TO authenticated USING (true);
CREATE POLICY presence_insert_own ON public.presence
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY presence_update_own ON public.presence
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- ADMIN_USERS — a user can only check their own admin row.
-- ---------------------------------------------------------------------
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_users FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.admin_users FROM authenticated;

CREATE POLICY admin_users_select_self ON public.admin_users
  FOR SELECT TO authenticated USING (user_id = auth.uid()::text);

-- ---------------------------------------------------------------------
-- Maintenance functions: not callable from the browser.
-- ---------------------------------------------------------------------
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('process_expired_memberships','send_membership_expiration_notifications',
                        'check_membership_expiration','get_unique_wallet_count')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
  END LOOP;
END $$;

COMMIT;

-- Check (optional): list the policies now in place
-- SELECT tablename, policyname, cmd FROM pg_policies WHERE schemaname='public' ORDER BY 1,2;
