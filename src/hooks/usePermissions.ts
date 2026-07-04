import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useBusiness } from "@/contexts/BusinessContext";
import type { ActionKey, ModuleKey } from "@/lib/permissions";

interface PermRow { module: string; action: string }

export function usePermissions() {
  const { user } = useAuth();
  const { currentBusiness, currentRole } = useBusiness();
  const [perms, setPerms] = useState<PermRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user || !currentBusiness) { setPerms([]); setLoading(false); return; }
    setLoading(true);
    const { data: assigns } = await supabase
      .from("user_role_assignments")
      .select("role_id")
      .eq("user_id", user.id)
      .eq("business_id", currentBusiness.id);
    const roleIds = (assigns || []).map((a: any) => a.role_id);
    if (roleIds.length === 0) { setPerms([]); setLoading(false); return; }
    const { data: rp } = await supabase
      .from("role_permissions")
      .select("module, action")
      .in("role_id", roleIds);
    setPerms(rp || []);
    setLoading(false);
  }, [user, currentBusiness]);

  useEffect(() => { load(); }, [load]);

  const isOwner = currentRole === "owner" || (currentBusiness && user && currentBusiness.owner_user_id === user.id);

  const can = useCallback((mod: ModuleKey, action: ActionKey = "view"): boolean => {
    if (isOwner) return true;
    return perms.some((p) => p.module === mod && p.action === action);
  }, [perms, isOwner]);

  return { can, perms, loading, isOwner, reload: load };
}
