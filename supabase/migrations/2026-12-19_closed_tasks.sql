-- =====================================================================
-- YASA Tasker: closed tasks stay closed (2026-12-19)
-- Run once in Supabase > SQL Editor. Safe to re-run.
--
--   1. Nobody can apply to a task that is assigned or completed.
--   2. A completed task can't be switched back (admins still can).
--   3. The "Completed" number on profiles is counted (it was always 0).
--   4. Verified payments missing from the payment ledger are added.
-- =====================================================================
BEGIN;

-- 1. Applications only on open tasks
CREATE OR REPLACE FUNCTION public.yasa_guard_application_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF; -- server / SQL editor
  -- FOR SHARE: waits for an approval in progress instead of slipping past it
  SELECT status INTO s FROM public.tasks WHERE id = NEW.task_id FOR SHARE;
  IF s IS DISTINCT FROM 'open' THEN
    RAISE EXCEPTION 'This task is no longer open for applications';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.yasa_guard_application_insert() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_yasa_guard_application_insert ON public.applications;
CREATE TRIGGER trg_yasa_guard_application_insert
  BEFORE INSERT ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.yasa_guard_application_insert();

-- 2. Completed is final
CREATE OR REPLACE FUNCTION public.yasa_guard_completed_task()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.yasa_is_admin() THEN RETURN NEW; END IF;
  IF OLD.status = 'completed' AND NEW.status IS DISTINCT FROM 'completed' THEN
    RAISE EXCEPTION 'This task is completed and cannot be reopened';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.yasa_guard_completed_task() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_yasa_guard_completed_task ON public.tasks;
CREATE TRIGGER trg_yasa_guard_completed_task
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.yasa_guard_completed_task();

-- 3. Completed count = tasks this person completed as the freelancer
CREATE OR REPLACE FUNCTION public.yasa_refresh_completed_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.profiles p
     SET completed_tasks = (SELECT COUNT(*) FROM public.tasks t
                             WHERE t.assignee_id = p.id AND t.status = 'completed')
   WHERE p.id IN (NEW.assignee_id, OLD.assignee_id);
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.yasa_refresh_completed_count() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_yasa_completed_count ON public.tasks;
CREATE TRIGGER trg_yasa_completed_count
  AFTER UPDATE OF status, assignee_id ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.yasa_refresh_completed_count();

UPDATE public.profiles p
   SET completed_tasks = s.n
  FROM (SELECT assignee_id, COUNT(*) AS n FROM public.tasks
         WHERE status = 'completed' AND assignee_id IS NOT NULL GROUP BY assignee_id) s
 WHERE p.id = s.assignee_id AND p.completed_tasks IS DISTINCT FROM s.n;

-- 4. Missing ledger rows for payments already verified on the blockchain.
--    The amount is the task budget.
INSERT INTO public.payment_ledger
  (task_id, tasker_id, freelancer_id, amount_pi, currency, payment_status,
   transaction_reference, confirmed_by_tasker, created_at)
SELECT t.id, t.poster_id, t.assignee_id, t.budget, 'PI', 'payment_sent',
       t.payment_txid, true, COALESCE(t.payment_completed_at, now())
  FROM public.tasks t
 WHERE t.payment_txid IS NOT NULL AND t.budget IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.payment_ledger l
                    WHERE l.transaction_reference = t.payment_txid);

COMMIT;
