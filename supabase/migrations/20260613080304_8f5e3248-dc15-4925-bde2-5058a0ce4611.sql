
-- Add subscription tracking columns to businesses
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS subscription_expiry timestamptz;

-- 1. product_keys
CREATE TABLE public.product_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_code text NOT NULL UNIQUE,
  plan text NOT NULL,
  business_name_lock text,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  duration_days integer NOT NULL DEFAULT 30,
  expiry_date timestamptz,
  is_used boolean NOT NULL DEFAULT false,
  used_at timestamptz,
  used_by_business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  created_by_admin uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_keys TO authenticated;
GRANT ALL ON public.product_keys TO service_role;
ALTER TABLE public.product_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage product keys" ON public.product_keys
  FOR ALL TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

CREATE POLICY "Users can view a key they will redeem" ON public.product_keys
  FOR SELECT TO authenticated
  USING (
    public.is_platform_admin(auth.uid())
    OR (used_by_business_id IS NOT NULL AND public.is_business_member(auth.uid(), used_by_business_id))
  );

CREATE TRIGGER trg_product_keys_updated BEFORE UPDATE ON public.product_keys
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. subscription_requests
CREATE TABLE public.subscription_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  plan text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  payment_ref text,
  payment_method text,
  amount numeric(14,2),
  admin_notes text,
  requested_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscription_requests TO authenticated;
GRANT ALL ON public.subscription_requests TO service_role;
ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view own subscription requests" ON public.subscription_requests
  FOR SELECT TO authenticated
  USING (public.is_business_owner(auth.uid(), business_id) OR public.is_platform_admin(auth.uid()));

CREATE POLICY "Owners create subscription requests" ON public.subscription_requests
  FOR INSERT TO authenticated
  WITH CHECK (public.is_business_owner(auth.uid(), business_id));

CREATE POLICY "Admins update subscription requests" ON public.subscription_requests
  FOR UPDATE TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

CREATE POLICY "Admins delete subscription requests" ON public.subscription_requests
  FOR DELETE TO authenticated
  USING (public.is_platform_admin(auth.uid()));

CREATE TRIGGER trg_sub_req_updated BEFORE UPDATE ON public.subscription_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. admin_login_attempts
CREATE TABLE public.admin_login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip text,
  user_agent text,
  identifier text,
  success boolean NOT NULL DEFAULT false,
  reason text,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_login_attempts TO authenticated;
GRANT ALL ON public.admin_login_attempts TO service_role;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view login attempts" ON public.admin_login_attempts
  FOR SELECT TO authenticated
  USING (public.is_platform_admin(auth.uid()));

-- 4. password_reset_requests
CREATE TABLE public.password_reset_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  user_email text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_notes text,
  fulfilled_at timestamptz,
  fulfilled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.password_reset_requests TO authenticated;
GRANT ALL ON public.password_reset_requests TO service_role;
GRANT INSERT ON public.password_reset_requests TO anon;
ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can request reset" ON public.password_reset_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins manage reset requests" ON public.password_reset_requests
  FOR ALL TO authenticated
  USING (public.is_platform_admin(auth.uid()))
  WITH CHECK (public.is_platform_admin(auth.uid()));

CREATE TRIGGER trg_pwd_reset_updated BEFORE UPDATE ON public.password_reset_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add must_change_password flag to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;
