-- Migration: 20261204000000_create_referrals_and_codes.sql
-- Programa "Indique e Ganhe" (Member-Get-Member SaaS)

-- 1. Adicionar colunas de código de indicação na tabela clients
ALTER TABLE public.clients
ADD COLUMN IF NOT EXISTS referral_code TEXT,
ADD COLUMN IF NOT EXISTS referred_by_code TEXT;

-- Garantir unicidade do referral_code
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'clients_referral_code_key'
          AND conrelid = 'public.clients'::regclass
    ) THEN
        ALTER TABLE public.clients ADD CONSTRAINT clients_referral_code_key UNIQUE (referral_code);
    END IF;
END $$;

-- Preencher referral_code para empresas existentes que ainda não possuem
UPDATE public.clients
SET referral_code = UPPER(
    LEFT(COALESCE(NULLIF(REGEXP_REPLACE(name, '[^a-zA-Z0-9]', '', 'g'), ''), 'PREVINA'), 6)
    || SUBSTRING(REPLACE(id::text, '-', ''), 1, 4)
)
WHERE referral_code IS NULL;

-- 2. Criar tabela referrals para rastreamento do ciclo de vida das indicações
CREATE TABLE IF NOT EXISTS public.referrals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referrer_client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    referred_client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
    referral_code TEXT NOT NULL,
    referred_email TEXT,
    referred_company_name TEXT,
    status TEXT NOT NULL DEFAULT 'trialing' CHECK (status IN ('trialing', 'active', 'rewarded', 'churned')),
    reward_months_awarded INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    converted_at TIMESTAMPTZ,
    rewarded_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_client_id);
CREATE INDEX IF NOT EXISTS idx_referrals_code ON public.referrals(referral_code);
CREATE INDEX IF NOT EXISTS idx_referrals_referred ON public.referrals(referred_client_id);

-- 3. RLS na tabela referrals
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "referrals_select_policy" ON public.referrals;
CREATE POLICY "referrals_select_policy" ON public.referrals
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.clients
            WHERE clients.id IN (referrals.referrer_client_id, referrals.referred_client_id)
              AND clients.user_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.client_members
            WHERE client_members.client_id IN (referrals.referrer_client_id, referrals.referred_client_id)
              AND client_members.user_id = auth.uid()
        )
    );

-- 4. RPC segura para validar um código de indicação no Onboarding (retorna apenas o nome da empresa indicadora)
CREATE OR REPLACE FUNCTION public.validate_referral_code(p_code TEXT)
RETURNS TABLE (
    referrer_client_id UUID,
    referrer_name TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT id AS referrer_client_id, name AS referrer_name
    FROM public.clients
    WHERE UPPER(TRIM(referral_code)) = UPPER(TRIM(p_code))
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.validate_referral_code(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_referral_code(TEXT) TO anon, authenticated;

-- 5. RPC segura para registrar a indicação no momento do cadastro da nova empresa
CREATE OR REPLACE FUNCTION public.register_referral_signup(
    p_referred_client_id UUID,
    p_referral_code TEXT,
    p_referred_email TEXT DEFAULT NULL,
    p_referred_company_name TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_referrer_id UUID;
    v_clean_code TEXT;
    v_referral_id UUID;
    v_is_owner BOOLEAN;
BEGIN
    v_clean_code := UPPER(TRIM(COALESCE(p_referral_code, '')));
    IF v_clean_code = '' OR p_referred_client_id IS NULL THEN
        RETURN NULL;
    END IF;

    -- Garante que o usuário autenticado é dono da empresa recém-criada
    SELECT EXISTS (
        SELECT 1 FROM public.clients
        WHERE id = p_referred_client_id
          AND user_id = auth.uid()
    ) INTO v_is_owner;

    IF NOT v_is_owner THEN
        RAISE EXCEPTION 'Unauthorized: user does not own referred client';
    END IF;

    -- Localiza a empresa indicadora (impedindo auto-indicação)
    SELECT id INTO v_referrer_id
    FROM public.clients
    WHERE UPPER(TRIM(referral_code)) = v_clean_code
      AND id <> p_referred_client_id
    LIMIT 1;

    IF v_referrer_id IS NULL THEN
        RETURN NULL;
    END IF;

    -- Evita duplicidade caso já exista vínculo para este referred_client_id
    SELECT id INTO v_referral_id
    FROM public.referrals
    WHERE referred_client_id = p_referred_client_id
    LIMIT 1;

    IF v_referral_id IS NOT NULL THEN
        RETURN v_referral_id;
    END IF;

    -- Atualiza referred_by_code no client indicado
    UPDATE public.clients
    SET referred_by_code = v_clean_code
    WHERE id = p_referred_client_id;

    -- Cria registro em referrals com status trialing
    INSERT INTO public.referrals (
        referrer_client_id,
        referred_client_id,
        referral_code,
        referred_email,
        referred_company_name,
        status
    )
    VALUES (
        v_referrer_id,
        p_referred_client_id,
        v_clean_code,
        p_referred_email,
        p_referred_company_name,
        'trialing'
    )
    RETURNING id INTO v_referral_id;

    RETURN v_referral_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_referral_signup(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_referral_signup(UUID, TEXT, TEXT, TEXT) TO authenticated;
