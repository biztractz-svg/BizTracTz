
-- ============ ROLES ============
CREATE TABLE public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT false,
  cloned_from UUID REFERENCES public.roles(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.roles TO authenticated;
GRANT ALL ON public.roles TO service_role;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members view business roles" ON public.roles FOR SELECT TO authenticated
  USING (public.is_business_member(auth.uid(), business_id) OR public.is_business_owner(auth.uid(), business_id));
CREATE POLICY "Owners manage roles" ON public.roles FOR ALL TO authenticated
  USING (public.is_business_owner(auth.uid(), business_id))
  WITH CHECK (public.is_business_owner(auth.uid(), business_id));

CREATE TRIGGER trg_roles_updated BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ ROLE PERMISSIONS ============
CREATE TABLE public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (role_id, module, action)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.role_permissions TO authenticated;
GRANT ALL ON public.role_permissions TO service_role;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members view role permissions" ON public.role_permissions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.roles r WHERE r.id = role_id
    AND (public.is_business_member(auth.uid(), r.business_id) OR public.is_business_owner(auth.uid(), r.business_id))));
CREATE POLICY "Owners manage role permissions" ON public.role_permissions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.roles r WHERE r.id = role_id AND public.is_business_owner(auth.uid(), r.business_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.roles r WHERE r.id = role_id AND public.is_business_owner(auth.uid(), r.business_id)));

-- ============ USER ROLE ASSIGNMENTS ============
CREATE TABLE public.user_role_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, user_id, role_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_role_assignments TO authenticated;
GRANT ALL ON public.user_role_assignments TO service_role;
ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own assignments" ON public.user_role_assignments FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_business_owner(auth.uid(), business_id));
CREATE POLICY "Owners manage assignments" ON public.user_role_assignments FOR ALL TO authenticated
  USING (public.is_business_owner(auth.uid(), business_id))
  WITH CHECK (public.is_business_owner(auth.uid(), business_id));

-- ============ BRANCH ASSIGNMENTS ============
CREATE TABLE public.branch_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, branch_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.branch_assignments TO authenticated;
GRANT ALL ON public.branch_assignments TO service_role;
ALTER TABLE public.branch_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own branch assignments" ON public.branch_assignments FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_business_owner(auth.uid(), business_id));
CREATE POLICY "Owners manage branch assignments" ON public.branch_assignments FOR ALL TO authenticated
  USING (public.is_business_owner(auth.uid(), business_id))
  WITH CHECK (public.is_business_owner(auth.uid(), business_id));

-- ============ PERMISSION AUDIT LOG ============
CREATE TABLE public.permission_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES auth.users(id),
  target_user_id UUID REFERENCES auth.users(id),
  role_id UUID REFERENCES public.roles(id),
  action TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.permission_audit_log TO authenticated;
GRANT ALL ON public.permission_audit_log TO service_role;
ALTER TABLE public.permission_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners view permission audit" ON public.permission_audit_log FOR SELECT TO authenticated
  USING (public.is_business_owner(auth.uid(), business_id));
CREATE POLICY "Members insert permission audit" ON public.permission_audit_log FOR INSERT TO authenticated
  WITH CHECK (public.is_business_member(auth.uid(), business_id) OR public.is_business_owner(auth.uid(), business_id));

-- ============ SECURITY DEFINER: has_permission ============
CREATE OR REPLACE FUNCTION public.has_permission(_user_id UUID, _business_id UUID, _module TEXT, _action TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    public.is_business_owner(_user_id, _business_id)
    OR EXISTS (
      SELECT 1 FROM public.user_role_assignments ura
      JOIN public.role_permissions rp ON rp.role_id = ura.role_id
      WHERE ura.user_id = _user_id
        AND ura.business_id = _business_id
        AND rp.module = _module
        AND rp.action = _action
    );
$$;

-- ============ SECURITY DEFINER: user_branches ============
CREATE OR REPLACE FUNCTION public.user_branches(_user_id UUID, _business_id UUID)
RETURNS TABLE(branch_id UUID)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT ba.branch_id FROM public.branch_assignments ba
  WHERE ba.user_id = _user_id AND ba.business_id = _business_id
  UNION
  SELECT b.id FROM public.branches b
  WHERE b.business_id = _business_id AND public.is_business_owner(_user_id, _business_id);
$$;
