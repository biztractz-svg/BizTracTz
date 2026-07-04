import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Wrench, Loader2 } from "lucide-react";
import { Button } from "./ui/button";
import { useAuth } from "@/contexts/AuthContext";

export function MaintenanceGate({ children }: { children: JSX.Element }) {
  const { isPlatformAdmin, loading: bizLoading } = useBusiness();
  const { user } = useAuth();
  const [state, setState] = useState<{ on: boolean; msg: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase.from("platform_settings").select("*").in("key", ["maintenance_mode", "maintenance_message"]);
      if (cancelled) return;
      const map: any = Object.fromEntries((data || []).map((r: any) => [r.key, r.value]));
      setState({ on: !!map.maintenance_mode, msg: typeof map.maintenance_message === "string" ? map.maintenance_message : "Mfumo uko kwenye matengenezo. Tafadhali subiri." });
    };
    load();
    const id = setInterval(load, 30000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  if (state === null || bizLoading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  }
  if (state.on && !isPlatformAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-primary p-4">
        <div className="max-w-md bg-card text-card-foreground rounded-xl shadow-elegant p-8 text-center">
          <Wrench className="w-12 h-12 text-accent mx-auto mb-3" />
          <h1 className="text-xl font-bold mb-2">Mfumo Upo Kwenye Matengenezo</h1>
          <p className="text-sm text-muted-foreground mb-4">{state.msg}</p>
          {user && (
            <Button variant="outline" onClick={() => supabase.auth.signOut().then(() => window.location.assign("/login"))}>
              Toka
            </Button>
          )}
        </div>
      </div>
    );
  }
  return children;
}
