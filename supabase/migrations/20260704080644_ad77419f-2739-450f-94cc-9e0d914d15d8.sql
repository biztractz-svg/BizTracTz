
-- =========================================================
-- ENTERPRISE UPGRADE MIGRATION
-- 1. Branch backfill (auto-assign existing rows to main branch)
-- 2. Business branding columns
-- 3. Promo codes system
-- 4. Referral program
-- 5. Barcode uniqueness helpers
-- =========================================================

-- Ensure every business has at least one branch marked as main
DO $$
DECLARE b RECORD;
BEGIN
  FOR b IN SELECT id FROM public.businesses LOOP
    IF NOT EXISTS (SELECT 1 FROM public.branches WHERE business_id = b.id) THEN
      INSERT INTO public.branches (business_id, name, is_main) VALUES (b.id, 'Main Branch', true);
    ELSIF NOT EXISTS (SELECT 1 FROM public.branches WHERE business_id = b.id AND is_main = true) THEN
      UPDATE public.branches SET is_main = true
      WHERE id = (SELECT id FROM public.branches WHERE business_id = b.id ORDER BY created_at LIMIT 1);
    END IF;
  END LOOP;
END $$;

-- Add branch_id to customers & suppliers (nullable = shared across branches)
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL;
ALTER TABLE public.suppliers ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL;

-- Backfill NULL branch_id in transactional tables to the main branch of their business
UPDATE public.products p SET branch_id = (SELECT id FROM public.branches WHERE business_id = p.business_id AND is_main = true LIMIT 1)
  WHERE branch_id IS NULL;
UPDATE public.sales s SET branch_id = (SELECT id FROM public.branches WHERE business_id = s.business_id AND is_main = true LIMIT 1)
  WHERE branch_id IS NULL;
UPDATE public.expenses e SET branch_id = (SELECT id FROM public.branches WHERE business_id = e.business_id AND is_main = true LIMIT 1)
  WHERE branch_id IS NULL;
UPDATE public.purchase_orders po SET branch_id = (SELECT id FROM public.branches WHERE business_id = po.business_id AND is_main = true LIMIT 1)
  WHERE branch_id IS NULL;
UPDATE public.inventory_movements im SET branch_id = (SELECT id FROM public.branches WHERE business_id = im.business_id AND is_main = true LIMIT 1)
  WHERE branch_id IS NULL;

-- =========================================================
-- BUSINESS BRANDING
-- =========================================================
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS primary_color text DEFAULT '#1e3a8a',
  ADD COLUMN IF NOT EXISTS accent_color text DEFAULT '#f59e0b',
  ADD COLUMN IF NOT EXISTS slogan text,
  ADD COLUMN IF NOT EXISTS receipt_header text,
  ADD COLUMN IF NOT EXISTS receipt_footer text,
  ADD COLUMN IF NOT EXISTS invoice_footer text,
  ADD COLUMN IF NOT EXISTS stamp_url text,
  ADD COLUMN IF NOT EXISTS signature_url text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS facebook text,
  ADD COLUMN IF NOT EXISTS instagram text,
  ADD COLUMN IF NOT EXISTS twitter text,
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS referral_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by_business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referral_credit_days integer NOT NULL DEFAULT 0;

-- Backfill referral codes
UPDATE public.businesses
SET referral_code = upper(substring(replace(gen_random_uuid()::text,'-',''),1,8))
WHERE referral_code IS NULL;

-- =========================================================
-- PROMO CODES
-- =========================================================
CREATE TABLE IF NOT EXISTS public.promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  code text NOT NULL,
  description text,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage','fixed')),
  discount_value numeric(14,2) NOT NULL,
  min_purchase numeric(14,2) NOT NULL DEFAULT 0,
  max_uses integer,
  used_count integer NOT NULL DEFAULT 0,
  one_time_per_customer boolean NOT NULL DEFAULT false,
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, code)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.promo_codes TO authenticated;
GRANT ALL ON public.promo_codes TO service_role;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view promo" ON public.promo_codes FOR SELECT TO authenticated
  USING (public.is_business_member(auth.uid(), business_id));
