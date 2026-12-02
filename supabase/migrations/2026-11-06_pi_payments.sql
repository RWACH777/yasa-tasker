-- Pi U2A payments: one row per Pi payment identifier. Written ONLY by server
-- routes using the service role. Idempotent via UNIQUE(payment_id) and
-- UNIQUE(txid). Clients may read their own rows; they never write.

CREATE TABLE IF NOT EXISTS public.pi_payments (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id           TEXT NOT NULL UNIQUE,            -- Pi payment identifier
    txid                 TEXT UNIQUE,                     -- blockchain txid, set on completion
    pi_uid               TEXT NOT NULL,                   -- Pi user uid (payer)
    user_id              UUID REFERENCES auth.users(id),  -- our auth user (payer)
    task_id              UUID,
    kind                 TEXT NOT NULL DEFAULT 'task',    -- 'task' | 'membership'
    amount               NUMERIC(20,7) NOT NULL,
    memo                 TEXT,
    metadata             JSONB NOT NULL DEFAULT '{}'::jsonb,
    direction            TEXT NOT NULL DEFAULT 'user_to_app',
    network              TEXT,
    developer_approved   BOOLEAN NOT NULL DEFAULT FALSE,
    transaction_verified BOOLEAN NOT NULL DEFAULT FALSE,
    developer_completed  BOOLEAN NOT NULL DEFAULT FALSE,
    cancelled            BOOLEAN NOT NULL DEFAULT FALSE,
    status               TEXT NOT NULL DEFAULT 'created', -- created|approved|completed|cancelled|failed
    error_message        TEXT,
    pi_created_at        TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pi_payments_user    ON public.pi_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_pi_payments_task    ON public.pi_payments(task_id);
CREATE INDEX IF NOT EXISTS idx_pi_payments_status  ON public.pi_payments(status);

ALTER TABLE public.pi_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pi_payments_select_own ON public.pi_payments;
CREATE POLICY pi_payments_select_own ON public.pi_payments
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());
-- No INSERT/UPDATE/DELETE policies: only the service role writes.

-- Manual-TXID flow: a txid may be consumed by exactly one task.
CREATE UNIQUE INDEX IF NOT EXISTS uq_tasks_payment_txid
    ON public.tasks(payment_txid) WHERE payment_txid IS NOT NULL;

-- Ledger: one entry per on-chain transaction (needed for upsert ON CONFLICT).
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_ledger_txref
    ON public.payment_ledger(transaction_reference) WHERE transaction_reference IS NOT NULL;

-- Store Pi uid on profiles if missing (login now resolves it from /v2/me).
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pi_uid TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_profiles_pi_uid ON public.profiles(pi_uid) WHERE pi_uid IS NOT NULL;

-- Clients must no longer write transactions / tasks status directly.
DROP POLICY IF EXISTS transactions_insert ON public.transactions;
DROP POLICY IF EXISTS transactions_update_own ON public.transactions;
