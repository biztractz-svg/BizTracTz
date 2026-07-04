import { ReactNode } from "react";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { Card, CardContent } from "@/components/ui/card";
import { Lock } from "lucide-react";
import { Link } from "react-router-dom";

export function FeatureGate({ feature, children, fallback }: { feature: string; children: ReactNode; fallback?: ReactNode }) {
  const { hasFeature, loading, isExpired } = usePlanLimits();
  if (loading) return null;
  if (isExpired || !hasFeature(feature)) {
    return fallback ?? (
      <Card>
        <CardContent className="p-10 text-center space-y-3">
          <Lock className="w-10 h-10 mx-auto text-muted-foreground" />
          <div className="font-semibold">Kipengele hiki hakipo kwenye plan yako</div>
          <p className="text-sm text-muted-foreground">Boresha plan yako ili kufungua "{feature}".</p>
          <Link to="/subscription" className="text-primary underline text-sm">Nenda kwenye Subscription</Link>
        </CardContent>
      </Card>
    );
  }
  return <>{children}</>;
}