CREATE POLICY "owners manage promo" ON public.promo_codes FOR ALL TO authenticated
  USING (public.is_business_owner(auth.uid(), business_id))
  WITH CHECK (public.is_business_owner(auth.uid(), business_id));
CREATE TRIGGER promo_codes_updated BEFORE UPDATE ON public.promo_codes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.promo_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  promo_code_id uuid NOT NULL REFERENCES public.promo_codes(id) ON DELETE CASCADE,
  sale_id uuid REFERENCES public.sales(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  discount_amount numeric(14,2) NOT NULL DEFAULT 0,
  redeemed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.promo_redemptions TO authenticated;
GRANT ALL ON public.promo_redemptions TO service_role;
ALTER TABLE public.promo_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members view redemptions" ON public.promo_redemptions FOR SELECT TO authenticated
  USING (public.is_business_member(auth.uid(), business_id));
CREATE POLICY "members create redemptions" ON public.promo_redemptions FOR INSERT TO authenticated
  WITH CHECK (public.is_business_member(auth.uid(), business_id));

-- Add promo tracking on sales
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS promo_code_id uuid REFERENCES public.promo_codes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS promo_code text;

-- =========================================================
-- REFERRALS
-- =========================================================
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  referred_business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  reward_type text NOT NULL DEFAULT 'subscription_days',
  reward_value numeric(14,2) NOT NULL DEFAULT 30,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rewarded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (referred_business_id)
);
GRANT SELECT, INSERT, UPDATE ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners view own referrals" ON public.referrals FOR SELECT TO authenticated
  USING (
    public.is_business_owner(auth.uid(), referrer_business_id)
    OR public.is_business_owner(auth.uid(), referred_business_id)
    OR public.is_platform_admin(auth.uid())
  );
CREATE POLICY "system insert referrals" ON public.referrals FOR INSERT TO authenticated
  WITH CHECK (public.is_business_owner(auth.uid(), referred_business_id));
CREATE POLICY "admins update referrals" ON public.referrals FOR UPDATE TO authenticated
  USING (public.is_platform_admin(auth.uid()));

-- Function to apply a referral code at signup / onboarding
CREATE OR REPLACE FUNCTION public.apply_referral_code(_referred_business_id uuid, _code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _referrer_id uuid; _existing uuid;
BEGIN
  IF NOT public.is_business_owner(auth.uid(), _referred_business_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_owner');
  END IF;
  SELECT id INTO _referrer_id FROM public.businesses WHERE referral_code = upper(trim(_code));
  IF _referrer_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_code');
  END IF;
  IF _referrer_id = _referred_business_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'self_referral');
  END IF;
  SELECT id INTO _existing FROM public.referrals WHERE referred_business_id = _referred_business_id;
  IF _existing IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_referred');
  END IF;
  INSERT INTO public.referrals (referrer_business_id, referred_business_id, referral_code, status)
  VALUES (_referrer_id, _referred_business_id, upper(trim(_code)), 'approved');
  UPDATE public.businesses SET referred_by_business_id = _referrer_id WHERE id = _referred_business_id;
  UPDATE public.businesses SET referral_credit_days = referral_credit_days + 30 WHERE id = _referrer_id;
  RETURN jsonb_build_object('ok', true, 'referrer_id', _referrer_id);
END; $$;

-- =========================================================
-- Barcode: keep index (already present). Add helper to auto-generate on insert
-- =========================================================
CREATE OR REPLACE FUNCTION public.autofill_product_barcode()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.barcode IS NULL OR length(trim(NEW.barcode)) = 0 THEN
    NEW.barcode := 'BT' || to_char(now(),'YYMMDD') || lpad((floor(random()*1000000))::text, 6, '0');
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_autofill_product_barcode ON public.products;
CREATE TRIGGER trg_autofill_product_barcode BEFORE INSERT ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.autofill_product_barcode();

-- Backfill missing barcodes for existing products
UPDATE public.products SET barcode = 'BT' || to_char(created_at,'YYMMDD') || lpad((floor(random()*1000000))::text, 6, '0')
WHERE barcode IS NULL OR length(trim(barcode)) = 0;
