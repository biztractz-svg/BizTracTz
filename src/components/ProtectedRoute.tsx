import { Navigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useBusiness } from "@/contexts/BusinessContext";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export const ProtectedRoute = ({ children, requireBusiness = true }: { children: JSX.Element; requireBusiness?: boolean }) => {
  const { user, loading: authLoading } = useAuth();
  const { memberships, loading: bizLoading, isPlatformAdmin } = useBusiness();
  const location = useLocation();
  const [mustChange, setMustChange] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user) { setMustChange(false); return; }
      const { data } = await supabase.from("profiles").select("must_change_password").eq("user_id", user.id).maybeSingle();
      if (!cancelled) setMustChange(!!data?.must_change_password);
    })();
    return () => { cancelled = true; };
  }, [user]);

  if (authLoading || (user && bizLoading) || (user && mustChange === null)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  if (mustChange && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  // Platform admin: doesn't need a business. Route them to /admin if landing on a business page.
  if (isPlatformAdmin && memberships.length === 0) {
    if (location.pathname === "/admin" || !requireBusiness) return children;
    return <Navigate to="/admin" replace />;
  }

  // Regular user with no business: redirect to login but DO NOT sign them out
  // (signOut wipes session and forces them back to step 1 of the wizard).
  if (requireBusiness && memberships.length === 0) {
    toast.error("Akaunti yako haijaunganishwa na biashara yoyote. Wasiliana na BizTrack Manager.");
    return <Navigate to="/login" replace />;
  }

  return children;
};
