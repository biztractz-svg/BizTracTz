import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";

export interface PlanLimits {
  loading: boolean;
  plan: any | null;
  isExpired: boolean;
  expiresAt: Date | null;
  daysRemaining: number | null;
  counts: { branches: number; employees: number; products: number };
  limits: { max_branches: number; max_employees: number; max_products: number };
  features: string[];
  hasFeature: (key: string) => boolean;
  canAddBranch: boolean;
  canAddEmployee: boolean;
  canAddProduct: boolean;
  refresh: () => Promise<void>;
}

export function usePlanLimits(): PlanLimits {
  const { currentBusiness } = useBusiness();
  const [plan, setPlan] = useState<any | null>(null);
  const [counts, setCounts] = useState({ branches: 0, employees: 0, products: 0 });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!currentBusiness) { setLoading(false); return; }
    setLoading(true);
    const [pl, b, e, p] = await Promise.all([
      supabase.from("subscription_plans").select("*").eq("code", currentBusiness.subscription_plan as any).maybeSingle(),
      supabase.from("branches").select("id", { count: "exact", head: true }).eq("business_id", currentBusiness.id),
      supabase.from("business_members").select("id", { count: "exact", head: true }).eq("business_id", currentBusiness.id).eq("is_active", true),
      supabase.from("products").select("id", { count: "exact", head: true }).eq("business_id", currentBusiness.id),
    ]);
    setPlan(pl.data || null);
    setCounts({ branches: b.count || 0, employees: e.count || 0, products: p.count || 0 });
    setLoading(false);
  }, [currentBusiness]);

  useEffect(() => { refresh(); }, [refresh]);

  const expiresAt = currentBusiness?.subscription_expiry
    ? new Date(currentBusiness.subscription_expiry)
    : (currentBusiness?.subscription_expires_at ? new Date(currentBusiness.subscription_expires_at) : null);

  const now = Date.now();
  const isExpired = !!expiresAt && expiresAt.getTime() < now;
  const daysRemaining = expiresAt ? Math.ceil((expiresAt.getTime() - now) / 86400000) : null;

  const limits = {
    max_branches: plan?.max_branches ?? 1,
    max_employees: plan?.max_employees ?? 1,
    max_products: plan?.max_products ?? 0,
  };
  const features: string[] = isExpired ? [] : (Array.isArray(plan?.features) ? plan.features : []);
  const hasFeature = (key: string) => features.includes(key);

  return {
    loading, plan, isExpired, expiresAt, daysRemaining, counts, limits, features, hasFeature,
    canAddBranch: !isExpired && counts.branches < limits.max_branches,
    canAddEmployee: !isExpired && counts.employees < limits.max_employees,
    canAddProduct: !isExpired && counts.products < limits.max_products,
    refresh,
  };
}
