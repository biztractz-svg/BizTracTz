import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthContext";

export interface BusinessMembership {
  business_id: string;
  role: "owner" | "cashier";
  branch_id: string | null;
  business: {
    id: string;
    name: string;
    category: string;
    logo_url: string | null;
    currency: string;
    tax_rate: number;
    status: string;
    subscription_plan: string;
    subscription_status: string;
    subscription_expiry: string | null;
    subscription_expires_at: string | null;
    owner_user_id: string;
  };
}

interface BusinessContextValue {
  memberships: BusinessMembership[];
  currentBusiness: BusinessMembership["business"] | null;
  currentRole: "owner" | "cashier" | null;
  loading: boolean;
  switchBusiness: (id: string) => void;
  refresh: () => Promise<void>;
  isPlatformAdmin: boolean;
}

const BusinessContext = createContext<BusinessContextValue>({
  memberships: [], currentBusiness: null, currentRole: null,
  loading: true, switchBusiness: () => {}, refresh: async () => {}, isPlatformAdmin: false,
});

export const BusinessProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [memberships, setMemberships] = useState<BusinessMembership[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) {
      setMemberships([]); setCurrentId(null); setIsPlatformAdmin(false); setLoading(false); return;
    }
    setLoading(true);

    const { data: members } = await supabase
      .from("business_members")
      .select("business_id, role, branch_id, business:businesses(id, name, category, logo_url, currency, tax_rate, status, subscription_plan, subscription_status, subscription_expiry, subscription_expires_at, owner_user_id)")
      .eq("user_id", userId)
      .eq("is_active", true);

    const list = (members || []).filter((m: any) => m.business) as unknown as BusinessMembership[];
    setMemberships(list);

    const { data: profile } = await supabase
      .from("profiles")
      .select("current_business_id")
      .eq("user_id", userId)
      .maybeSingle();

    const stored = profile?.current_business_id;
    const target = list.find((m) => m.business_id === stored) || list[0];
    setCurrentId(target?.business_id ?? null);

    const { data: admin } = await supabase
      .from("platform_admins")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    setIsPlatformAdmin(!!admin);

    setLoading(false);
  }, [userId]);

  useEffect(() => { refresh(); }, [refresh]);

  const switchBusiness = async (id: string) => {
    setCurrentId(id);
    if (userId) {
      await supabase.from("profiles").update({ current_business_id: id }).eq("user_id", userId);
    }
  };

  const current = memberships.find((m) => m.business_id === currentId);

  return (
    <BusinessContext.Provider value={{
      memberships,
      currentBusiness: current?.business ?? null,
      currentRole: current?.role ?? null,
      loading,
      switchBusiness,
      refresh,
      isPlatformAdmin,
    }}>
      {children}
    </BusinessContext.Provider>
  );
};

export const useBusiness = () => useContext(BusinessContext);
