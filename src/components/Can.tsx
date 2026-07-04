import { ReactNode } from "react";
import { usePermissions } from "@/hooks/usePermissions";
import type { ActionKey, ModuleKey } from "@/lib/permissions";

interface Props {
  module: ModuleKey;
  action?: ActionKey;
  fallback?: ReactNode;
  children: ReactNode;
}

export const Can = ({ module, action = "view", fallback = null, children }: Props) => {
  const { can, loading } = usePermissions();
  if (loading) return null;
  return can(module, action) ? <>{children}</> : <>{fallback}</>;
};
