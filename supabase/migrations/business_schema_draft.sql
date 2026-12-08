-- =====================================================================
-- YASA Business — DRAFT schema. DO NOT RUN YET.
-- Lives on branch feature/yasa-business. Review before running.
-- =====================================================================

-- Businesses (sellers)
CREATE TABLE IF NOT EXISTS public.businesses (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name           TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
    logo_url       TEXT,
    category       TEXT NOT NULL,             -- restaurant | shop | services | ...
    description    TEXT CHECK (char_length(description) <= 2000),
    location       TEXT,
    contact        TEXT,                      -- public contact shown on the business page
    wallet_enc     TEXT NOT NULL,             -- Pi wallet, encrypted server-side (never readable by clients)
    status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','suspended')),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_business_owner ON public.businesses(owner_id);  -- one business per account (v1)
CREATE INDEX IF NOT EXISTS idx_business_search ON public.businesses USING gin (to_tsvector('simple', name || ' ' || category || ' ' || coalesce(description,'')));

-- Products / services
CREATE TABLE IF NOT EXISTS public.business_items (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id   UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    kind          TEXT NOT NULL DEFAULT 'product' CHECK (kind IN ('product','service')),
    name          TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
    description   TEXT,
    photo_url     TEXT,
    price_pi      NUMERIC(20,7) NOT NULL CHECK (price_pi > 0),
    available     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Orders (individual buyer -> business)
CREATE TABLE IF NOT EXISTS public.business_orders (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id      UUID NOT NULL REFERENCES public.businesses(id),
    buyer_id         UUID NOT NULL REFERENCES auth.users(id),
    items            JSONB NOT NULL,           -- [{item_id, name, qty, price_pi}] snapshot at order time
    total_pi         NUMERIC(20,7) NOT NULL CHECK (total_pi > 0),
    usd_rate_locked  NUMERIC(20,8),            -- Pi->USD reference locked at confirmation (display only)
    locked_at        TIMESTAMPTZ,
    status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','confirmed','in_progress','completed','cancelled')),
    payment_txid     TEXT UNIQUE,              -- verified on the Pi blockchain by the server
    paid_at          TIMESTAMPTZ,
    note             TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_orders_business ON public.business_orders(business_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON public.business_orders(buyer_id);

-- Live Pi price (one row, written by the server, broadcast via Realtime)
CREATE TABLE IF NOT EXISTS public.pi_price (
    id          SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    usd         NUMERIC(20,8) NOT NULL,
    source      TEXT,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- Security (same approach as 2026-12-03_security_hardening.sql)
-- ---------------------------------------------------------------------
ALTER TABLE public.businesses      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_items  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pi_price        ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.businesses, public.business_items, public.business_orders, public.pi_price FROM anon;

-- Wallet column is never readable from the browser
REVOKE ALL ON public.businesses FROM authenticated;
GRANT SELECT (id, owner_id, name, logo_url, category, description, location, contact, status, created_at, updated_at)
  ON public.businesses TO authenticated;
GRANT UPDATE (name, logo_url, category, description, location, contact, updated_at) ON public.businesses TO authenticated;
-- INSERT (with wallet) and status changes go through server routes (service role).

CREATE POLICY biz_select ON public.businesses FOR SELECT TO authenticated
  USING (status = 'approved' OR owner_id = auth.uid() OR public.yasa_is_admin());
CREATE POLICY biz_update_own ON public.businesses FOR UPDATE TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY items_select ON public.business_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND (b.status = 'approved' OR b.owner_id = auth.uid())));
CREATE POLICY items_write_own ON public.business_items FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid()));

-- Orders: buyer and the business owner see them; creation, totals, payment
-- and rate lock are handled by server routes so prices can't be tampered with.
CREATE POLICY orders_select ON public.business_orders FOR SELECT TO authenticated
  USING (buyer_id = auth.uid()
         OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid())
         OR public.yasa_is_admin());
GRANT SELECT ON public.business_orders TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.business_orders FROM authenticated;

CREATE POLICY price_select ON public.pi_price FOR SELECT TO authenticated USING (true);
GRANT SELECT ON public.pi_price TO authenticated;

-- Realtime (orders + live price)
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.business_orders, public.pi_price;
