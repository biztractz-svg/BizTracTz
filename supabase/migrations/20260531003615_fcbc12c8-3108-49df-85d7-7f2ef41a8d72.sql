
-- =========================================================
-- ENUMS
-- =========================================================
CREATE TYPE public.app_role AS ENUM ('owner', 'cashier');
CREATE TYPE public.business_status AS ENUM ('active', 'suspended', 'pending');
CREATE TYPE public.subscription_plan AS ENUM ('free', 'basic', 'premium', 'enterprise');
CREATE TYPE public.business_category AS ENUM (
  'poultry_shop','butchery','fish_shop','grocery','retail_store','mini_market',
  'wholesale_shop','pharmacy','hardware','restaurant','bar','salon',
  'electronics_shop','fashion_shop','other'
);

-- =========================================================
-- TIMESTAMP HELPER
-- =========================================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- =========================================================
-- PROFILES
-- =========================================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  full_name TEXT,
  phone TEXT,
  email TEXT,
  current_business_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, phone)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', NEW.email, NEW.raw_user_meta_data->>'phone');
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========================================================
-- PLATFORM ADMINS
-- =========================================================
CREATE TABLE public.platform_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_admins TO authenticated;
GRANT ALL ON public.platform_admins TO service_role;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_platform_admin(_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = _user_id);
$$;

CREATE POLICY "Admins view admins" ON public.platform_admins FOR SELECT TO authenticated
USING (public.is_platform_admin(auth.uid()));

-- =========================================================
-- BUSINESSES
-- =========================================================
CREATE TABLE public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL,
  name TEXT NOT NULL,
  category public.business_category NOT NULL DEFAULT 'other',
  phone TEXT,
  email TEXT,
  address TEXT,
  logo_url TEXT,
  currency TEXT NOT NULL DEFAULT 'TZS',
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  subscription_plan public.subscription_plan NOT NULL DEFAULT 'free',
  subscription_expires_at TIMESTAMPTZ,
  status public.business_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.businesses TO authenticated;
