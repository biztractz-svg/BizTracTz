
-- 1. subscription_plans extensions
ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS duration_days integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS description text;

-- 2. subscription_requests extensions
ALTER TABLE public.subscription_requests
  ADD COLUMN IF NOT EXISTS payer_name text,
  ADD COLUMN IF NOT EXISTS payer_phone text,
  ADD COLUMN IF NOT EXISTS payer_email text,
  ADD COLUMN IF NOT EXISTS request_type text NOT NULL DEFAULT 'subscription';

-- 3. password_reset_requests extensions
ALTER TABLE public.password_reset_requests
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS business_name text,
  ADD COLUMN IF NOT EXISTS id_number text,
  ADD COLUMN IF NOT EXISTS transaction_reference text,
  ADD COLUMN IF NOT EXISTS amount_paid numeric(14,2),
  ADD COLUMN IF NOT EXISTS temp_password text,
  ADD COLUMN IF NOT EXISTS processed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- 4. payment_instructions table
CREATE TABLE IF NOT EXISTS public.payment_instructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  method text NOT NULL,
  account_name text NOT NULL,
  account_number text NOT NULL,
  instructions text,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payment_instructions TO authenticated, anon;
GRANT ALL ON public.payment_instructions TO service_role;
GRANT INSERT, UPDATE, DELETE ON public.payment_instructions TO authenticated;
ALTER TABLE public.payment_instructions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone reads active payment instructions" ON public.payment_instructions
  FOR SELECT USING (is_active = true OR public.is_platform_admin(auth.uid()));
CREATE POLICY "admins manage payment instructions" ON public.payment_instructions
  FOR ALL TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));
CREATE TRIGGER trg_payment_instructions_updated BEFORE UPDATE ON public.payment_instructions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. platform_settings (key/value)
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  description text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_settings TO authenticated, anon;
GRANT ALL ON public.platform_settings TO service_role;
GRANT INSERT, UPDATE, DELETE ON public.platform_settings TO authenticated;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone reads platform settings" ON public.platform_settings
  FOR SELECT USING (true);
CREATE POLICY "admins manage platform settings" ON public.platform_settings
  FOR ALL TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));
CREATE TRIGGER trg_platform_settings_updated BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.platform_settings (key, value, description) VALUES
  ('password_reset_fee_tzs', '0'::jsonb, 'Fee charged for password reset (TZS)'),
  ('maintenance_mode', 'false'::jsonb, 'Whether system is under maintenance'),
  ('maintenance_message', '"Mfumo upo katika matengenezo. Tafadhali jaribu baadaye."'::jsonb, 'Message shown when in maintenance'),
  ('reminder_days_before', '5'::jsonb, 'Days before expiry to start reminding')
ON CONFLICT (key) DO NOTHING;

-- 6. announcements
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  level text NOT NULL DEFAULT 'info',
  is_active boolean NOT NULL DEFAULT true,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
GRANT INSERT, UPDATE, DELETE ON public.announcements TO authenticated;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read active announcements" ON public.announcements
  FOR SELECT TO authenticated
  USING (is_active = true OR public.is_platform_admin(auth.uid()));
CREATE POLICY "admins manage announcements" ON public.announcements
  FOR ALL TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));
CREATE TRIGGER trg_announcements_updated BEFORE UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 7. update_codes
CREATE TABLE IF NOT EXISTS public.update_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  version text NOT NULL,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  used_by_business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.update_codes TO authenticated;
GRANT ALL ON public.update_codes TO service_role;
GRANT INSERT, DELETE ON public.update_codes TO authenticated;
ALTER TABLE public.update_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users redeem update codes" ON public.update_codes
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "users mark update codes used" ON public.update_codes
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "admins manage update codes" ON public.update_codes
  FOR ALL TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));
CREATE TRIGGER trg_update_codes_updated BEFORE UPDATE ON public.update_codes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 8. seed a couple of default payment instructions (idempotent)
INSERT INTO public.payment_instructions (method, account_name, account_number, instructions, is_active, display_order)
SELECT 'M-Pesa', 'BizTrack TZ', '0000-000-000', 'Tuma malipo kupitia M-Pesa kisha weka Reference / Transaction ID hapa.', true, 1
WHERE NOT EXISTS (SELECT 1 FROM public.payment_instructions);
