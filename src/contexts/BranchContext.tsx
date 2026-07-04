import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthContext";
import { useBusiness } from "./BusinessContext";

export interface Branch { id: string; name: string; business_id: string; is_main: boolean | null }

interface Ctx {
  branches: Branch[];
  currentBranchId: string | null; // null = "All Branches"
  setCurrentBranchId: (id: string | null) => void;
  canViewAll: boolean;
  loading: boolean;
  reload: () => Promise<void>;
}

const BranchContext = createContext<Ctx>({
  branches: [], currentBranchId: null, setCurrentBranchId: () => {}, canViewAll: false, loading: true, reload: async () => {},
});

const STORAGE_KEY = "biztrack.currentBranch";

export const BranchProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { currentBusiness } = useBusiness();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [currentBranchId, setCurrentBranchIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isOwner = user && currentBusiness && currentBusiness.owner_user_id === user.id;

  const reload = useCallback(async () => {
    if (!user || !currentBusiness) { setBranches([]); setCurrentBranchIdState(null); setLoading(false); return; }
    setLoading(true);
    let list: Branch[] = [];
    if (isOwner) {
      const { data } = await supabase.from("branches").select("id, name, business_id, is_main").eq("business_id", currentBusiness.id).order("name");
      list = data || [];
    } else {
      const { data: assigns } = await supabase.from("branch_assignments").select("branch_id").eq("user_id", user.id).eq("business_id", currentBusiness.id);
      const ids = (assigns || []).map((a: any) => a.branch_id);
      if (ids.length) {
        const { data } = await supabase.from("branches").select("id, name, business_id, is_main").in("id", ids);
        list = data || [];
      } else {
        // fallback: legacy branch_id on business_members
        const { data: m } = await supabase.from("business_members").select("branch_id").eq("user_id", user.id).eq("business_id", currentBusiness.id).maybeSingle();
        if (m?.branch_id) {
          const { data: b } = await supabase.from("branches").select("id, name, business_id, is_main").eq("id", m.branch_id).maybeSingle();
          if (b) list = [b];
        }
      }
    }
    setBranches(list);

    const stored = localStorage.getItem(STORAGE_KEY + ":" + currentBusiness.id);
    const initial = stored === "__ALL__" ? null : (list.find((b) => b.id === stored)?.id || (isOwner ? null : list[0]?.id || null));
    setCurrentBranchIdState(initial);
    setLoading(false);
  }, [user, currentBusiness, isOwner]);

  useEffect(() => { reload(); }, [reload]);

  const setCurrentBranchId = (id: string | null) => {
    setCurrentBranchIdState(id);
    if (currentBusiness) localStorage.setItem(STORAGE_KEY + ":" + currentBusiness.id, id ?? "__ALL__");
  };

  return (
    <BranchContext.Provider value={{ branches, currentBranchId, setCurrentBranchId, canViewAll: !!isOwner, loading, reload }}>
      {children}
    </BranchContext.Provider>
  );
};

export const useBranch = () => useContext(BranchContext);
