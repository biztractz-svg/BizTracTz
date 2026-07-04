
CREATE OR REPLACE FUNCTION public.find_business_by_name(_name text)
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.id, b.name
  FROM public.businesses b
  WHERE lower(trim(b.name)) = lower(trim(_name))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.find_business_by_name(text) TO anon, authenticated;
