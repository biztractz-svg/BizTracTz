DROP POLICY IF EXISTS "Members view business" ON public.businesses;

CREATE POLICY "Members and owners view business"
ON public.businesses
FOR SELECT
TO authenticated
USING (
  owner_user_id = auth.uid()
  OR public.is_business_member(auth.uid(), id)
  OR public.is_platform_admin(auth.uid())
);