GRANT ALL ON public.businesses TO service_role;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_businesses_updated BEFORE UPDATE ON public.businesses
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- BUSINESS MEMBERS
-- =========================================================
CREATE TABLE public.business_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  role public.app_role NOT NULL DEFAULT 'cashier',
  branch_id UUID,
  full_name TEXT,
  phone TEXT,
  email TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(business_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_members TO authenticated;
GRANT ALL ON public.business_members TO service_role;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_business_members_user ON public.business_members(user_id);
CREATE INDEX idx_business_members_business ON public.business_members(business_id);

CREATE TRIGGER trg_business_members_updated BEFORE UPDATE ON public.business_members
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Security definer helpers (avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.is_business_member(_user_id UUID, _business_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_members
    WHERE user_id = _user_id AND business_id = _business_id AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.has_business_role(_user_id UUID, _business_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_members
    WHERE user_id = _user_id AND business_id = _business_id AND role = _role AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_business_owner(_user_id UUID, _business_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.businesses
    WHERE id = _business_id AND owner_user_id = _user_id
  );
$$;

-- Business policies (after helpers exist)
CREATE POLICY "Members view business" ON public.businesses FOR SELECT TO authenticated
USING (public.is_business_member(auth.uid(), id) OR public.is_platform_admin(auth.uid()));

CREATE POLICY "Users create business" ON public.businesses FOR INSERT TO authenticated
WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "Owner or admin update business" ON public.businesses FOR UPDATE TO authenticated
USING (owner_user_id = auth.uid() OR public.is_platform_admin(auth.uid()));

CREATE POLICY "Owner delete business" ON public.businesses FOR DELETE TO authenticated
USING (owner_user_id = auth.uid());

-- Business member policies
CREATE POLICY "Members view members" ON public.business_members FOR SELECT TO authenticated
USING (public.is_business_member(auth.uid(), business_id) OR public.is_platform_admin(auth.uid()));

CREATE POLICY "Owner add members" ON public.business_members FOR INSERT TO authenticated
WITH CHECK (public.is_business_owner(auth.uid(), business_id) OR user_id = auth.uid());

CREATE POLICY "Owner update members" ON public.business_members FOR UPDATE TO authenticated
USING (public.is_business_owner(auth.uid(), business_id));

CREATE POLICY "Owner delete members" ON public.business_members FOR DELETE TO authenticated
USING (public.is_business_owner(auth.uid(), business_id));

-- =========================================================
-- BRANCHES
-- =========================================================
CREATE TABLE public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  phone TEXT,
  is_main BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.branches TO authenticated;
GRANT ALL ON public.branches TO service_role;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_branches_business ON public.branches(business_id);

CREATE TRIGGER trg_branches_updated BEFORE UPDATE ON public.branches
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Members view branches" ON public.branches FOR SELECT TO authenticated
USING (public.is_business_member(auth.uid(), business_id));

CREATE POLICY "Owner create branches" ON public.branches FOR INSERT TO authenticated
WITH CHECK (public.is_business_owner(auth.uid(), business_id));

CREATE POLICY "Owner update branches" ON public.branches FOR UPDATE TO authenticated
USING (public.is_business_owner(auth.uid(), business_id));

CREATE POLICY "Owner delete branches" ON public.branches FOR DELETE TO authenticated
USING (public.is_business_owner(auth.uid(), business_id));

-- =========================================================
-- SUBSCRIPTION PLANS (catalog)
-- =========================================================
CREATE TABLE public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code public.subscription_plan NOT NULL UNIQUE,
  name TEXT NOT NULL,
  price_monthly NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_branches INTEGER NOT NULL DEFAULT 1,
  max_employees INTEGER NOT NULL DEFAULT 2,
  max_products INTEGER NOT NULL DEFAULT 50,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscription_plans TO authenticated, anon;
GRANT ALL ON public.subscription_plans TO service_role;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Plans public read" ON public.subscription_plans FOR SELECT USING (true);
CREATE POLICY "Admins manage plans" ON public.subscription_plans FOR ALL TO authenticated
USING (public.is_platform_admin(auth.uid())) WITH CHECK (public.is_platform_admin(auth.uid()));

INSERT INTO public.subscription_plans (code, name, price_monthly, max_branches, max_employees, max_products, features) VALUES
  ('free','Free',0,1,2,50,'["Basic POS","Inventory","Daily reports"]'::jsonb),
  ('basic','Basic',15000,2,5,500,'["Multi-branch (2)","All reports","Customer mgmt"]'::jsonb),
  ('premium','Premium',45000,5,20,5000,'["Multi-branch (5)","Advanced analytics","Suppliers","Loyalty"]'::jsonb),
  ('enterprise','Enterprise',150000,999,999,999999,'["Unlimited","Priority support","Custom integrations"]'::jsonb);

-- =========================================================
-- AUDIT LOGS
-- =========================================================
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_audit_business ON public.audit_logs(business_id);

CREATE POLICY "Owners view business audit" ON public.audit_logs FOR SELECT TO authenticated
USING (
  (business_id IS NOT NULL AND public.is_business_owner(auth.uid(), business_id))
  OR public.is_platform_admin(auth.uid())
);
CREATE POLICY "Members insert audit" ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid() AND
  (business_id IS NULL OR public.is_business_member(auth.uid(), business_id))
);

-- =========================================================
-- STORAGE BUCKET: business-logos
-- =========================================================
INSERT INTO storage.buckets (id, name, public) VALUES ('business-logos','business-logos',true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Logos public read" ON storage.objects FOR SELECT
USING (bucket_id = 'business-logos');

CREATE POLICY "Auth upload logos" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'business-logos');

CREATE POLICY "Auth update logos" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'business-logos');

CREATE POLICY "Auth delete logos" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'business-logos');
