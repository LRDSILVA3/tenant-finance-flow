-- Migration: 20261204010000_shorten_referral_codes_to_6_chars.sql
-- Padroniza códigos de indicação para 6 dígitos aleatórios (letras e números)

DO $$
DECLARE
    v_client RECORD;
    v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_new_code TEXT;
    v_exists BOOLEAN;
    i INT;
BEGIN
    FOR v_client IN
        SELECT id, referral_code
        FROM public.clients
        WHERE referral_code IS NULL OR LENGTH(referral_code) <> 6
    LOOP
        LOOP
            v_new_code := '';
            FOR i IN 1..6 LOOP
                v_new_code := v_new_code || SUBSTRING(v_chars FROM (1 + FLOOR(RANDOM() * LENGTH(v_chars))::INT) FOR 1);
            END LOOP;

            SELECT EXISTS (
                SELECT 1 FROM public.clients WHERE referral_code = v_new_code
            ) INTO v_exists;

            EXIT WHEN NOT v_exists;
        END LOOP;

        IF v_client.referral_code IS NOT NULL THEN
            UPDATE public.clients
            SET referred_by_code = v_new_code
            WHERE referred_by_code = v_client.referral_code;

            UPDATE public.referrals
            SET referral_code = v_new_code
            WHERE referrer_client_id = v_client.id
              AND referral_code = v_client.referral_code;
        END IF;

        UPDATE public.clients
        SET referral_code = v_new_code
        WHERE id = v_client.id;
    END LOOP;
END $$;
